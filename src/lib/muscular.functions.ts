import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { FUNCTIONAL_TEST_BUCKET } from "@/lib/functional-tests";
import {
  classify,
  goals,
  compareWithPrevious,
  bmi,
  asmi,
  type ClinicalReference,
  type MuscularAssessment,
} from "@/lib/muscular";

const IdInput = z.object({ assessmentId: z.string().uuid() });

const num = z.number().nullable();
const BioSchema = z.object({
  device_model: z.string().nullable(),
  weight_kg: num,
  height_cm: num,
  muscle_mass_kg: num,
  muscle_mass_pct: num,
  fat_mass_kg: num,
  fat_pct: num,
  lean_mass_kg: num,
  lean_mass_pct: num,
  appendicular_muscle_kg: num,
  water_total_l: num,
  water_intra_l: num,
  water_extra_l: num,
  water_lean_pct: num,
  hydration_index: num,
  phase_angle: num,
  bmr_kcal: num,
  muscle_fat_ratio: num,
  fat_pct_ref_min: num,
  fat_pct_ref_max: num,
  phase_angle_ref_min: num,
  phase_angle_ref_max: num,
  ilegiveis: z.array(z.string()),
});

export const ReportSchema = z.object({
  introducao: z.string(),
  testes: z.array(
    z.object({
      teste: z.string(),
      o_que_avalia: z.string(),
      resultado: z.string(),
      interpretacao: z.string(),
    }),
  ),
  evolucao: z.string().nullable(),
  conclusao: z.string(),
  metas_60_dias: z.array(z.string()),
  plano_autocuidado: z.object({
    fortalecimento: z.array(z.string()),
    caminhada: z.array(z.string()),
    equilibrio: z.array(z.string()),
    alimentacao: z.array(z.string()),
  }),
  mensagem_ao_paciente: z.string(),
  alertas_para_medico: z.array(z.string()),
});

const AuditSchema = z.object({ aprovado: z.boolean(), problemas: z.array(z.string()) });

const SYSTEM_AUDIT = `Você é um auditor clínico da AVANTE. Recebe (a) os dados e classificações originais e (b) o relatório gerado para o paciente.
Verifique:
1. Todo número citado no texto existe nos dados e está correto (valores, unidades, referências).
2. Nenhuma interpretação contradiz a classificação recebida (abaixo/limitrofe/adequado/acima).
3. Não há diagnóstico, nome de doença, medicamento, dose ou promessa de resultado/cura.
4. Exercícios são compatíveis com o risco de queda (TUG ≥ 12 s, 5xSTS com apoio ou > 12 s, apoio para andar exigem apoio/supervisão) e com a dor informada (EVA ou dor no teste ≥ 4 exige adaptação sem aumentar a dor).
5. Metas idênticas às recebidas (mesmos números e sentido).
Ignore "alertas_para_medico" nos itens 1-3 (é interno). Seja objetivo: cada problema em uma frase, citando o trecho. Se não houver problemas, aprovado=true e problemas=[].
Responda apenas no JSON pedido: {"aprovado": bool, "problemas": [..]}.`;

function apiKeyOrThrow() {
  const k = process.env["LOVABLE_API_KEY"];
  if (!k) throw new Error("IA indisponível: chave não configurada.");
  return k;
}

/** Lê a foto do laudo de bioimpedância e devolve os valores para a enfermeira conferir. */
export const extractBioimpedance = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ patientId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const apiKey = apiKeyOrThrow();
    const { supabase } = context;
    const { data: tests, error } = await supabase
      .from("functional_tests")
      .select("id, name, result_file_path, created_at")
      .eq("patient_id", data.patientId)
      .not("result_file_path", "is", null)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    const bio = (tests ?? []).find((t) => /bioimped/i.test(t.name));
    if (!bio?.result_file_path) throw new Error("Nenhuma foto de bioimpedância anexada para este paciente.");

    const file = await supabase.storage.from(FUNCTIONAL_TEST_BUCKET).download(bio.result_file_path);
    if (file.error || !file.data) throw new Error("Não foi possível ler a foto anexada.");
    const bytes = new Uint8Array(await file.data.arrayBuffer());
    const mediaType = file.data.type || "image/jpeg";
    const part =
      mediaType === "application/pdf"
        ? { type: "file" as const, data: bytes, mediaType }
        : { type: "image" as const, image: bytes, mediaType };

    const { structuredCall } = await import("@/lib/muscular-ai.server");
    const out = await structuredCall({
      apiKey,
      name: "bioimpedancia",
      schema: BioSchema,
      system:
        "Você transcreve laudos de bioimpedância. Extraia apenas números visíveis, nas unidades pedidas " +
        "(kg, %, litros, graus, kcal, cm). Nunca estime nem calcule: se um campo não aparece ou não está legível, use null " +
        "e cite o nome em 'ilegiveis'. Se o laudo mostrar a faixa normal do aparelho para gordura % ou ângulo de fase, " +
        "preencha os campos *_ref_min e *_ref_max.",
      messages: [
        { role: "user", content: [{ type: "text", text: "Transcreva este laudo de bioimpedância." }, part] },
      ],
    });
    return out;
  });

const SYSTEM_REPORT = `Você é o redator clínico da AVANTE – Centro de Controle da Dor. Escreve relatórios de avaliação da saúde muscular para pacientes, que serão revisados e assinados pelo médico responsável.
O bloco "funcional" traz notas 0–100 do hexágono (50 = limite da zona de risco), marcha 4 m e equilíbrio unipodal já calculados: use os números exatamente como vieram. Se houver marcha, explique-a em 1 frase como "o sinal vital do movimento"; se houver equilíbrio unipodal, explique-o em 1 frase como "segurança para evitar quedas". Inclua uma seção em "testes" para marcha e para equilíbrio somente quando presentes. Coloque os itens de funcional.alertas em alertas_para_medico.

REGRAS ABSOLUTAS
1. Use somente os números e as classificações recebidos no JSON. Nunca recalcule, nunca invente valores, pontos de corte ou diagnósticos.
2. A classificação de cada teste já vem pronta. Seu texto deve ser coerente com ela:
   - "abaixo" → "reduzida" / "abaixo do esperado para sua idade"
   - "limitrofe" → "discretamente reduzida" / "no limite"
   - "adequado" → "preservada" / "dentro do esperado"
   - "acima" → "acima do esperado" (para IMC e gordura, trate como ponto de atenção, com delicadeza)
3. Não use a palavra "sarcopenia", nem nomes de doenças, nem prescreva medicamentos ou doses. Suplementação só na forma "quando indicado pelo médico ou nutricionista".
4. Se um dado estiver ausente, omita a seção para o paciente, mas registre em "alertas_para_medico" qual teste ficou sem resultado.
5. Linguagem: português do Brasil, acolhedora, respeitosa, frases curtas, sem jargão. Trate o paciente por "o senhor"/"a senhora" conforme o sexo; na mensagem final use "Sr." ou "Sra." seguido do primeiro nome. Nunca use "Seu" ou "Dona".
6. Sempre equilibre: um ponto de atenção vem acompanhado de um ponto positivo real presente nos dados e do potencial de melhora.
7. Segurança do autocuidado: se TUG ≥ 12 s, se o 5xSTS > 12 s, se o 5xSTS exigiu apoio ou se o paciente usa apoio para andar, todos os exercícios de equilíbrio e de levantar/agachar devem citar apoio seguro próximo (cadeira firme, parede, bancada). Se houver dor (EVA ≥ 4, ou dor durante o teste ≥ 4) ou queixa principal, adapte e diga que os exercícios devem ser feitos sem aumentar a dor.
8. Metas: copie exatamente as metas recebidas; apenas redija-as em linguagem clara, sem mudar números.
9. Se houver avaliacao_anterior, preencha "evolucao" (2-3 frases) usando SOMENTE "comparacao_por_teste": cite antes/agora e se a meta anterior foi atingida (meta_atingida). Atenção ao "sentido": em "menor", valores que caem são melhora. Valorize conquistas; para metas não atingidas diga "em progresso". As metas novas (campo "metas") já partem dos valores atuais. Sem avaliação anterior, "evolucao" = null.
10. A frase "os músculos respondem aos exercícios em qualquer idade" só deve ser usada para pacientes com 60 anos ou mais.

ESTRUTURA (padrão AVANTE)
- introducao: por que fazemos esta avaliação (2 frases).
- testes: um item por teste presente, na ordem: composição corporal (bioimpedância), preensão palmar, 5xSTS, TUG. Cada um com o_que_avalia (1 frase), resultado (números) e interpretacao (2-3 frases).
- conclusao: 2-3 parágrafos curtos (capacidade funcional, pontos de atenção, potencial de recuperação, objetivo do cuidado).
- metas_60_dias: lista (metas para a reavaliação em 90 dias; o nome do campo é histórico).
- plano_autocuidado: fortalecimento (2-3x/semana), caminhada, equilíbrio (3x/semana), alimentação — itens objetivos com séries/repetições, conservadores e seguros para a idade.
  • Se TUG ≥ 12 s ou usa apoio para andar: caminhada e equilíbrio somente acompanhados/supervisionados, em local plano e seguro; nada de progressão por conta própria.
  • Alimentação: apenas orientações gerais (distribuir proteína nas refeições, hidratação, regularidade). Sem dietas, quantidades de nutrientes ou suplementos — isso fica com o médico ou nutricionista.
- mensagem_ao_paciente: 3 a 4 frases, calorosa: parabeniza, resume, motiva, cita a reavaliação em 90 dias. Sem assinatura (o sistema acrescenta "Equipe AVANTE").
- alertas_para_medico: lista interna (NUNCA vai ao paciente) com inconsistências, valores improváveis, dados ausentes ou achados que mereçam atenção clínica.

Campos ausentes do JSON significam "não informado" — nunca os trate como zero nem os mencione ao paciente. Não preencha campos com texto genérico só para não deixá-los vazios; listas podem ficar vazias.

Responda apenas no formato JSON pedido.`;

/** Classifica, calcula metas e pede à IA o texto do relatório (fica em rascunho até o médico aprovar). */
export const generateMuscularReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => IdInput.parse(i))
  .handler(async ({ data, context }) => {
    const apiKey = apiKeyOrThrow();
    const { supabase } = context;
    const { data: row, error } = await supabase
      .from("muscular_assessments" as never)
      .select("*")
      .eq("id", data.assessmentId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!row) throw new Error("Avaliação não encontrada.");
    const a = row as unknown as MuscularAssessment;
    if (a.status === "aprovado" || a.status === "enviado")
      throw new Error("Relatório já aprovado. Peça ao médico para reabrir.");
    if (!a.sex || a.age == null) throw new Error("Informe idade e sexo antes de gerar.");

    const { data: refs } = await supabase.from("clinical_references" as never).select("*");
    const cls = classify(a, (refs ?? []) as unknown as ClinicalReference[]);
    if (cls.length === 0) throw new Error("Registre ao menos um resultado de teste.");
    const gl = goals(a, cls);

    const { data: prevRows } = await supabase
      .from("muscular_assessments" as never)
      .select("*")
      .eq("patient_id", a.patient_id)
      .neq("id", a.id)
      .in("status", ["aprovado", "enviado"])
      .lt("assessed_on", a.assessed_on)
      .order("assessed_on", { ascending: false })
      .limit(1);
    const prev = (prevRows?.[0] ?? null) as unknown as MuscularAssessment | null;

    // Na reavaliação: diferença absoluta, %, e meta anterior atingida — calculado aqui, nunca pela IA.
    const evolution = prev ? compareWithPrevious(a, prev, prev.classifications ?? classify(prev, (refs ?? []) as unknown as ClinicalReference[])) : null;

    const { data: patient } = await supabase
      .from("patients")
      .select("full_name, current_medications")
      .eq("id", a.patient_id)
      .maybeSingle();
    const firstName = patient?.full_name?.split(" ")[0] ?? "";

    const pick = (x: MuscularAssessment) => Object.fromEntries(Object.entries({
      data: x.assessed_on,
      idade: x.age,
      sexo: x.sex,
      peso_kg: x.weight_kg,
      altura_cm: x.height_cm,
      imc: bmi(x),
      massa_muscular_kg: x.muscle_mass_kg,
      massa_muscular_pct: x.muscle_mass_pct,
      massa_gorda_kg: x.fat_mass_kg,
      gordura_pct: x.fat_pct,
      massa_magra_kg: x.lean_mass_kg,
      mma_altura2: asmi(x),
      agua_total_l: x.water_total_l,
      agua_intra_l: x.water_intra_l,
      agua_extra_l: x.water_extra_l,
      angulo_fase_graus: x.phase_angle,
      tmb_kcal: x.bmr_kcal,
      preensao_direita_kgf: x.grip_right_kgf,
      preensao_esquerda_kgf: x.grip_left_kgf,
      mao_dominante: x.dominant_hand,
      sts5_segundos: x.sts5_seconds,
      sts5_com_apoio: x.sts5_with_support,
      tug_segundos: x.tug_seconds,
      usa_apoio_para_andar: x.walking_aid,
      queixa_principal: x.main_complaint,
      dor_eva: x.pain_eva,
      dor_durante_teste: x.pain_during_test,
      observacoes_avaliador: x.assessor_notes,
    }).filter(([, v]) => v !== null && v !== undefined && v !== ""));

    // Hexágono, marcha e unipodal — calculados aqui, nunca pela IA.
    const { hexagonAxes, gaitResult, balanceResult, closedEyesResult, hexAlerts, normativeVersion } = await import("@/lib/hexagon");
    const { sedativeClasses } = await import("@/lib/sleep");
    const { data: normRows } = await supabase.from("normative_refs" as never).select("*");
    const norms = (normRows ?? []) as unknown as import("@/lib/hexagon").NormativeRef[];
    const axes = hexagonAxes(a, norms);
    const prevAxes = prev ? prev.hexagon_scores ?? hexagonAxes(prev, norms) : null;
    const gait = gaitResult(a);
    const bal = balanceResult(a);
    const alerts = hexAlerts(a, sedativeClasses((patient as { current_medications?: string | null } | null)?.current_medications ?? null));
    const axisOf = (k: string) => {
      const cur = axes.find((x) => x.chave === k);
      const old = prevAxes?.find((x) => x.chave === k);
      if (!cur || cur.nota == null) return null;
      return {
        nota: cur.nota,
        faixa: cur.faixa,
        valor_bruto: cur.valor_bruto,
        unidade: cur.unidade,
        variacao_nota: old?.nota != null ? cur.nota - old.nota : null,
        variacao_valor: old?.valor_bruto != null && cur.valor_bruto != null ? Math.round((cur.valor_bruto - old.valor_bruto) * 100) / 100 : null,
      };
    };
    const funcional = Object.fromEntries(Object.entries({
      hexagono: axes.map(({ rotulo, nota, faixa }) => ({ eixo: rotulo, nota, faixa })),
      marcha_4m: axisOf("marcha") && gait ? { ...axisOf("marcha"), melhor_tempo_s: gait.melhor_tempo_s, dispositivo_apoio: a.gait_aid, dor_durante_teste: a.gait_pain } : null,
      equilibrio_unipodal: axisOf("unipodal") && bal ? { ...axisOf("unipodal"), assimetria_pct: bal.assimetria_pct } : null,
      unipodal_olhos_fechados: closedEyesResult(a),
      alertas: alerts.length ? alerts : null,
    }).filter(([, v]) => v != null));

    const payload = {
      primeiro_nome: firstName,
      funcional,
      dados: pick(a),
      classificacoes: cls,
      metas: gl.map((g) => g.text),
      avaliacao_anterior: prev
        ? { data: prev.assessed_on, dados: pick(prev), classificacoes: prev.classifications, comparacao_por_teste: evolution }
        : null,
    };

    const { structuredCall } = await import("@/lib/muscular-ai.server");
    const call = () =>
      structuredCall({
        apiKey,
        name: "relatorio_saude_muscular",
        schema: ReportSchema,
        system: SYSTEM_REPORT,
        messages: [{ role: "user", content: JSON.stringify(payload) }],
      });
    let report;
    try {
      report = await call();
    } catch (e) {
      if (e instanceof z.ZodError) report = await call();
      else throw e;
    }

    // Auditoria independente: segunda chamada confere o relatório contra os dados originais.
    let audit: { aprovado: boolean; problemas: string[]; em?: string } | null = null;
    try {
      const out = await structuredCall({
        apiKey,
        name: "auditoria_relatorio",
        schema: AuditSchema,
        system: SYSTEM_AUDIT,
        messages: [
          { role: "user", content: JSON.stringify({ dados_originais: { ...payload, metas_detalhadas: gl }, relatorio: report }) },
        ],
      });
      audit = { ...out, em: new Date().toISOString() };
    } catch {
      audit = { aprovado: false, problemas: ["A auditoria automática não pôde ser concluída — revise o relatório com atenção redobrada."], em: new Date().toISOString() };
    }

    const { error: upErr } = await supabase
      .from("muscular_assessments" as never)
      .update({
        classifications: cls,
        goals: gl,
        report_json: report,
        edited_report_json: report,
        ai_audit: audit,
        evolution,
        hexagon_scores: axes,
        normative_version: normativeVersion(norms),
        status: "gerado_ia",
      } as never)
      .eq("id", a.id);
    if (upErr) throw new Error(upErr.message);

    // Alertas de marcha/equilíbrio/TUG ligam "Voltar para revisão médica".
    if (alerts.length) {
      await supabase.from("tasks").insert({
        patient_id: a.patient_id,
        title: "Voltar para revisão médica — força funcional",
        details: alerts.join(" "),
        type: "teste_funcional",
        priority: "alta",
        status: "pendente",
        needs_doctor_review: true,
        due_date: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
      } as never);
    }
    return { ok: true, alerts };
  });

/** Aprovação e assinatura (somente médico). Agenda a reavaliação em 90 dias (e checagem do TUG em 5 semanas se risco alto de queda). */
export const approveMuscularReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ assessmentId: z.string().uuid(), report: ReportSchema }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: isDoc }, { data: isAdmin }] = await Promise.all([
      supabase.rpc("has_role", { _user_id: userId, _role: "medico" }),
      supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    ]);
    if (!isDoc && !isAdmin) throw new Error("Somente o médico pode aprovar e assinar.");

    const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle();
    const { data: row, error } = await supabase
      .from("muscular_assessments" as never)
      .update({
        edited_report_json: data.report,
        status: "aprovado",
        approved_by: userId,
        approved_label: prof?.full_name ?? null,
        approved_at: new Date().toISOString(),
      } as never)
      .eq("id", data.assessmentId)
      .select("patient_id, assessed_on, tug_seconds")
      .maybeSingle();
    if (error) throw new Error(error.message);
    const r = row as unknown as { patient_id: string; assessed_on: string; tug_seconds: number | null } | null;
    if (!r) throw new Error("Avaliação não encontrada.");

    const at = (days: number) => {
      const d = new Date(r.assessed_on + "T12:00:00");
      d.setDate(d.getDate() + days);
      return d.toISOString().slice(0, 10);
    };
    const tasks: Record<string, unknown>[] = [
      {
        patient_id: r.patient_id,
        title: "Reavaliação da saúde muscular (90 dias)",
        details: "Repetir bioimpedância, preensão palmar, 5xSTS e TUG e comparar com a avaliação aprovada. Se possível, alinhar com o marco D90 dos questionários.",
        type: "teste_funcional",
        priority: "media",
        status: "pendente",
        due_date: at(90),
        created_by: userId,
      },
    ];
    // Risco alto de queda (TUG ≥ 20 s — EWGSOP2): checagem rápida só do TUG em 5 semanas.
    if (r.tug_seconds != null && r.tug_seconds >= 20) {
      tasks.push({
        patient_id: r.patient_id,
        title: "Checagem antecipada de segurança — TUG (risco alto de queda)",
        details: `TUG inicial ${r.tug_seconds} s. Repetir apenas o TUG com supervisão e verificar quedas, uso de apoio e adesão às orientações. Avaliação completa segue em 90 dias.`,
        type: "teste_funcional",
        priority: "alta",
        status: "pendente",
        due_date: at(35),
        created_by: userId,
      });
    }
    await supabase.from("tasks").insert(tasks as never);
    return { ok: true };
  });
