import type { ContactCheckin, Patient, PackageSale, Task } from "@/lib/data";
import { taskSignal } from "@/lib/domain";
import { CADENCE, daysSince } from "@/lib/followup-cadence";

/** Nível de atenção do paciente: vermelho, amarelo, cinza ou verde. */
export type ActionLevel = "late" | "soon" | "wait" | "ok";

export interface PatientAction {
  level: ActionLevel;
  /** Frase curta do que a equipe deve fazer agora. */
  action: string;
  /** Contexto adicional (prazo, dia da régua de contato). */
  detail?: string;
  openTasks: number;
}

const RANK: Record<ActionLevel, number> = { late: 4, soon: 3, wait: 2, ok: 1 };

function daysUntil(date: string) {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${date}T00:00:00`);
  return Math.round((target.getTime() - today.getTime()) / 86_400_000);
}

/**
 * Calcula a chamada para ação de um paciente reunindo tarefas abertas,
 * o próximo passo combinado e a régua de contato de 1, 3, 5 e 7 dias.
 */
export function patientAction(
  patient: Patient,
  tasks: Task[],
  checkins: ContactCheckin[],
  sales: PackageSale[],
): PatientAction {
  const candidates: PatientAction[] = [];
  const open = tasks.filter((t) => t.status !== "concluida" && t.status !== "cancelada");

  for (const t of open) {
    const sig = taskSignal(t);
    if (sig === "done") continue;
    const level: ActionLevel = sig === "ok" ? "ok" : sig;
    const prefix =
      level === "late"
        ? "Resolver agora"
        : level === "soon"
          ? "Vence até amanhã"
          : level === "wait"
            ? "Aguardando resposta externa"
            : "Em andamento";
    candidates.push({
      level,
      action: `${prefix}: ${t.title}`,
      ...(t.due_date ? { detail: `Prazo ${t.due_date.split("-").reverse().join("/")}` } : {}),
      openTasks: open.length,
    });
  }

  // Próximo passo combinado com o paciente
  if (patient.stage !== "encerrado") {
    if (!patient.next_step || !patient.next_step_due) {
      candidates.push({
        level: "late",
        action: "Definir o próximo passo e o responsável",
        openTasks: open.length,
      });
    } else {
      const diff = daysUntil(patient.next_step_due);
      const level: ActionLevel = diff < 0 ? "late" : diff <= 1 ? "soon" : "ok";
      if (level !== "ok") {
        candidates.push({
          level,
          action: `${diff < 0 ? "Próximo passo atrasado" : "Próximo passo vence logo"}: ${patient.next_step}`,
          detail: patient.next_step_due.split("-").reverse().join("/"),
          openTasks: open.length,
        });
      }
    }
  }

  // Régua de contato pós-consulta (dias 1, 3, 5 e 7)
  const fechado = sales.some((s) => s.status === "aceito");
  if (!fechado && patient.stage !== "encerrado") {
    const elapsed = daysSince(patient.consult_date);
    const done = new Set(checkins.map((c) => c.day_offset));
    for (const step of CADENCE) {
      if (elapsed < step.day || done.has(step.day)) continue;
      candidates.push({
        level: elapsed > step.day ? "late" : "soon",
        action: `Entrar em contato — ${step.label}`,
        detail: step.talkAboutPrice
          ? "Apoiar a decisão e falar de condições"
          : "Sem falar de valores: tirar dúvidas da consulta",
        openTasks: open.length,
      });
      break;
    }
  }

  if (candidates.length === 0) {
    return { level: "ok", action: "Sem pendências", openTasks: open.length };
  }

  return candidates.sort((a, b) => RANK[b.level] - RANK[a.level])[0]!;
}

export const ACTION_META: Record<
  ActionLevel,
  { label: string; chip: string; dot: string; bar: string }
> = {
  late: {
    label: "Ação imediata",
    chip: "bg-status-late-soft text-status-late",
    dot: "bg-status-late",
    bar: "bg-status-late",
  },
  soon: {
    label: "Atenção hoje",
    chip: "bg-status-soon-soft text-status-soon",
    dot: "bg-status-soon",
    bar: "bg-status-soon",
  },
  wait: {
    label: "Aguardando externo",
    chip: "bg-status-wait-soft text-status-wait",
    dot: "bg-status-wait",
    bar: "bg-status-wait",
  },
  ok: {
    label: "Sem pendências",
    chip: "bg-status-ok-soft text-status-ok",
    dot: "bg-status-ok",
    bar: "bg-status-ok",
  },
};
