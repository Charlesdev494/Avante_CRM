import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { screeningScore, type ScreeningAnswers } from "@/lib/screening";
import {
  scoreInstrument,
  scoreSummary,
  type InstrumentAnswers,
  type InstrumentScoring,
} from "@/lib/instruments";

const Body = z.object({
  token: z.string().min(6).max(64),
  /** Nome do instrumento respondido; ausente nos links antigos de triagem. */
  instrument: z.string().min(2).max(160).optional(),
  answers: z.record(
    z.string().max(60),
    z.union([z.string().max(2000), z.number(), z.array(z.string().max(200)).max(60)]),
  ),
});

interface LinkItem {
  name?: string;
  questionnaire_id?: string | null;
  answered_at?: string | null;
}

/**
 * Recebe as respostas do paciente, instrumento por instrumento.
 * A autorização é o próprio código do link: válido, não expirado e com o
 * instrumento ainda em aberto.
 */
export const Route = createFileRoute("/api/public/screening-submit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let parsed: z.infer<typeof Body>;
        try {
          parsed = Body.parse(await request.json());
        } catch {
          return Response.json({ error: "Dados inválidos." }, { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const { data: link } = await supabaseAdmin
          .from("screening_links")
          .select(
            "id, patient_id, questionnaire_id, questionnaire_name, patient_name, unit_id, expires_at, answered_at, items",
          )
          .eq("token", parsed.token)
          .maybeSingle();

        if (!link) return Response.json({ error: "Link inválido." }, { status: 404 });
        if (new Date(link.expires_at).getTime() < Date.now()) {
          return Response.json({ error: "Link expirado." }, { status: 410 });
        }
        if (!link.patient_id) return Response.json({ error: "Link sem paciente." }, { status: 409 });

        const items = (Array.isArray(link.items) ? link.items : []) as LinkItem[];

        // Caminho antigo: link de triagem sem instrumentos.
        if (!parsed.instrument || !items.length) {
          if (link.answered_at) {
            return Response.json({ error: "Questionário já respondido." }, { status: 409 });
          }
          const answers = parsed.answers as ScreeningAnswers;
          const score = screeningScore(answers);

          const { error: rErr } = await supabaseAdmin.from("questionnaire_responses").insert({
            questionnaire_id: link.questionnaire_id,
            patient_id: link.patient_id,
            link_id: link.id,
            questionnaire_name: link.questionnaire_name,
            payload: answers,
            score,
            source: "paciente",
          });
          if (rErr) return Response.json({ error: "Não foi possível salvar." }, { status: 500 });

          await supabaseAdmin
            .from("screening_links")
            .update({ answered_at: new Date().toISOString() })
            .eq("id", link.id);

          if (link.questionnaire_id) {
            await supabaseAdmin
              .from("questionnaires")
              .update({
                status: "resultado_recebido",
                expected_result: `Pontuação de triagem: ${score}/10`,
              })
              .eq("id", link.questionnaire_id);
          }

          await supabaseAdmin.from("follow_ups").insert({
            patient_id: link.patient_id,
            unit_id: link.unit_id,
            channel: "sistema",
            author: "ia",
            summary: `Paciente respondeu o questionário de triagem. Pontuação média de gravidade: ${score}/10.`,
          });

          return Response.json({ ok: true, done: true });
        }

        const alvo = items.find((i) => i.name === parsed.instrument);
        if (!alvo) return Response.json({ error: "Questionário não faz parte deste link." }, { status: 404 });
        if (alvo.answered_at) return Response.json({ error: "Já respondido." }, { status: 409 });

        const { data: def } = await supabaseAdmin
          .from("questionnaire_instruments")
          .select("name, scoring")
          .eq("name", parsed.instrument)
          .maybeSingle();
        if (!def) return Response.json({ error: "Questionário não encontrado." }, { status: 404 });

        const answers = parsed.answers as InstrumentAnswers;
        const resultado = scoreInstrument(def.scoring as unknown as InstrumentScoring, answers);
        const resumo = scoreSummary(def.name, resultado);

        const { error: rErr } = await supabaseAdmin.from("questionnaire_responses").insert({
          questionnaire_id: alvo.questionnaire_id ?? null,
          patient_id: link.patient_id,
          link_id: link.id,
          questionnaire_name: def.name,
          payload: JSON.parse(JSON.stringify({ answers, resultado })),
          score: resultado.score,
          source: "paciente",
        });
        if (rErr) return Response.json({ error: "Não foi possível salvar." }, { status: 500 });

        // Alertas do sono ligam a revisão médica e bloqueiam envio automático.
        let alerta = resultado.alert;
        if (/stop-bang/i.test(def.name) && (resultado.score ?? 0) >= 3) {
          const { data: pac } = await supabaseAdmin
            .from("patients")
            .select("current_medications")
            .eq("id", link.patient_id)
            .maybeSingle();
          const { sedativeClasses } = await import("@/lib/sleep");
          const classes = sedativeClasses(pac?.current_medications);
          if (classes.length) {
            alerta = [alerta, `STOP-Bang ≥ 3 com uso de ${classes.join(", ")}.`]
              .filter(Boolean)
              .join(" ");
          }
        }

        // Alertas críticos: PHQ-9 item 9 e bandeiras vermelhas lombares.
        const hoje = new Date().toISOString().slice(0, 10);
        const phq9Critico = /^PHQ-9/i.test(def.name) && (Number(answers["q9"]) || 0) >= 1;
        const bandeira = /^Bandeiras vermelhas/i.test(def.name) && (resultado.score ?? 0) >= 1;
        if (phq9Critico || bandeira) {
          const cervical = /cervical/i.test(def.name);
          const cefaleia = /cefaleia/i.test(def.name) && bandeira;
          const sim = (k: string) => (Number(answers[k]) || 0) >= 1;
          const mielopatia = cervical && ["my1", "my2", "my3", "my4"].some(sim);
          const vascular = cervical && ["va1", "va2", "va3", "va4", "va5"].some(sim);
          const texto = phq9Critico
            ? "PHQ-9 item 9 positivo (pensamentos de morte ou autolesão)."
            : `Bandeira vermelha ${cefaleia ? "cefaleia" : cervical ? "cervical" : "lombar"}: ${resultado.score} resposta(s) "sim".` +
              (mielopatia ? " Sinais de MIELOPATIA — avaliação cirúrgica antes de qualquer pacote." : "") +
              (vascular ? " Sinais de alerta VASCULAR." : "");
          if (mielopatia) {
            await supabaseAdmin.from("tasks").insert({
              patient_id: link.patient_id,
              title: "Avaliação cirúrgica antes de qualquer pacote (mielopatia)",
              details: "Sinais de mielopatia na avaliação inicial cervical. Nenhum pacote deve ser indicado antes da avaliação cirúrgica.",
              type: "encaminhamento",
              priority: "imediata",
              status: "pendente",
              due_date: hoje,
              needs_doctor_review: true,
            });
          }
          const { data: pAtual } = await supabaseAdmin
            .from("patients")
            .select("critical_alert, owner_id")
            .eq("id", link.patient_id)
            .maybeSingle();
          await supabaseAdmin
            .from("patients")
            .update({
              critical_alert: [pAtual?.critical_alert, texto].filter(Boolean).join(" · "),
              critical_alert_at: new Date().toISOString(),
              ...(phq9Critico || cefaleia ? { auto_send_blocked: true } : {}),
              // Cefaleia: o restante da avaliação só é liberado após o médico registrar a conduta.
              ...(cefaleia ? { headache_gate: "aguardando_conduta" } : {}),
            })
            .eq("id", link.patient_id);
          await supabaseAdmin.from("tasks").insert({
            patient_id: link.patient_id,
            title: phq9Critico || cefaleia ? "Contato no mesmo dia" : `Avaliar bandeira vermelha ${/cervical/i.test(def.name) ? "cervical" : "lombar"}`,
            details: cefaleia
              ? `ALERTA: ${texto} Contatar o paciente hoje e avisar o médico. Envios automáticos bloqueados; o restante da avaliação só é liberado após o médico registrar a conduta.`
              : phq9Critico
              ? "ALERTA CRÍTICO: PHQ-9 item 9 positivo. Contatar o paciente hoje e avisar o médico. Envios automáticos ao paciente estão bloqueados."
              : `ALERTA: ${texto} Médico deve avaliar imediatamente.`,
            type: "contato",
            priority: "imediata",
            status: "pendente",
            due_date: hoje,
            needs_doctor_review: true,
            assignee_id: pAtual?.owner_id ?? null,
          });
          alerta = [alerta, texto].filter(Boolean).join(" ");
        }

        if (alvo.questionnaire_id) {
          await supabaseAdmin
            .from("questionnaires")
            .update({
              status: "resultado_recebido",
              expected_result: alerta ? `${resumo} · ALERTA: ${alerta}` : resumo,
              ...(alerta ? { needs_doctor_review: true } : {}),
            })
            .eq("id", alvo.questionnaire_id);
        }

        const agora = new Date().toISOString();
        const pararCefaleia = /^Bandeiras vermelhas \(cefaleia\)/i.test(def.name) && (resultado.score ?? 0) >= 1;
        if (pararCefaleia) {
          // Encerra o link: nada mais é respondido até a conduta médica.
          await supabaseAdmin.from("screening_links").update({ expires_at: agora }).eq("id", link.id);
          await supabaseAdmin.from("follow_ups").insert({
            patient_id: link.patient_id, unit_id: link.unit_id, channel: "sistema", author: "ia",
            summary: `Bandeira vermelha na cefaleia. Link encerrado; aguardando conduta do médico. ${alerta ?? ""}`,
          });
          return Response.json({ ok: true, done: true, remaining: 0, urgent: true, stop: true });
        }
        const atualizados = items.map((i) =>
          i.name === parsed.instrument ? { ...i, answered_at: agora } : i,
        );
        const faltam = atualizados.filter((i) => !i.answered_at).length;

        await supabaseAdmin
          .from("screening_links")
          .update({ items: JSON.parse(JSON.stringify(atualizados)), answered_at: faltam ? null : agora })
          .eq("id", link.id);

        await supabaseAdmin.from("follow_ups").insert({
          patient_id: link.patient_id,
          unit_id: link.unit_id,
          channel: "sistema",
          author: "ia",
          summary:
            `Paciente respondeu ${def.name}. ${resumo}.` +
            (alerta ? ` ALERTA: ${alerta} Enviado para revisão médica.` : "") +
            (faltam ? ` Faltam ${faltam} questionário(s) do link.` : " Link concluído."),
        });

        return Response.json({
          ok: true,
          done: faltam === 0,
          remaining: faltam,
          urgent: /^Bandeiras vermelhas/i.test(def.name) && (resultado.score ?? 0) >= 1,
        });
      },
    },
  },
});
