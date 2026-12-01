import { createFileRoute } from "@tanstack/react-router";
import { JOURNEY_ANSWER_DAYS, JOURNEY_CYCLE_DAYS, journeyMessage } from "@/lib/journey";

/** Máximo de check-ins abertos por execução. */
const BATCH = 40;

function plusDays(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

/**
 * Job diário da jornada: abre um novo check-in para quem já completou o ciclo
 * de 14 dias e não tem nenhum check-in em aberto. Só age quando o ciclo venceu.
 * Chamado pelo agendador com o cabeçalho x-cron-token.
 */
export const Route = createFileRoute("/api/public/hooks/journey-checkins")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["CRON_TOKEN"] ?? process.env["IARA_WEBHOOK_TOKEN"];
        if (!secret) return new Response("Canal indisponível.", { status: 503 });
        if (request.headers.get("x-cron-token") !== secret) {
          return new Response("Não autorizado.", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const base = process.env["APP_BASE_URL"] ?? new URL(request.url).origin;
        const limite = Date.now() - JOURNEY_CYCLE_DAYS * 86_400_000;

        const { data: pacientes } = await supabaseAdmin
          .from("patients")
          .select("id, full_name, unit_id, journey_token, journey_started_at")
          .eq("journey_paused", false)
          .not("journey_started_at", "is", null)
          .not("journey_token", "is", null)
          .limit(300);

        let criados = 0;
        for (const p of pacientes ?? []) {
          if (criados >= BATCH) break;

          const { data: ultimo } = await supabaseAdmin
            .from("journey_checkins")
            .select("cycle_no, status, created_at, answered_at")
            .eq("patient_id", p.id)
            .order("cycle_no", { ascending: false })
            .limit(1)
            .maybeSingle();

          // Já existe um check-in esperando resposta: nada a fazer.
          if (ultimo?.status === "pendente") continue;

          const referencia = ultimo
            ? new Date(ultimo.answered_at ?? ultimo.created_at).getTime()
            : new Date(p.journey_started_at!).getTime();
          if (referencia > limite) continue;

          const { error } = await supabaseAdmin.from("journey_checkins").insert({
            patient_id: p.id,
            unit_id: p.unit_id,
            cycle_no: (ultimo?.cycle_no ?? 0) + 1,
            due_on: plusDays(JOURNEY_ANSWER_DAYS),
          });
          // Conflito significa que outro processo já abriu este ciclo.
          if (error) continue;
          criados += 1;

          const mensagem = journeyMessage(p.full_name, `${base}/jornada/${p.journey_token}`);

          await supabaseAdmin.from("follow_ups").insert({
            patient_id: p.id,
            unit_id: p.unit_id,
            channel: "whatsapp",
            author: "ia",
            summary: `Pulso de 14 dias aberto. Mensagem pronta para envio:\n${mensagem}`,
          });

          await supabaseAdmin.from("tasks").insert({
            patient_id: p.id,
            title: `Enviar pulso de 14 dias a ${p.full_name}`,
            details: mensagem,
            type: "contato",
            priority: "media",
            status: "pendente",
            due_date: plusDays(1),
          });
        }

        return Response.json({ ok: true, avaliados: (pacientes ?? []).length, criados });
      },
    },
  },
});
