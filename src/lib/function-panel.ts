/** Painel de função / vida diária: instrumentos de capacidade funcional e reavaliação. */

export const FUNCTION_PANEL = "funcao";

/** Nomes mantidos exatamente como já existiam na lista geral, para não quebrar o histórico. */
export const FUNCTION_EXISTING = [
  "Oswestry (lombar)",
  "Roland-Morris (incapacidade lombar)",
  "SPADI (ombro)",
  "NDI (cervical)",
  "HOOS (lesão e osteoartrite do quadril)",
  "KOOS-12 (joelho)",
  "PROMIS (função física)",
  "PROMIS Mobility (quadril)",
] as const;

export const PSFS_NAME = "PSFS (atividades escolhidas pelo paciente)";
export const PGIC_NAME = "PGIC (percepção global de mudança)";

export const PSFS_MAX_ACTIVITIES = 3;

export const FUNCTION_CATALOG = [...FUNCTION_EXISTING, PSFS_NAME, PGIC_NAME] as const;

export const FUNCTION_PLAN_LABEL = "Plano função completo";

/** Instrumentos específicos de região do corpo. */
export const REGIONAL_FUNCTION_ITEMS = [
  "Oswestry (lombar)",
  "Roland-Morris (incapacidade lombar)",
  "SPADI (ombro)",
  "NDI (cervical)",
  "HOOS (lesão e osteoartrite do quadril)",
  "KOOS-12 (joelho)",
] as const;

export const PROMIS_FUNCTION_NAME = "PROMIS (função física)";

/** No Dia 0 só se aceita 1 instrumento regional (2 em dor multirregional). */
export const DAY_ZERO_MAX_REGIONAL = 2;

export function isRegionalFunction(name: string) {
  return (REGIONAL_FUNCTION_ITEMS as readonly string[]).includes(name);
}

export const FUNCTION_PLAN_ITEMS = [PSFS_NAME, "PROMIS (função física)"] as const;

/** Prazo sugerido para os instrumentos de função. */
export const FUNCTION_DEFAULT_DAYS = 3;

export const FUNCTION_FREQUENCIES = [
  { value: "d0_d30_d90", label: "Dia 0, D30 e D90" },
  { value: "baseline_4_8", label: "Baseline, 4 e 8 semanas" },
  { value: "baseline", label: "Somente baseline" },
  { value: "4_semanas", label: "A cada 4 semanas" },
  { value: "8_semanas", label: "A cada 8 semanas" },
  { value: "3_meses", label: "A cada 3 meses" },
  { value: "retorno", label: "A cada retorno" },
] as const;

export const FUNCTION_DEFAULT_FREQUENCY = "baseline_4_8";

export function frequencyLabel(value?: string | null) {
  if (!value) return null;
  return FUNCTION_FREQUENCIES.find((f) => f.value === value)?.label ?? value;
}

export function defaultFrequency(name: string) {
  if (isPgic(name)) return "retorno";
  if (hasMilestoneCadence(name)) return FUNCTION_CADENCE_FREQUENCY;
  return FUNCTION_DEFAULT_FREQUENCY;
}

/** Cadência fixa do instrumento regional (ou do PROMIS, quando usado no lugar dele). */
export const FUNCTION_CADENCE_FREQUENCY = "d0_d30_d90";

export function hasMilestoneCadence(name: string) {
  return isRegionalFunction(name) || name === PROMIS_FUNCTION_NAME;
}

export interface FunctionMilestone {
  key: string;
  label: string;
  days: number;
}

/** Reaplicações automáticas a partir do Dia 0. */
export const FUNCTION_CADENCE_MILESTONES: FunctionMilestone[] = [
  { key: "d30", label: "D30", days: 30 },
  { key: "d90", label: "D90", days: 90 },
];

/** Marcos oferecidos quando o paciente segue em acompanhamento depois do D90. */
export const FUNCTION_EXTRA_MILESTONES: FunctionMilestone[] = [
  { key: "d180", label: "D180", days: 180 },
  { key: "alta", label: "Alta", days: 7 },
];

export function milestoneGuidance(label: string) {
  return `Reaplicação ${label}: repetir exatamente o mesmo instrumento aplicado no Dia 0.`;
}

/** Identifica uma reaplicação já criada, para não duplicar o mesmo marco. */
export function isMilestoneOf(guidance: string | null | undefined, label: string) {
  return (guidance ?? "").startsWith(`Reaplicação ${label}:`);
}

export function addDaysIso(days: number, from?: string) {
  const base = from ? new Date(`${from}T12:00:00`) : new Date();
  base.setDate(base.getDate() + days);
  return base.toISOString().slice(0, 10);
}

export function isPsfs(name: string) {
  return /\bPSFS\b/i.test(name);
}

export function isPgic(name: string) {
  return /\bPGIC\b/i.test(name);
}

export interface PsfsActivity {
  id: string;
  questionnaire_id: string;
  patient_id: string;
  position: number;
  activity: string;
  score: number | null;
  created_at: string;
}

/** Escala do PGIC: percepção de mudança desde o início do tratamento. */
export const PGIC_OPTIONS = [
  { value: 1, label: "1 · Muito pior" },
  { value: 2, label: "2 · Pior" },
  { value: 3, label: "3 · Um pouco pior" },
  { value: 4, label: "4 · Sem mudança" },
  { value: 5, label: "5 · Um pouco melhor" },
  { value: 6, label: "6 · Melhor" },
  { value: 7, label: "7 · Muito melhor" },
] as const;

export function psfsAverage(items: PsfsActivity[]) {
  const scores = items.map((i) => i.score).filter((s): s is number => typeof s === "number");
  if (scores.length === 0) return null;
  return scores.reduce((a, b) => a + b, 0) / scores.length;
}
