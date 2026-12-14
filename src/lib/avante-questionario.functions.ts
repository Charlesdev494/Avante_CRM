import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { AVANTE_Q_TYPES, type AvanteAssessment } from "@/lib/avante-questionario";

type Resultado = { patient_id: string | null; assessments: AvanteAssessment[] };

const tiposValidos = AVANTE_Q_TYPES.map((t) => t.id) as [string, ...string[]];

/* eslint-disable @typescript-eslint/no-explicit-any */
async function pacienteComAcesso(supabase: any, patientId: string) {
  const { data: ok } = await supabase.rpc("can_access_patient", { _patient_id: patientId });
  if (!ok) throw new Error("Sem acesso a este paciente.");
  const { data: p, error } = await supabase
    .from("patients")
    .select("id, full_name, birth_date, whatsapp, phone, email, doctor_name")
    .eq("id", patientId)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (!p) throw new Error("Paciente não encontrado.");
  return p as {
    id: string;
    full_name: string;
    birth_date: string | null;
    whatsapp: string | null;
    phone: string | null;
    email: string | null;
    doctor_name: string | null;
  };
}

/**
 * Aplica um protocolo no Avante Questionários para o paciente do CRM:
 * cria (ou reaproveita) o paciente lá, agenda as avaliações e espelha cada
 * uma aqui como questionário "enviado" com o link de resposta.
 */
export const aplicarAvanteQuestionario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        patientId: z.string().uuid(),
        tipos: z.array(z.enum(tiposValidos)).min(1).max(26),
        dias: z.array(z.number().int().min(0).max(365)).min(1).max(10),
        revisaoMedica: z.boolean().default(false),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const p = await pacienteComAcesso(context.supabase, data.patientId);
    const { chamarQuestionario, espelharAvaliacoes } = await import(
      "@/lib/avante-questionario.server"
    );
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const res = await chamarQuestionario<Resultado>("crm_aplicar_protocolo", {
      _crm_patient_id: p.id,
      _nome: p.full_name,
      _nascimento: p.birth_date,
      _telefone: p.whatsapp ?? p.phone,
      _email: p.email,
      _medico: p.doctor_name,
      _medico_email: (context.claims as { email?: string }).email ?? null,
      _tipos: data.tipos,
      _dias: data.dias,
    });

    const escolhidos = res.assessments.filter(
      (a) => data.tipos.includes(a.questionnaire_type) && data.dias.includes(a.day),
    );
    const r = await espelharAvaliacoes({
      db: context.supabase as any,
      admin: supabaseAdmin as any,
      patientId: p.id,
      assessments: escolhidos,
      createdBy: context.userId,
      revisaoMedica: data.revisaoMedica,
    });

    if (r.criados > 0) {
      await context.supabase.from("follow_ups").insert({
        patient_id: p.id,
        channel: "sistema",
        summary: `Protocolo aplicado no Avante Questionários (dias ${data.dias.join(", ")}): ${r.criados} questionário(s).`,
        created_by: context.userId,
      } as never);
    }
    return { ...r, assessments: res.assessments };
  });

/** Busca as avaliações e escores do paciente no Avante Questionários e atualiza o CRM. */
export const sincronizarAvanteQuestionario = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ patientId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const p = await pacienteComAcesso(context.supabase, data.patientId);
    const { chamarQuestionario, espelharAvaliacoes, linkResposta } = await import(
      "@/lib/avante-questionario.server"
    );
    const res = await chamarQuestionario<Resultado>("crm_resultados", {
      _crm_patient_id: p.id,
    });
    if (!res.patient_id) return { ligado: false, assessments: [], criados: 0, respondidos: 0 };

    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const r = await espelharAvaliacoes({
      db: supabaseAdmin as any,
      admin: supabaseAdmin as any,
      patientId: p.id,
      assessments: res.assessments,
      createdBy: context.userId,
    });
    return {
      ligado: true,
      ...r,
      assessments: res.assessments.map((a) => ({ ...a, link: linkResposta(a.token) })),
    };
  });
