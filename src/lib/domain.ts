export type TaskType =
  | "questionario"
  | "teste_funcional"
  | "tratamento"
  | "acompanhamento"
  | "exame"
  | "encaminhamento"
  | "documento"
  | "proposta"
  | "agendamento"
  | "contato"
  | "outro";

export type TaskPriority = "baixa" | "media" | "alta" | "imediata";
export type TaskStatus =
  | "pendente"
  | "em_andamento"
  | "aguardando_externo"
  | "concluida"
  | "cancelada";
export type PatientStage =
  | "pos_consulta"
  | "em_investigacao"
  | "proposta_enviada"
  | "tratamento_iniciado"
  | "em_acompanhamento"
  | "encerrado";

export const TASK_TYPES: { value: TaskType; label: string }[] = [
  { value: "questionario", label: "Questionário" },
  { value: "teste_funcional", label: "Teste funcional" },
  { value: "exame", label: "Exame" },
  { value: "encaminhamento", label: "Encaminhamento" },
  { value: "documento", label: "Documento" },
  { value: "proposta", label: "Proposta / Orçamento" },
  { value: "agendamento", label: "Agendamento" },
  { value: "contato", label: "Contato com paciente" },
  { value: "tratamento", label: "Tratamento" },
  { value: "acompanhamento", label: "Acompanhamento" },
  { value: "outro", label: "Outro" },
];

export const TASK_PRIORITIES: { value: TaskPriority; label: string }[] = [
  { value: "baixa", label: "Baixa" },
  { value: "media", label: "Média" },
  { value: "alta", label: "Alta" },
  { value: "imediata", label: "Imediata" },
];

export const TASK_STATUSES: { value: TaskStatus; label: string }[] = [
  { value: "pendente", label: "Pendente" },
  { value: "em_andamento", label: "Em andamento" },
  { value: "aguardando_externo", label: "Aguardando externo" },
  { value: "concluida", label: "Concluída" },
  { value: "cancelada", label: "Cancelada" },
];

export const PATIENT_STAGES: { value: PatientStage; label: string }[] = [
  { value: "pos_consulta", label: "Pós-consulta" },
  { value: "em_investigacao", label: "Em investigação" },
  { value: "proposta_enviada", label: "Proposta enviada" },
  { value: "tratamento_iniciado", label: "Tratamento iniciado" },
  { value: "em_acompanhamento", label: "Em acompanhamento" },
  { value: "encerrado", label: "Encerrado" },
];

export type PatientSource =
  | "google"
  | "instagram"
  | "site"
  | "indicacao_paciente"
  | "indicacao_medica"
  | "convenio"
  | "retorno"
  | "outro";

export type PaymentType = "convenio" | "particular";

export const PATIENT_SOURCES: { value: PatientSource; label: string }[] = [
  { value: "google", label: "Google" },
  { value: "instagram", label: "Instagram" },
  { value: "site", label: "Site" },
  { value: "indicacao_paciente", label: "Indicação de paciente" },
  { value: "indicacao_medica", label: "Indicação médica" },
  { value: "convenio", label: "Convênio" },
  { value: "retorno", label: "Retorno" },
  { value: "outro", label: "Outro" },
];

export const PAYMENT_TYPES: { value: PaymentType; label: string }[] = [
  { value: "convenio", label: "Convênio" },
  { value: "particular", label: "Particular" },
];

export const OPERATIONAL_SUMMARY_MAX = 600;

export function labelOf<T extends string>(
  list: { value: T; label: string }[],
  value: T | null | undefined,
) {
  return list.find((i) => i.value === value)?.label ?? "—";
}

export type SignalKey = "ok" | "soon" | "late" | "wait" | "done";

export interface TaskLike {
  status: TaskStatus;
  priority: TaskPriority;
  due_date: string | null;
  waiting_on: string | null;
}

function daysUntil(date: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const parts = date.split("-").map(Number);
  const target = new Date(parts[0] ?? 1970, (parts[1] ?? 1) - 1, parts[2] ?? 1);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/** Verde = no prazo · Amarelo = vence até amanhã · Vermelho = vencida/imediata · Cinza = dependência externa */
export function taskSignal(task: TaskLike): SignalKey {
  if (task.status === "concluida" || task.status === "cancelada") return "done";
  if (task.status === "aguardando_externo" || (task.waiting_on && task.waiting_on.trim()))
    return "wait";
  if (task.priority === "imediata") return "late";
  if (!task.due_date) return "ok";
  const diff = daysUntil(task.due_date);
  if (diff < 0) return "late";
  if (diff <= 1) return "soon";
  return "ok";
}

export const SIGNAL_META: Record<
  SignalKey,
  { label: string; dot: string; chip: string; bar: string }
> = {
  ok: {
    label: "No prazo",
    dot: "bg-status-ok",
    chip: "bg-status-ok-soft text-status-ok",
    bar: "bg-status-ok",
  },
  soon: {
    label: "Vence até amanhã",
    dot: "bg-status-soon",
    chip: "bg-status-soon-soft text-status-soon",
    bar: "bg-status-soon",
  },
  late: {
    label: "Vencida / ação imediata",
    dot: "bg-status-late",
    chip: "bg-status-late-soft text-status-late",
    bar: "bg-status-late",
  },
  wait: {
    label: "Aguardando externo",
    dot: "bg-status-wait",
    chip: "bg-status-wait-soft text-status-wait",
    bar: "bg-status-wait",
  },
  done: {
    label: "Concluída",
    dot: "bg-muted-foreground",
    chip: "bg-muted text-muted-foreground",
    bar: "bg-muted-foreground",
  },
};

export function formatDate(value: string | null | undefined) {
  if (!value) return "Sem prazo";
  const [y, m, d] = value.split("-");
  return `${d}/${m}/${y}`;
}
