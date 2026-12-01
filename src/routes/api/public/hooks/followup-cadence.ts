import { createFileRoute } from "@tanstack/react-router";
import {
  DEFAULT_NPS_DAYS,
  DEFAULT_REENGAGE_DAYS,
  npsMessage,
  reengageMessage,
} from "@/lib/followup-rules";

/** Máximo de ações criadas por execução, para não gerar disparos em massa. */
const BATCH = 30;

const ABERTAS = ["aprovada_medico", "enviada"] as const;

function diasDesde(iso: string | null) {
  if (!iso) return 0;
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

type Sale = {
  id: string;
  patient_id: string;
  package_name: string;
  status: string;
  updated_at: string;
  sent_to_patient_at: string | null;
  closed_at: string | null;
  patients: { full_name: string; unit_id: string | null } | null;
};

/**
 * Job diário da cadência de follow-up.
 * 1) Propostas em aberto sem novidade há X dias entram na fila de reengajamento.
 * 2) Propostas fechadas recebem pesquisa de satisfação X dias depois.
 * Cada ação vira um registro em follow_ups (autor "ia") e uma tarefa para a equipe.
 */
export const Route = createFileRoute("/api/public/hooks/followup-cadence")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["CRON_TOKEN"] ?? process.env["IARA_WEBHOOK_TOKEN"];
        if (!secret) return new Response("Canal indisponível.", { status: 503 });
        if (request.headers.get("x-cron-token") !== secret) {
          return new Response("Não autorizado.", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: settings } = await supabaseAdmin
          .from("followup_settings")
          .select("reengage_days, nps_days, enabled")
          .order("created_at", { ascending: true })
          .limit(1)
          .maybeSingle();

        if (settings && settings.enabled === false) {
          return Response.json({ ok: true, paused: true, criados: 0 });
        }

        const reengageDays: number[] =
          (settings?.reengage_days as number[] | null)?.length
            ? (settings!.reengage_days as number[]).slice().sort((a, b) => a - b)
            : DEFAULT_REENGAGE_DAYS;
        const npsDays: number = settings?.nps_days ?? DEFAULT_NPS_DAYS;

        const hoje = new Date().toISOString().slice(0, 10);
        let criados = 0;

        async function registrar(params: {
          sale: Sale;
          kind: "reengajamento" | "nps";
          stepDay: number;
          message: string;
          title: string;
        }) {
          const { sale, kind, stepDay, message, title } = params;
          const { error } = await supabaseAdmin.from("follow_ups").insert({
            patient_id: sale.patient_id,
            unit_id: sale.patients?.unit_id ?? null,
            channel: "whatsapp",
            author: "ia",
            kind,
            sale_id: sale.id,
            step_day: stepDay,
            summary: `${title}\n${message}`,
          });
          // Conflito = ação desta etapa já existe; seguimos em frente.
          if (error) return false;
          criados += 1;

          await supabaseAdmin.from("tasks").insert({
            patient_id: sale.patient_id,
            title,
            details: message,
            type: "contato",
            priority: kind === "nps" ? "media" : "alta",
            status: "pendente",
            due_date: hoje,
          });
          return true;
        }

        // 1) Reengajamento das propostas em aberto.
        const { data: abertas } = await supabaseAdmin
          .from("package_sales")
          .select(
            "id, patient_id, package_name, status, updated_at, sent_to_patient_at, closed_at, patients(full_name, unit_id)",
          )
          .in("status", ABERTAS)
          .order("updated_at", { ascending: true })
          .limit(BATCH * 3);

        for (const row of (abertas ?? []) as unknown as Sale[]) {
          if (criados >= BATCH) break;
          const parado = diasDesde(row.sent_to_patient_at ?? row.updated_at);
          const etapas = reengageDays.filter((d) => parado >= d);
          if (etapas.length === 0) continue;
          const dia = etapas[etapas.length - 1]!;
          const nome = row.patients?.full_name ?? "Paciente";
          await registrar({
            sale: row,
            kind: "reengajamento",
            stepDay: dia,
            message: reengageMessage(nome, dia, row.package_name),
            title: `Reengajar ${nome} (dia ${dia} sem resposta)`,
          });
        }

        // 2) Pesquisa de satisfação depois do fechamento.
        const limiteNps = new Date(Date.now() - npsDays * 86_400_000).toISOString();
        const { data: fechadas } = await supabaseAdmin
          .from("package_sales")
          .select(
            "id, patient_id, package_name, status, updated_at, sent_to_patient_at, closed_at, patients(full_name, unit_id)",
          )
          .eq("status", "fechada")
          .not("closed_at", "is", null)
          .lte("closed_at", limiteNps)
          .order("closed_at", { ascending: true })
          .limit(BATCH);

        for (const row of (fechadas ?? []) as unknown as Sale[]) {
          if (criados >= BATCH) break;
          const nome = row.patients?.full_name ?? "Paciente";
          await registrar({
            sale: row,
            kind: "nps",
            stepDay: npsDays,
            message: npsMessage(nome, row.package_name),
            title: `Pesquisa de satisfação — ${nome}`,
          });
        }

        return Response.json({ ok: true, criados, reengageDays, npsDays });
      },
    },
  },
});
