/**
 * Regras da cadência automática de follow-up.
 *
 * Reengajamento: propostas em aberto (aprovada pelo médico ou enviada) que ficam
 * sem novidade por X dias entram na fila da secretária IA.
 * Pesquisa de satisfação: propostas fechadas recebem um contato X dias depois.
 */

export const DEFAULT_REENGAGE_DAYS = [2, 7, 15, 30];
export const DEFAULT_NPS_DAYS = 7;

export interface FollowupSettings {
  id: string;
  reengage_days: number[];
  nps_days: number;
  enabled: boolean;
  notes: string | null;
  updated_at: string;
}

export type FollowUpKind = "manual" | "reengajamento" | "nps";

export const FOLLOWUP_KINDS: { value: FollowUpKind; label: string }[] = [
  { value: "reengajamento", label: "Reengajamento" },
  { value: "nps", label: "Pesquisa de satisfação" },
  { value: "manual", label: "Contato manual" },
];

export type FollowUpOutcome = "respondeu" | "nao_respondeu" | "remarcou";

export const FOLLOWUP_OUTCOMES: { value: FollowUpOutcome; label: string; chip: string }[] = [
  { value: "respondeu", label: "Respondeu", chip: "bg-status-ok-soft text-status-ok" },
  { value: "nao_respondeu", label: "Não respondeu", chip: "bg-status-late-soft text-status-late" },
  { value: "remarcou", label: "Remarcou", chip: "bg-status-soon-soft text-status-soon" },
];

export function outcomeMeta(value: string | null) {
  return FOLLOWUP_OUTCOMES.find((o) => o.value === value) ?? null;
}

export function kindLabel(value: string) {
  return FOLLOWUP_KINDS.find((k) => k.value === value)?.label ?? "Contato";
}

/** Transforma "2, 7, 15" em uma lista limpa e ordenada de dias. */
export function parseDays(input: string): number[] {
  const days = input
    .split(/[^\d]+/)
    .map((n) => Number(n))
    .filter((n) => Number.isInteger(n) && n > 0 && n <= 365);
  return Array.from(new Set(days)).sort((a, b) => a - b);
}

/** Mensagem sugerida para cada etapa da cadência de reengajamento. */
export function reengageMessage(patientName: string, day: number, packageName: string) {
  const first = patientName.split(" ")[0] ?? patientName;
  if (day <= 3) {
    return `Olá ${first}, tudo bem? Passando para saber se ficou alguma dúvida sobre o plano ${packageName} que combinamos. Posso explicar cada etapa com calma.`;
  }
  if (day <= 10) {
    return `Olá ${first}, tudo bem? Continuo à disposição para o plano ${packageName}. O que ainda está pesando na decisão: o valor, a agenda ou conversar em família? Consigo ajudar nos três.`;
  }
  if (day <= 20) {
    return `Olá ${first}, tudo bem? Não quero que o(a) senhor(a) fique mais tempo com dor. Consigo iniciar o ${packageName} por uma etapa menor ou parcelar o investimento. Podemos conversar?`;
  }
  return `Olá ${first}, tudo bem? Faz um tempo desde a nossa conversa sobre o ${packageName}. Como está a dor hoje? Se preferir deixar para mais adiante, me diga o motivo para eu registrar e procurá-lo(a) no momento certo.`;
}

/** Mensagem da pesquisa de satisfação enviada após o procedimento. */
export function npsMessage(patientName: string, packageName: string) {
  const first = patientName.split(" ")[0] ?? patientName;
  return `Olá ${first}, tudo bem? Já se passaram alguns dias desde o início do ${packageName}. De 0 a 10, o quanto o(a) senhor(a) recomendaria o nosso cuidado a um amigo? E o que podemos melhorar?`;
}
