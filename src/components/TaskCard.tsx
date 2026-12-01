import { Link } from "@tanstack/react-router";
import { CalendarClock, CheckCircle2, Pencil, User2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  SIGNAL_META,
  TASK_TYPES,
  TASK_STATUSES,
  formatDate,
  labelOf,
  taskSignal,
} from "@/lib/domain";
import type { Task } from "@/lib/data";

interface Props {
  task: Task;
  patientName?: string | undefined;
  onEdit?: ((task: Task) => void) | undefined;
  onComplete?: ((task: Task) => void) | undefined;
}

export function TaskCard({ task, patientName, onEdit, onComplete }: Props) {
  const signal = taskSignal(task);
  const meta = SIGNAL_META[signal];
  const done = task.status === "concluida" || task.status === "cancelada";

  return (
    <article className="flex gap-3 rounded-lg border border-border bg-card p-3 shadow-sm">
      <span className={`w-1 shrink-0 rounded-full ${meta.bar}`} aria-hidden />
      <div className="min-w-0 flex-1">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2">
          <div className="min-w-0">
            <h3 className={`truncate font-semibold text-primary ${done ? "line-through opacity-60" : ""}`}>
              {task.title}
            </h3>
            {patientName ? (
              <Link
                to="/paciente/$id"
                params={{ id: task.patient_id }}
                className="text-xs text-muted-foreground underline-offset-2 hover:underline"
              >
                {patientName}
              </Link>
            ) : null}
          </div>
          <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.chip}`}>
            {meta.label}
          </span>
        </div>

        <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="rounded bg-secondary px-2 py-0.5 font-medium text-secondary-foreground">
            {labelOf(TASK_TYPES, task.type)}
          </span>
          <span className="inline-flex items-center gap-1">
            <CalendarClock className="size-3.5" /> {formatDate(task.due_date)}
          </span>
          <span className="inline-flex items-center gap-1">
            <User2 className="size-3.5" /> {task.assignee_label || "Sem responsável"}
          </span>
          <span>{labelOf(TASK_STATUSES, task.status)}</span>
          {task.needs_doctor_review ? (
            <span className="rounded-full bg-primary/10 px-2 py-0.5 font-semibold text-primary">
              Retorna ao médico
            </span>
          ) : null}
        </div>

        {task.next_step ? (
          <p className="mt-2 text-xs text-foreground">
            <span className="font-semibold text-primary">Próximo passo: </span>
            {task.next_step}
          </p>
        ) : null}
        {task.expected_result ? (
          <p className="mt-1 text-xs text-muted-foreground">
            <span className="font-semibold">Resultado esperado: </span>
            {task.expected_result}
          </p>
        ) : null}
        {task.observation ? (
          <p className="mt-1 text-xs text-muted-foreground">Obs.: {task.observation}</p>
        ) : null}
        {task.waiting_on ? (
          <p className="mt-1 text-xs text-muted-foreground">Aguardando: {task.waiting_on}</p>
        ) : null}

        {(onEdit || onComplete) && (
          <div className="mt-3 flex flex-wrap gap-2">
            {onComplete && !done ? (
              <Button size="sm" variant="outline" onClick={() => onComplete(task)}>
                <CheckCircle2 className="size-4" /> Concluir
              </Button>
            ) : null}
            {onEdit ? (
              <Button size="sm" variant="ghost" onClick={() => onEdit(task)}>
                <Pencil className="size-4" /> Editar
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </article>
  );
}
