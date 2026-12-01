import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { EXAM_CATALOG, EXAM_DEFAULT_DAYS, dueInDays } from "@/lib/command";

export interface ExamPick {
  key: string;
  name: string;
  is_custom: boolean;
  assignee_id: string;
  due_date: string;
  awaiting: string;
  guidance: string;
}

export function newExamPick(name: string, isCustom: boolean, assignee: string): ExamPick {
  return {
    key: isCustom ? `exame-${crypto.randomUUID()}` : `exame-${name}`,
    name,
    is_custom: isCustom,
    assignee_id: assignee,
    due_date: dueInDays(EXAM_DEFAULT_DAYS),
    awaiting: "",
    guidance: "",
  };
}

interface Props {
  items: ExamPick[];
  onChange: (items: ExamPick[]) => void;
  defaultAssignee: string;
}

/** Exames solicitados na consulta, sempre com o que se aguarda escrito por extenso. */
export function ExamPicker({ items, onChange, defaultAssignee }: Props) {
  const selectedNames = new Set(items.filter((i) => !i.is_custom).map((i) => i.name));
  const customs = items.filter((i) => i.is_custom);

  function toggle(name: string) {
    if (selectedNames.has(name)) {
      onChange(items.filter((i) => i.is_custom || i.name !== name));
    } else {
      onChange([...items, newExamPick(name, false, defaultAssignee)]);
    }
  }

  function addCustom() {
    onChange([...items, newExamPick("", true, defaultAssignee)]);
  }

  function update(key: string, patch: Partial<ExamPick>) {
    onChange(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function remove(key: string) {
    onChange(items.filter((i) => i.key !== key));
  }

  return (
    <div>
      <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {EXAM_CATALOG.map((name) => (
          <label
            key={name}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-2 py-1.5 text-sm hover:border-border hover:bg-muted/40"
          >
            <Checkbox checked={selectedNames.has(name)} onCheckedChange={() => toggle(name)} />
            <span>{name}</span>
          </label>
        ))}
      </div>

      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={addCustom}>
        <Plus className="size-4" /> Digitar outro exame
      </Button>

      {customs.length > 0 && (
        <div className="mt-3 space-y-2">
          {customs.map((c) => (
            <div key={c.key} className="space-y-1">
              <Label htmlFor={`ename-${c.key}`} className="text-xs">
                Digite o exame solicitado
              </Label>
              <div className="flex gap-2">
                <Input
                  id={`ename-${c.key}`}
                  value={c.name}
                  placeholder="Ex.: Ultrassom de ombro direito"
                  onChange={(e) => update(c.key, { name: e.target.value })}
                />
                <Button variant="ghost" size="icon" type="button" onClick={() => remove(c.key)}>
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      {items.length > 0 && (
        <div className="mt-5 grid gap-4">
          {items.map((item) => (
            <article key={item.key} className="rounded-lg border border-border bg-background p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-display font-bold text-primary">
                  {item.name.trim() || "Exame a digitar"}
                </h3>
                <Button variant="ghost" size="sm" type="button" onClick={() => remove(item.key)}>
                  Remover
                </Button>
              </div>

              <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div className="space-y-2">

                  <Label htmlFor={`edue-${item.key}`}>Prazo</Label>
                  <Input
                    id={`edue-${item.key}`}
                    type="date"
                    value={item.due_date}
                    onChange={(e) => update(item.key, { due_date: e.target.value })}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor={`eawa-${item.key}`}>O que estamos aguardando</Label>
                  <Input
                    id={`eawa-${item.key}`}
                    value={item.awaiting}
                    placeholder="Ex.: laudo com imagens da coluna lombar"
                    onChange={(e) => update(item.key, { awaiting: e.target.value })}
                  />
                </div>
                <div className="space-y-2 sm:col-span-2 lg:col-span-3">
                  <Label htmlFor={`egui-${item.key}`}>Orientação para a equipe</Label>
                  <Textarea
                    id={`egui-${item.key}`}
                    rows={2}
                    maxLength={400}
                    value={item.guidance}
                    placeholder="Convênio, local preferencial, preparo do paciente..."
                    onChange={(e) => update(item.key, { guidance: e.target.value })}
                  />
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
