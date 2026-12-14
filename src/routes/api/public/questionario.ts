import { createFileRoute } from "@tanstack/react-router";
import type { AvanteAssessment, ScoreJson } from "@/lib/avante-questionario";

type Body = {
  assessment_id?: string;
  crm_patient_id?: string;
  questionnaire_type?: string;
  day?: number;
  scheduled_date?: string | null;
  responded_at?: string | null;
  score?: { [k: string]: ScoreJson } | null;
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Recebe do Avante Questionários o aviso de que o paciente respondeu.
 * Exige o cabeçalho x-integracao-token igual a INTEGRACAO_QUESTIONARIO_TOKEN.
 */
export const Route = createFileRoute("/api/public/questionario")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { tokenConfere, espelharAvaliacoes } = await import(
          "@/lib/avante-questionario.server"
        );
        if (!process.env["INTEGRACAO_QUESTIONARIO_TOKEN"]) {
          return new Response("Integração não configurada.", { status: 503 });
        }
        if (!tokenConfere(request.headers.get("x-integracao-token"))) {
          return new Response("Não autorizado.", { status: 401 });
        }

        let body: Body;
        try {
          body = (await request.json()) as Body;
        } catch {
          return new Response("JSON inválido.", { status: 400 });
        }
        if (
          !body.assessment_id ||
          !UUID.test(body.assessment_id) ||
          !body.crm_patient_id ||
          !UUID.test(body.crm_patient_id) ||
          !body.questionnaire_type ||
          typeof body.day !== "number"
        ) {
          return new Response("Dados incompletos.", { status: 400 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        /* eslint-disable @typescript-eslint/no-explicit-any */
        const admin = supabaseAdmin as any;

        const { data: paciente } = await admin
          .from("patients")
          .select("id")
          .eq("id", body.crm_patient_id)
          .maybeSingle();
        if (!paciente) return new Response("Paciente não encontrado.", { status: 404 });

        const assessment: AvanteAssessment = {
          id: body.assessment_id,
          questionnaire_type: body.questionnaire_type,
          day: body.day,
          scheduled_date: body.scheduled_date ?? null,
          // O link já foi gravado quando o protocolo foi aplicado.
          token: "",
          responded_at: body.responded_at ?? new Date().toISOString(),
          score: body.score ?? null,
        };

        // Só atualiza avaliações que o CRM já conhece (aplicadas pelo CRM).
        const { data: q } = await admin
          .from("questionnaires")
          .select("id, patient_id")
          .eq("external_ref", body.assessment_id)
          .maybeSingle();
        if (!q) return Response.json({ ok: true, ignorado: true });
        if (q.patient_id !== paciente.id) {
          return new Response("Avaliação não pertence a este paciente.", { status: 409 });
        }

        try {
          const r = await espelharAvaliacoes({
            db: admin,
            admin,
            patientId: paciente.id,
            assessments: [assessment],
            createdBy: null,
          });
          return Response.json({ ok: true, ...r });
        } catch (e) {
          console.error("[questionario] falha ao registrar resposta", e);
          return new Response("Falha ao registrar.", { status: 500 });
        }
      },
    },
  },
});
