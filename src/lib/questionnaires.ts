export type QuestionnaireStatus =
  | "solicitado"
  | "enviado"
  | "em_preenchimento"
  | "concluido"
  | "resultado_recebido"
  | "encaminhado_medico"
  | "revisado"
  | "cancelado";

export const QUESTIONNAIRE_STATUSES: { value: QuestionnaireStatus; label: string }[] = [
  { value: "solicitado", label: "Solicitado" },
  { value: "enviado", label: "Enviado" },
  { value: "em_preenchimento", label: "Em preenchimento" },
  { value: "concluido", label: "Concluído" },
  { value: "resultado_recebido", label: "Resultado recebido" },
  { value: "encaminhado_medico", label: "Encaminhado ao médico" },
  { value: "revisado", label: "Revisado" },
  { value: "cancelado", label: "Cancelado" },
];

/** Questionários padrão aplicados pela clínica (a aplicação apenas controla, não executa). */
export const QUESTIONNAIRE_CATALOG = [
  "EVA (escala visual analógica de dor)",
  "Mapa da dor",
  "SF-36",
  "PCS (catastrofização da dor)",
  "TSK (cinesiofobia)",
  "DN4 (dor neuropática)",
  "HADS (ansiedade e depressão)",
  "FIQR (fibromialgia)",
  "PPS (cuidados paliativos)",
  "Karnofsky",
  "Nantes (nervo pudendo)",
  "PHQ-9 (sintomas depressivos)",
  "GAD-7 (sintomas de ansiedade)",
  "PEG",
  "FABQ (crenças de medo e evitação)",
  
  "WHOQOL-BREF (qualidade de vida)",
  "PPDI (incapacidade por dor pediátrica)",
] as const;


export const QUESTIONNAIRE_OTHER = "Outro";

export const QUESTIONNAIRE_BUCKET = "questionnaire-results";

/** Prazo sugerido para aplicação de questionários. */
export const QUESTIONNAIRE_DEFAULT_DAYS = 3;
