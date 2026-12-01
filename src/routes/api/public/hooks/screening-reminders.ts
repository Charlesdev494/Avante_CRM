import { createFileRoute } from "@tanstack/react-router";
import { SCREENING_REMINDER_DAYS, reminderMessage, type ScreeningItemKind } from "@/lib/screening";

/** Quantidade máxima de lembretes gerados por execução. */
const BATCH = 25;

type Pendencia = {
  patientId: string;
  patientName: string;
  itemKind: ScreeningItemKind;
  itemId: string;
  itemName: string;
  days: number;
  unitId: string | null;
};

function diasDesde(iso: string) {
  return Math.floor((Date.now() - new Date(iso).getTime()) / 86_400_000);
}

/**
 * Job diário: procura questionários, testes funcionais e bioimpedâncias parados
 * há mais de três dias e cria um lembrete da IARA para a equipe entrar em contato.
 * Chamado pelo agendador com o cabeçalho x-cron-token.
 */
export const Route = createFileRoute("/api/public/hooks/screening-reminders")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["CRON_TOKEN"] ?? process.env["IARA_WEBHOOK_TOKEN"];
        if (!secret) return new Response("Canal indisponível.", { status: 503 });
        if (request.headers.get("x-cron-token") !== secret) {
          return new Response("Não autorizado.", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const limite = new Date(Date.now() - SCREENING_REMINDER_DAYS * 86_400_000).toISOString();
        const hoje = new Date().toISOString().slice(0, 10);
        const pendencias: Pendencia[] = [];

        const { data: quests } = await supabaseAdmin
          .from("questionnaires")
          .select("id, name, patient_id, status, updated_at, patients(full_name, unit_id)")
          .in("status", ["solicitado", "enviado", "em_preenchimento"])
          .lt("updated_at", limite)
          .order("updated_at")
          .limit(BATCH);

        for (const q of quests ?? []) {
          const p = q.patients as { full_name: string; unit_id: string | null } | null;
          if (!p) continue;
          pendencias.push({
            patientId: q.patient_id,
            patientName: p.full_name,
            itemKind: "questionario",
            itemId: q.id,
            itemName: q.name,
            days: diasDesde(q.updated_at),
            unitId: p.unit_id,
          });
        }

        const { data: tests } = await supabaseAdmin
          .from("functional_tests")
          .select("id, name, patient_id, status, updated_at, patients(full_name, unit_id)")
          .in("status", ["solicitado", "agendado"])
          .lt("updated_at", limite)
          .order("updated_at")
          .limit(BATCH);

        for (const t of tests ?? []) {
          const p = t.patients as { full_name: string; unit_id: string | null } | null;
          if (!p) continue;
          pendencias.push({
            patientId: t.patient_id,
            patientName: p.full_name,
            itemKind: /bioimped/i.test(t.name) ? "bioimpedancia" : "teste_funcional",
            itemId: t.id,
            itemName: t.name,
            days: diasDesde(t.updated_at),
            unitId: p.unit_id,
          });
        }

        let criados = 0;
        for (const p of pendencias.slice(0, BATCH)) {
          const mensagem = reminderMessage({
            patientName: p.patientName,
            itemKind: p.itemKind,
            itemName: p.itemName,
            days: p.days,
          });

          const { error } = await supabaseAdmin.from("screening_reminders").insert({
            patient_id: p.patientId,
            item_kind: p.itemKind,
            item_id: p.itemId,
            sent_on: hoje,
            message: mensagem,
          });
          // Conflito significa que o lembrete de hoje já existe: seguimos adiante.
          if (error) continue;
          criados += 1;

          await supabaseAdmin.from("follow_ups").insert({
            patient_id: p.patientId,
            unit_id: p.unitId,
            channel: "whatsapp",
            author: "ia",
            summary: `IARA preparou lembrete de ${p.itemName} (parado há ${p.days} dias):\n${mensagem}`,
          });

          await supabaseAdmin.from("tasks").insert({
            patient_id: p.patientId,
            title: `Lembrar paciente: ${p.itemName}`,
            details: mensagem,
            type: "contato",
            priority: "alta",
            status: "pendente",
            due_date: hoje,
            needs_doctor_review: false,
          });
        }

        return Response.json({ ok: true, verificados: pendencias.length, lembretes: criados });
      },
    },
  },
});
