/**
 * Avaliação inicial lombar (D0): instrumentos enviados ao paciente, fatores de
 * conversão para MME e sugestões da estratificação STarT Back.
 * Tudo determinístico; o médico confirma qualquer sugestão.
 */

/** Ordem do link: bandeiras vermelhas primeiro. */
export const LUMBAR_D0_INSTRUMENTS = [
  "Bandeiras vermelhas (lombar)",
  "NRS dor lombar",
  "Roland-Morris (RMDQ)",
  "STarT Back",
  "DN4 (entrevista)",
  "PROMIS Distúrbio do Sono",
  "STOP-Bang (risco de apneia)",
  "PHQ-9 (sintomas depressivos)",
  "GAD-7 (sintomas de ansiedade)",
] as const;

/** Avaliação inicial cervical (D0). */
export const CERVICAL_D0_INSTRUMENTS = [
  "Bandeiras vermelhas (cervical)",
  "NRS dor cervical",
  "NDI (Neck Disability Index)", // licença "verificar": se desativado, o envio troca por PROMIS Função Física
  "Keele STarT MSK",
  "DN4 (entrevista cervical)",
  "MIDAS (cefaleia cervicogênica)",
  "PROMIS Distúrbio do Sono",
  "STOP-Bang (risco de apneia)",
  "PHQ-9 (sintomas depressivos)",
  "GAD-7 (sintomas de ansiedade)",
] as const;

/** Avaliação inicial de fibromialgia (D0). Sono entra direto no plano completo + PSQI. */
export const FIBRO_D0_INSTRUMENTS = [
  "ACR 2016 (WPI + SSS)",
  "FIQR (impacto da fibromialgia)",
  "CSI (sensibilização central)",
  "NRS dor (fibromialgia)",
  "ISI (insônia)",
  "Epworth (sonolência diurna)",
  "STOP-Bang (risco de apneia)",
  "PSQI (qualidade do sono de Pittsburgh)",
  "Pernas inquietas (triagem)",
  "PHQ-9 (sintomas depressivos)",
  "GAD-7 (sintomas de ansiedade)",
  "PCS (catastrofização da dor)",
  "IPAQ curto (atividade física)",
  "Comorbidades (fibromialgia)",
  "MIDAS (fibromialgia)",
] as const;

export const LAB_EXAMS = [
  "Hemograma", "VHS", "PCR", "TSH", "CK", "Vitamina D", "Vitamina B12", "Ferritina", "Glicemia",
  "Função renal", "Função hepática", "FAN (opcional)", "FR (opcional)",
] as const;
export type LabStatus = "pendente" | "normal" | "alterado";

export const KEELE_GUIDANCE: Record<"baixo" | "medio" | "alto", { title: string; items: string[] }> = {
  baixo: { title: "Baixo risco", items: ["Seguimento leve"] },
  medio: { title: "Médio risco", items: ["Seguimento padrão"] },
  alto: {
    title: "Alto risco",
    items: ["Aplicar TSK (cinesiofobia)", "Avaliação de psicologia", "Terapias com abordagem psicologicamente informada"],
  },
};

/** Fatores de conversão para MME (mg/dia de morfina oral), referência CDC 2022. Editar após revisão. */
export const MME_FACTORS: Record<string, { label: string; factor: number; unit: string }> = {
  morfina: { label: "Morfina oral", factor: 1, unit: "mg" },
  codeina: { label: "Codeína", factor: 0.15, unit: "mg" },
  tramadol: { label: "Tramadol", factor: 0.2, unit: "mg" },
  tapentadol: { label: "Tapentadol", factor: 0.4, unit: "mg" },
  oxicodona: { label: "Oxicodona", factor: 1.5, unit: "mg" },
  hidromorfona: { label: "Hidromorfona", factor: 5, unit: "mg" },
  metadona: { label: "Metadona", factor: 4.7, unit: "mg" },
  fentanil_td: { label: "Fentanil adesivo", factor: 2.4, unit: "mcg/h" },
  buprenorfina_td: { label: "Buprenorfina adesivo", factor: 12.6, unit: "mcg/h" },
};

export interface OpioidMed {
  drug: string;
  /** Dose total diária (mg/dia; adesivos em mcg/h). */
  daily_dose: number;
}

export function mmeOf(med: OpioidMed): number {
  const f = MME_FACTORS[med.drug]?.factor ?? 0;
  return Math.round(med.daily_dose * f * 10) / 10;
}

export function totalMme(meds: OpioidMed[]): number {
  return Math.round(meds.reduce((a, m) => a + mmeOf(m), 0) * 10) / 10;
}

export function mmeBand(total: number) {
  if (total >= 90) return { label: "≥ 90 MME/dia — risco alto", tone: "late" as const };
  if (total >= 50) return { label: "50–89 MME/dia — atenção", tone: "soon" as const };
  return { label: "< 50 MME/dia", tone: "ok" as const };
}

export const STARTBACK_GUIDANCE: Record<"baixo" | "medio" | "alto", { title: string; items: string[] }> = {
  baixo: { title: "Baixo risco", items: ["Seguimento leve"] },
  medio: { title: "Médio risco", items: ["Seguimento padrão"] },
  alto: {
    title: "Alto risco",
    items: [
      "Aplicar TSK (cinesiofobia)",
      "Avaliação de psicologia",
      "Terapias com abordagem psicologicamente informada",
    ],
  },
};

export function startBackRiskFromLabel(label: string | null | undefined) {
  if (!label) return null;
  if (/alto/i.test(label)) return "alto" as const;
  if (/m[eé]dio/i.test(label)) return "medio" as const;
  if (/baixo/i.test(label)) return "baixo" as const;
  return null;
}
