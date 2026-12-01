import { useState } from "react";
import { Activity, Plus, Trash2 } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DAY_ZERO_MAX_REGIONAL,
  FUNCTION_CATALOG,
  FUNCTION_DEFAULT_DAYS,
  FUNCTION_FREQUENCIES,
  FUNCTION_PLAN_ITEMS,
  FUNCTION_PLAN_LABEL,
  PROMIS_FUNCTION_NAME,
  PSFS_MAX_ACTIVITIES,
  PSFS_NAME,
  defaultFrequency,
  isPgic,
  isPsfs,
  isRegionalFunction,
} from "@/lib/function-panel";
import { dueInDays } from "@/lib/command";
import { instrumentPurpose } from "@/lib/instrument-purpose";
import type { QuestionnairePick } from "@/components/QuestionnairePicker";

export function newFunctionPick(
  name: string,
  isCustom: boolean,
  assignee: string,
): QuestionnairePick {
  return {
    key: isCustom ? `custom-${crypto.randomUUID()}` : name,
    name,
    is_custom: isCustom,
    assignee_id: assignee,
    due_date: dueInDays(FUNCTION_DEFAULT_DAYS),
    external_system: "",
    guidance: "",
    expected_result: "",
    result_link: "",
    status: "solicitado",
    needs_doctor_review: false,
    frequency: defaultFrequency(name),
  };
}

interface Props {
  items: QuestionnairePick[];
  onChange: (items: QuestionnairePick[]) => void;
  defaultAssignee: string;
  /** Instrumentos já aplicados antes neste paciente: definem o que é reavaliação. */
  appliedNames: string[];
}

export function FunctionPicker({ items, onChange, defaultAssignee, appliedNames }: Props) {
  const selectedNames = new Set(items.filter((i) => !i.is_custom).map((i) => i.name));
  const customs = items.filter((i) => i.is_custom);
  const applied = new Set(appliedNames);
  const isReassessment = appliedNames.length > 0;

  const dayZero = !isReassessment;
  const regionalSelected = items.filter((i) => !i.is_custom && isRegionalFunction(i.name));
  const [pendingRegional, setPendingRegional] = useState<string | null>(null);

  function add(list: QuestionnairePick[], name: string) {
    if (list.some((i) => !i.is_custom && i.name === name)) return list;
    return [...list, newFunctionPick(name, false, defaultAssignee)];
  }

  /** Dia 0: o PSFS acompanha sempre qualquer instrumento de função. */
  function withPsfs(list: QuestionnairePick[]) {
    if (!dayZero || list.length === 0) return list;
    return add(list, PSFS_NAME);
  }

  function selectRegional(name: string) {
    // No Dia 0 o regional substitui o PROMIS (alternativa, não complemento).
    const base = dayZero
      ? items.filter((i) => i.is_custom || i.name !== PROMIS_FUNCTION_NAME)
      : items;
    onChange(withPsfs(add(base, name)));
  }

  function toggle(name: string) {
    if (selectedNames.has(name)) {
      if (dayZero && isPsfs(name) && items.some((i) => !i.is_custom && !isPsfs(i.name))) {
        toast.info("Na primeira avaliação o PSFS acompanha sempre os demais instrumentos.");
        return;
      }
      onChange(items.filter((i) => i.is_custom || i.name !== name));
      return;
    }

    if (dayZero && isRegionalFunction(name)) {
      if (regionalSelected.length >= DAY_ZERO_MAX_REGIONAL) {
        toast.error(
          `Na primeira avaliação são permitidos no máximo ${DAY_ZERO_MAX_REGIONAL} instrumentos de região.`,
        );
        return;
      }
      if (regionalSelected.length === 1) {
        setPendingRegional(name);
        return;
      }
      selectRegional(name);
      return;
    }

    if (dayZero && name === PROMIS_FUNCTION_NAME && regionalSelected.length > 0) {
      toast.error(
        "No Dia 0 o PROMIS é alternativa ao instrumento de região. Desmarque o instrumento regional para usá-lo.",
      );
      return;
    }

    onChange(withPsfs(add(items, name)));
  }

  const planActive = FUNCTION_PLAN_ITEMS.every((n) => selectedNames.has(n));

  function togglePlan() {
    if (planActive) {
      onChange(items.filter((i) => i.is_custom || !FUNCTION_PLAN_ITEMS.includes(i.name as never)));
    } else {
      if (dayZero && regionalSelected.length > 0) {
        toast.error(
          "No Dia 0 o PROMIS é alternativa ao instrumento de região. Desmarque o instrumento regional para usar o plano.",
        );
        return;
      }
      let next = items;
      for (const n of FUNCTION_PLAN_ITEMS) next = add(next, n);
      onChange(next);
    }
  }

  function addCustom() {
    onChange([...items, newFunctionPick("", true, defaultAssignee)]);
  }

  function update(key: string, patch: Partial<QuestionnairePick>) {
    onChange(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function remove(key: string) {
    onChange(items.filter((i) => i.key !== key));
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-sm font-bold uppercase tracking-wide text-primary">
        Função / vida diária
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Instrumentos de capacidade funcional, com frequência de reaplicação por item. O PSFS registra
        até {PSFS_MAX_ACTIVITIES} atividades escolhidas pelo paciente; o PGIC só é aplicado nas
        reavaliações.
      </p>

      <button
        type="button"
        onClick={togglePlan}
        className={`mt-3 flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${
          planActive ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"
        }`}
      >
        <Activity className="mt-0.5 size-4 text-primary" />
        <span>
          <span className="block text-sm font-semibold text-primary">{FUNCTION_PLAN_LABEL}</span>
          <span className="block text-xs text-muted-foreground">
            {FUNCTION_PLAN_ITEMS.join(" · ")}
          </span>
        </span>
      </button>

      <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {FUNCTION_CATALOG.filter((name) => !(dayZero && isPgic(name))).map((name) => {
          const selected = selectedNames.has(name);
          const regionalFull =
            dayZero &&
            !selected &&
            isRegionalFunction(name) &&
            regionalSelected.length >= DAY_ZERO_MAX_REGIONAL;
          const promisBlocked =
            dayZero && !selected && name === PROMIS_FUNCTION_NAME && regionalSelected.length > 0;
          const psfsLocked =
            dayZero &&
            selected &&
            isPsfs(name) &&
            items.some((i) => !i.is_custom && !isPsfs(i.name));
          const blocked = regionalFull || promisBlocked || psfsLocked;
          return (
            <label
              key={name}
              className={`flex items-center gap-3 rounded-lg border border-transparent px-2 py-1.5 text-sm ${
                blocked
                  ? "cursor-not-allowed opacity-50"
                  : "cursor-pointer hover:border-border hover:bg-muted/40"
              }`}
              title={
                regionalFull
                  ? `Na primeira avaliação são permitidos no máximo ${DAY_ZERO_MAX_REGIONAL} instrumentos de região.`
                  : promisBlocked
                    ? "No Dia 0 o PROMIS é alternativa ao instrumento de região."
                    : psfsLocked
                      ? "Na primeira avaliação o PSFS acompanha sempre os demais instrumentos."
                      : applied.has(name)
                        ? "Já aplicado antes: esta será uma reavaliação."
                        : undefined
              }
            >
              <Checkbox
                checked={selected}
                disabled={blocked}
                onCheckedChange={() => !blocked && toggle(name)}
              />
              <span>
                {name}
                {applied.has(name) && (
                  <span className="ml-1 text-xs text-muted-foreground">· reavaliação</span>
                )}
                {instrumentPurpose(name) && (
                  <span className="block text-xs text-muted-foreground">
                    {instrumentPurpose(name)}
                  </span>
                )}
              </span>
            </label>
          );
        })}
        <label className="flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-2 py-1.5 text-sm hover:border-border hover:bg-muted/40">
          <Checkbox
            checked={customs.length > 0}
            onCheckedChange={(v) => {
              if (v) addCustom();
              else onChange(items.filter((i) => !i.is_custom));
            }}
          />
          <span>Outro</span>
        </label>
      </div>

      {dayZero && (
        <p className="mt-2 text-xs text-muted-foreground">
          Primeira avaliação deste paciente: aplique um instrumento da região da dor mais o PSFS. O
          PROMIS entra apenas quando não há região definida, e o PGIC só aparece a partir da
          primeira reavaliação.
        </p>
      )}

      <AlertDialog open={pendingRegional !== null} onOpenChange={() => setPendingRegional(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Dor em mais de uma região?</AlertDialogTitle>
            <AlertDialogDescription>
              Na primeira avaliação o padrão é um único instrumento de região. Confirme apenas se o
              paciente tem dor em duas regiões diferentes — acima disso não é permitido.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (pendingRegional) selectRegional(pendingRegional);
                setPendingRegional(null);
              }}
            >
              Sim, duas regiões
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {customs.length > 0 && (
        <div className="mt-3 space-y-2">
          {customs.map((c) => (
            <div key={c.key} className="space-y-1">
              <Label htmlFor={`fnname-${c.key}`} className="text-xs">
                Digite o nome do instrumento
              </Label>
              <div className="flex gap-2">
                <Input
                  id={`fnname-${c.key}`}
                  value={c.name}
                  placeholder="Digite o nome do instrumento"
                  onChange={(e) => update(c.key, { name: e.target.value })}
                />
                <Button variant="ghost" size="icon" onClick={() => remove(c.key)} type="button">
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

      <Button type="button" variant="outline" size="sm" className="mt-3" onClick={addCustom}>
        <Plus className="size-4" /> Adicionar outro instrumento de função
      </Button>

      {items.length > 0 && (
        <div className="mt-4 space-y-3 rounded-lg border border-border bg-background p-3">
          <div className="space-y-2">
            {items.map((item) => (
              <div
                key={item.key}
                className="grid items-center gap-2 sm:grid-cols-[1fr_14rem_auto]"
              >
                <span className="text-sm font-medium text-primary">
                  {item.name.trim() || "Item personalizado"}
                </span>
                <Select
                  value={item.frequency ?? defaultFrequency(item.name)}
                  onValueChange={(v) => update(item.key, { frequency: v })}
                >
                  <SelectTrigger aria-label={`Frequência de ${item.name || "item"}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {FUNCTION_FREQUENCIES.map((f) => (
                      <SelectItem key={f.value} value={f.value}>
                        {f.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={() => remove(item.key)}
                  aria-label="Remover"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs" htmlFor="fn-bulk-due">
                Prazo (todos)
              </Label>
              <Input
                id="fn-bulk-due"
                type="date"
                value={items[0]?.due_date || ""}
                onChange={(e) => onChange(items.map((i) => ({ ...i, due_date: e.target.value })))}
              />
            </div>
            <div className="flex items-center justify-between gap-2 rounded-lg border border-border px-3 py-2">
              <span className="text-xs font-medium">Voltar para revisão médica</span>
              <Switch
                checked={items.every((i) => i.needs_doctor_review)}
                onCheckedChange={(v) =>
                  onChange(items.map((i) => ({ ...i, needs_doctor_review: v })))
                }
              />
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
