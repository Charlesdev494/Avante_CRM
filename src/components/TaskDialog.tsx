import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TASK_PRIORITIES, TASK_STATUSES, TASK_TYPES } from "@/lib/domain";
import { useSaveTask, useTaskTypeConfigs, useTeam, type Task } from "@/lib/data";
import { useMyRoles } from "@/lib/auth";
import { toast } from "sonner";

interface Props {
  patientId: string;
  task?: Task | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TaskDialog({ patientId, task, open, onOpenChange }: Props) {
  const save = useSaveTask();
  const { can } = useMyRoles();
  const { data: team = [] } = useTeam();
  const { data: typeConfigs = [] } = useTaskTypeConfigs();
  const [form, setForm] = useState(() => blank(task));

  function blank(t?: Task | null) {
    return {
      title: t?.title ?? "",
      type: t?.type ?? "exame",
      priority: t?.priority ?? "media",
      status: t?.status ?? "pendente",
      assignee_id: t?.assignee_id ?? "",
      assignee_label: t?.assignee_label ?? "",
      due_date: t?.due_date ?? "",
      waiting_on: t?.waiting_on ?? "",
      next_step: t?.next_step ?? "",
      details: t?.details ?? "",
    };
  }

  function handleOpenChange(next: boolean) {
    if (next) setForm(blank(task));
    onOpenChange(next);
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try {
      await save.mutateAsync({
        ...(task?.id ? { id: task.id } : {}),
        patient_id: patientId,
        title: form.title,
        type: form.type as Task["type"],
        priority: form.priority as Task["priority"],
        status: form.status as Task["status"],
        assignee_id: form.assignee_id || null,
        assignee_label:
          form.assignee_label ||
          team.find((m) => m.id === form.assignee_id)?.full_name ||
          null,
        due_date: form.due_date || null,
        waiting_on: form.waiting_on || null,
        next_step: form.next_step || null,
        details: form.details || null,
      });
      toast.success(task ? "Ação atualizada" : "Ação criada");
      onOpenChange(false);
    } catch (err) {
      toast.error("Não foi possível salvar a ação", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-display text-primary">
            {task ? "Editar ação" : "Nova ação pós-consulta"}
          </DialogTitle>
          <DialogDescription>
            Defina responsável, prazo, prioridade e o próximo passo da equipe.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="title">O que precisa ser feito</Label>
            <Input
              id="title"
              required
              placeholder="Ex.: Solicitar ressonância de coluna lombar"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <Button
            type="button"
            size="sm"
            variant="outline"
            className="w-full"
            onClick={() =>
              setForm({ ...form, status: "aguardando_externo", waiting_on: "Decisão médica" })
            }
          >
            Encaminhar para decisão médica
          </Button>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Tipo</Label>
              <Select
                value={form.type}
                onValueChange={(v) => {
                  const cfg = typeConfigs.find((c) => c.type === v);
                  const due =
                    !form.due_date && cfg
                      ? new Date(Date.now() + cfg.default_days * 86_400_000)
                          .toISOString()
                          .slice(0, 10)
                      : form.due_date;
                  setForm({ ...form, type: v as typeof form.type, due_date: due });
                }}
              >
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_TYPES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Prioridade</Label>
              <Select value={form.priority} onValueChange={(v) => setForm({ ...form, priority: v as typeof form.priority })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_PRIORITIES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="assignee">Responsável</Label>
              {can("tasks.assign") ? (
                <Select
                  value={form.assignee_id || "livre"}
                  onValueChange={(v) =>
                    setForm({
                      ...form,
                      assignee_id: v === "livre" ? "" : v,
                      assignee_label:
                        v === "livre" ? form.assignee_label : team.find((m) => m.id === v)?.full_name ?? "",
                    })
                  }
                >
                  <SelectTrigger><SelectValue placeholder="Escolher responsável" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="livre">Responsável livre (texto)</SelectItem>
                    {team.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.full_name || "Sem nome"}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : null}
              {!form.assignee_id ? (
                <Input
                  id="assignee"
                  placeholder="Recepção, Ana, comercial..."
                  value={form.assignee_label}
                  onChange={(e) => setForm({ ...form, assignee_label: e.target.value })}
                  disabled={!can("tasks.assign") && !!task}
                />
              ) : null}
            </div>
            <div className="space-y-2">
              <Label htmlFor="due">Prazo</Label>
              <Input
                id="due"
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
              />
            </div>
            <div className="space-y-2">
              <Label>Situação</Label>
              <Select value={form.status} onValueChange={(v) => setForm({ ...form, status: v as typeof form.status })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {TASK_STATUSES.map((t) => (
                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="waiting">Dependência externa</Label>
              <Input
                id="waiting"
                placeholder="Convênio, laboratório..."
                value={form.waiting_on}
                onChange={(e) => setForm({ ...form, waiting_on: e.target.value })}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="next">Próximo passo</Label>
            <Input
              id="next"
              placeholder="Ex.: Ligar para o paciente após o retorno do convênio"
              value={form.next_step}
              onChange={(e) => setForm({ ...form, next_step: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="details">Observação operacional</Label>
            <Textarea
              id="details"
              rows={2}
              placeholder="Informação curta de execução (sem conteúdo clínico)"
              value={form.details}
              onChange={(e) => setForm({ ...form, details: e.target.value })}
            />
          </div>

          <DialogFooter>
            <Button type="submit" disabled={save.isPending}>Salvar ação</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
