/**
 * Integração com o Avante Questionários (sistema separado, em avante.drcharlesoliveira.com.br).
 * Catálogo e utilitários que podem rodar no navegador.
 */

export const AVANTE_Q_SYSTEM = "Avante Questionários";

export interface AvanteQType {
  id: string;
  short: string;
  name: string;
}

/** Mesmos IDs de src/lib/questionnaires.ts do Avante Questionários. */
export const AVANTE_Q_TYPES: AvanteQType[] = [
  { id: "eva", short: "EVA", name: "EVA — Escala Visual Analógica" },
  { id: "pain_map", short: "Mapa", name: "Mapa da Dor" },
  { id: "sf36", short: "SF-36", name: "SF-36 — Qualidade de Vida" },
  { id: "pcs", short: "PCS", name: "PCS — Catastrofização da Dor" },
  { id: "spadi", short: "SPADI", name: "SPADI — Dor e Função do Ombro" },
  { id: "ndi", short: "NDI", name: "NDI — Incapacidade Cervical" },
  { id: "odi", short: "ODI", name: "Oswestry — Incapacidade Lombar" },
  { id: "tsk", short: "TSK", name: "TSK-17 — Cinesiofobia" },
  { id: "rmdq", short: "RMDQ", name: "Roland-Morris — Incapacidade Lombar" },
  { id: "dn4", short: "DN4", name: "DN4 — Triagem de Dor Neuropática (médico)" },
  { id: "hads", short: "HADS", name: "HADS — Ansiedade e Depressão" },
  { id: "hoos", short: "HOOS", name: "HOOS — Quadril" },
  { id: "koos12", short: "KOOS-12", name: "KOOS-12 — Joelho" },
  { id: "fiqr", short: "FIQR", name: "FIQR — Fibromialgia" },
  { id: "pps", short: "PPS", name: "PPS — Palliative Performance Scale" },
  { id: "kps", short: "KPS", name: "Karnofsky — Performance Status" },
  { id: "nantes", short: "Nantes", name: "Critérios de Nantes (médico)" },
  { id: "phq9", short: "PHQ-9", name: "PHQ-9 — Sintomas Depressivos" },
  { id: "gad7", short: "GAD-7", name: "GAD-7 — Sintomas de Ansiedade" },
  { id: "peg", short: "PEG", name: "PEG — Dor, Prazer e Atividade" },
  { id: "fabq", short: "FABQ", name: "FABQ — Medo-Evitação" },
  { id: "promis_pf", short: "PROMIS-PF", name: "PROMIS — Função Física" },
  { id: "promis_mobility_hip", short: "PROMIS-Mob", name: "PROMIS Mobility — Quadril" },
  { id: "isi", short: "ISI", name: "ISI — Gravidade da Insônia" },
  { id: "whoqol_bref", short: "WHOQOL", name: "WHOQOL-BREF — Qualidade de Vida" },
  { id: "ppdi", short: "PPDI", name: "PPDI — Dor Pediátrica" },
];

export const AVANTE_Q_DAYS = [0, 30, 90] as const;

export function avanteQShort(type: string): string {
  return AVANTE_Q_TYPES.find((t) => t.id === type)?.short ?? type;
}

/** Nome do questionário no CRM: "EVA · D0". */
export function avanteQName(type: string, day: number): string {
  return `${avanteQShort(type)} · D${day}`;
}

export type ScoreJson =
  | string
  | number
  | boolean
  | null
  | ScoreJson[]
  | { [k: string]: ScoreJson };

export interface AvanteAssessment {
  id: string;
  questionnaire_type: string;
  day: number;
  scheduled_date: string | null;
  token: string;
  responded_at: string | null;
  score: { [k: string]: ScoreJson } | null;
}

/** Número principal do escore (EVA usa value; os demais usam total). */
export function avanteScoreValue(score: AvanteAssessment["score"]): number | null {
  if (!score) return null;
  const v = score["value"] ?? score["total"];
  return typeof v === "number" && Number.isFinite(v) ? v : null;
}

export function avanteScoreText(score: AvanteAssessment["score"]): string {
  if (!score) return "—";
  if (score["recorded"] === true) return "registrado";
  const v = avanteScoreValue(score);
  if (v == null) return "respondido";
  const max = typeof score["max"] === "number" ? `/${score["max"]}` : "";
  return `${v}${max}`;
}

export function avanteScoreInterpretation(score: AvanteAssessment["score"]): string | null {
  const i = score?.["interpretation"];
  return typeof i === "string" ? i : null;
}
