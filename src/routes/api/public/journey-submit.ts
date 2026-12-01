import { createFileRoute } from "@tanstack/react-router";
import { z } from "zod";
import { journeyAlerts, journeyScores, JOURNEY_CYCLE_DAYS } from "@/lib/journey";

const Body = z.object({
  token: z.string().min(6).max(64),
  answers: z.record(z.string().max(60), z.union([z.string().max(2000), z.number()])),
});

/** Recebe as respostas do pulso de 14 dias enviadas pelo paciente. */
export const Route = createFileRoute("/api/public/journey-submit")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const parsed = Body.safeParse(await request.json().catch(() => null));
        if (!parsed.success) return new Response("Dados inválidos.", { status: 400 });
        const { token, answers } = parsed.data;

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: patient } = await supabaseAdmin
          .from("patients")
          .select("id, full_name, unit_id, journey_paused")
          .eq("journey_token", token)
          .maybeSingle();
        if (!patient || patient.journey_paused) {
          return new Response("Link indisponível.", { status: 404 });
        }

        const { data: checkin } = await supabaseAdmin
          .from("journey_checkins")
          .select("id, cycle_no")
          .eq("patient_id", patient.id)
          .eq("status", "pendente")
          .order("cycle_no", { ascending: true })
          .limit(1)
          .maybeSingle();
        if (!checkin) return new Response("Nenhum check-in em aberto.", { status: 409 });

        const limpo = JSON.parse(JSON.stringify(answers)) as Record<string, string | number>;

        const { error: uErr } = await supabaseAdmin
          .from("journey_checkins")
          .update({ status: "respondido", answers: limpo, answered_at: new Date().toISOString() })
          .eq("id", checkin.id);
        if (uErr) return new Response("Não foi possível salvar.", { status: 500 });

        const { psfsBaseline } = await import("@/lib/journey.server");
        const atividades = await psfsBaseline(supabaseAdmin, patient.id);

        const notas = journeyScores(limpo, atividades);
        if (notas.length) {
          await supabaseAdmin.from("journey_checkin_scores").insert(
            notas.map((n) => ({
              checkin_id: checkin.id,
              patient_id: patient.id,
              key: n.key,
              label: n.label,
              value: n.value,
            })),
          );
        }

        const alertas = journeyAlerts(limpo, atividades);
        const resumo = notas.map((n) => `${n.label}: ${n.value}`).join(" · ");

        await supabaseAdmin.from("follow_ups").insert({
          patient_id: patient.id,
          unit_id: patient.unit_id,
          channel: "whatsapp",
          author: "ia",
          summary:
            `Check-in ${checkin.cycle_no} da jornada respondido pelo paciente.\n${resumo}` +
            (alertas.length ? `\nAtenção: ${alertas.join(" ")}` : ""),
        });

        if (alertas.length) {
          await supabaseAdmin.from("tasks").insert({
            patient_id: patient.id,
            title: `Conferir check-in de ${patient.full_name}`,
            details: `${resumo}\n\nPontos de atenção:\n- ${alertas.join("\n- ")}`,
            type: "contato",
            priority: "alta",
            status: "pendente",
            due_date: new Date().toISOString().slice(0, 10),
          });
        }

        return Response.json({ ok: true, proximoEm: JOURNEY_CYCLE_DAYS, alertas: alertas.length });
      },
    },
  },
});
