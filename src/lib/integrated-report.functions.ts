import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const FUNCTION_NAMES = ["Roland-Morris", "NDI", "PROMIS (função física)", "PROMIS Função Física", "FIQR"];
const SLEEP_NAMES = ["PROMIS Distúrbio do Sono", "PROMIS Prejuízo Relacionado ao Sono", "STOP-Bang"];

const PROMPT = `Você redige o RELATÓRIO FINAL INTEGRADO (função, sono e força) no padrão AVANTE, em português do Brasil, para o paciente.
Regras obrigatórias:
- Trate por "Sr." ou "Sra." seguido do primeiro nome (use o campo tratamento). Nunca "Seu" ou "Dona".
- Use SOMENTE os números e classificações do JSON. Não invente dados, diagnósticos, medicamentos, prognósticos ou promessas.
- Valor null = "não avaliado nesta etapa". Nunca trate ausência como zero.
- Não mencione alertas médicos, riscos graves ou decisões clínicas.
- Estrutura em markdown: título "Seu relatório AVANTE"; seções "Sua função no dia a dia", "Seu sono", "Sua força"; "Como as três áreas se conectam" (2-3 frases, só com o que os dados mostram); "Próximos passos" (metas já presentes no JSON).
- Linguagem simples, acolhedora, frases curtas. Máximo ~450 palavras.`;

type Resp = { questionnaire_name: string; score: number | null; submitted_at: string };

function latest(rows: Resp[], names: string[]) {
  const out: Record<string, { score: number | null; data: string }> = {};
  for (const r of [...rows].sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))) {
    const n = names.find((k) => r.questionnaire_name.toLowerCase().includes(k.toLowerCase()));
    if (n) out[r.questionnaire_name] = { score: r.score ?? null, data: r.submitted_at.slice(0, 10) };
  }
  return out;
}

/**
 * Gera o relatório integrado quando função, sono e força foram pedidos e têm resultado.
 * Idempotente: uma nova aplicação (dados novos) gera um novo relatório; os mesmos dados não duplicam.
 * Sempre nasce "aguardando revisão" — nunca vai ao paciente sem enfermeira ou médico.
 */
export const generateIntegratedReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ patientId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const pid = data.patientId;

    const [{ data: patient }, { data: qs }, { data: musc }, { data: resp }, { data: psfs }] = await Promise.all([
      supabase.from("patients").select("full_name").eq("id", pid).maybeSingle(),
      supabase.from("questionnaires").select("name, panel, pgic_score, status").eq("patient_id", pid),
      supabase
        .from("muscular_assessments")
        .select("id, assessed_on, status, sex, classifications, goals, hexagon_scores, grip_right_kgf, grip_left_kgf, sts5_seconds, tug_seconds")
        .eq("patient_id", pid)
        .order("assessed_on", { ascending: false }),
      supabase.from("questionnaire_responses").select("questionnaire_name, score, submitted_at").eq("patient_id", pid),
      supabase.from("psfs_activities").select("activity, score, updated_at").eq("patient_id", pid),
    ]);
    if (!patient) return { status: "sem_paciente" as const, missing: [] as string[] };

    const active = (qs ?? []).filter((q) => q.status !== "cancelado");
    const asked = {
      funcao: active.some((q) => q.panel === "funcao"),
      sono: active.some((q) => q.panel === "sono"),
      forca: (musc ?? []).length > 0,
    };
    if (!asked.funcao || !asked.sono || !asked.forca)
      return { status: "nao_solicitado" as const, missing: Object.entries(asked).filter(([, v]) => !v).map(([k]) => k) };

    const rows = (resp ?? []) as Resp[];
    const funcao = latest(rows, FUNCTION_NAMES);
    const sono = latest(rows, SLEEP_NAMES);
    const psfsItems = (psfs ?? []).filter((p) => p.score != null);
    const psfsMedia = psfsItems.length ? Math.round((psfsItems.reduce((s, p) => s + (p.score ?? 0), 0) / psfsItems.length) * 10) / 10 : null;
    const pgic = active.find((q) => q.pgic_score != null)?.pgic_score ?? null;
    const forcaAprov = (musc ?? []).find((m) => m.status === "aprovado" || m.status === "enviado");

    const missing: string[] = [];
    if (!Object.keys(funcao).length && psfsMedia == null) missing.push("função");
    if (!Object.keys(sono).length) missing.push("sono");
    if (!forcaAprov) missing.push("força (relatório muscular aprovado)");
    if (missing.length) return { status: "aguardando_dados" as const, missing };

    const signature = JSON.stringify([
      Object.values(funcao).map((v) => v.data),
      Object.values(sono).map((v) => v.data),
      psfsItems.map((p) => p.updated_at).sort().at(-1) ?? null,
      forcaAprov!.id,
    ]);
    const { data: existing } = await supabase
      .from("integrated_reports" as never)
      .select("id")
      .eq("patient_id", pid)
      .eq("data_signature", signature)
      .maybeSingle();
    if (existing) return { status: "existente" as const, missing: [] as string[] };

    const first = patient.full_name.trim().split(/\s+/)[0] ?? "";
    const sex = forcaAprov!.sex ?? "";
    const fem = /^f/i.test(sex);
    const payload = {
      tratamento: sex ? `${fem ? "Sra." : "Sr."} ${first}` : first,
      funcao: { instrumentos: funcao, psfs_media_0a10: psfsMedia, psfs_atividades: psfsItems.map((p) => ({ atividade: p.activity, nota: p.score })), pgic },
      sono: { instrumentos: sono },
      forca: {
        avaliado_em: forcaAprov!.assessed_on,
        preensao_dir_kgf: forcaAprov!.grip_right_kgf,
        preensao_esq_kgf: forcaAprov!.grip_left_kgf,
        sentar_levantar_5x_s: forcaAprov!.sts5_seconds,
        tug_s: forcaAprov!.tug_seconds,
        classificacoes: forcaAprov!.classifications,
        metas: forcaAprov!.goals,
      },
    };

    const apiKey = process.env["LOVABLE_API_KEY"];
    let md: string | null = null;
    if (apiKey) {
      const { textCall } = await import("@/lib/muscular-ai.server");
      md = await textCall({ apiKey, system: PROMPT, prompt: JSON.stringify(payload) }).catch(() => null);
    }

    const { error } = await supabase.from("integrated_reports" as never).insert({
      patient_id: pid,
      payload,
      data_signature: signature,
      patient_md: md,
      status: "aguardando_revisao",
      created_by: userId,
    } as never);
    if (error && !/duplicate/i.test(error.message)) throw new Error(error.message);

    await supabase.from("tasks").insert({
      patient_id: pid,
      title: "Revisar relatório final integrado (função, sono e força)",
      details: "Enfermeira ou médico revisa e libera. O paciente não recebe nada antes disso.",
      type: "acompanhamento",
      priority: "media",
      status: "pendente",
      due_date: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
      created_by: userId,
    } as never);
    return { status: "gerado" as const, missing: [] as string[] };
  });

/** Enfermeira ou médico revisa o texto e libera. O banco confere o papel e registra quem e quando. */
export const releaseIntegratedReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), text: z.string().min(20).max(20000) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle();
    const { error: e1 } = await supabase.from("integrated_reports" as never).update({ edited_md: data.text } as never).eq("id", data.id);
    if (e1) throw new Error(e1.message);
    const { error } = await supabase
      .from("integrated_reports" as never)
      .update({ status: "liberado", approved_label: prof?.full_name ?? null } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
