import { Moon, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  SLEEP_CATALOG,
  SLEEP_DEFAULT_DAYS,
  SLEEP_DIARY_DAYS,
  SLEEP_PLAN_LABEL,
  SLEEP_PLAN_TESTS,
  SLEEP_TRIAGE_LABEL,
  SLEEP_TRIAGE_TESTS,
  SLEEP_DIARY_WINDOW_DAYS,
  SLEEP_ISI,
  SLEEP_PSQI,
  isSleepDiary,
} from "@/lib/sleep";
import { dueInDays } from "@/lib/command";
import { instrumentPurpose } from "@/lib/instrument-purpose";
import type { QuestionnairePick } from "@/components/QuestionnairePicker";

export function newSleepPick(
  name: string,
  isCustom: boolean,
  assignee: string,
): QuestionnairePick {
  return {
    key: isCustom ? `custom-${crypto.randomUUID()}` : name,
    name,
    is_custom: isCustom,
    assignee_id: assignee,
    due_date: dueInDays(isSleepDiary(name) ? SLEEP_DIARY_WINDOW_DAYS : SLEEP_DEFAULT_DAYS),
    external_system: "",
    guidance: "",
    expected_result: "",
    result_link: "",
    status: "solicitado",
    needs_doctor_review: false,
  };
}

interface Props {
  items: QuestionnairePick[];
  onChange: (items: QuestionnairePick[]) => void;
  defaultAssignee: string;
  /** Data (dd/mm) do ISI respondido nos últimos 14 dias: não reenviar. */
  recentIsi?: string | null;
}

export function SleepPicker({ items, onChange, defaultAssignee, recentIsi }: Props) {
  const selectedNames = new Set(items.filter((i) => !i.is_custom).map((i) => i.name));
  const customs = items.filter((i) => i.is_custom);

  function toggle(name: string) {
    if (selectedNames.has(name)) {
      onChange(items.filter((i) => i.is_custom || i.name !== name));
    } else {
      onChange([...items, newSleepPick(name, false, defaultAssignee)]);
    }
  }

  function togglePreset(list: readonly string[], active: boolean) {
    if (active) {
      onChange(items.filter((i) => i.is_custom || !list.includes(i.name)));
    } else {
      const missing = list.filter((n) => !selectedNames.has(n) && !(recentIsi && n === SLEEP_ISI));
      const isPlan = list === SLEEP_PLAN_TESTS;
      const novos = missing.map((n) => newSleepPick(n, false, defaultAssignee));
      const todos = [...items, ...novos];
      // Plano completo: prazo único de 10 dias para caber as 7 noites do diário.
      onChange(
        isPlan
          ? todos.map((i) =>
              list.includes(i.name) ? { ...i, due_date: dueInDays(SLEEP_DIARY_WINDOW_DAYS) } : i,
            )
          : todos,
      );
    }
  }

  const covered = (n: string) => selectedNames.has(n) || (!!recentIsi && n === SLEEP_ISI);
  const planActive = SLEEP_PLAN_TESTS.every(covered);
  const triageActive = SLEEP_TRIAGE_TESTS.every(covered);

  function addCustom() {
    onChange([...items, newSleepPick("", true, defaultAssignee)]);
  }

  function update(key: string, patch: Partial<QuestionnairePick>) {
    onChange(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function remove(key: string) {
    onChange(items.filter((i) => i.key !== key));
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-sm font-bold uppercase tracking-wide text-primary">Sono</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Instrumentos de sono e diário de {SLEEP_DIARY_DAYS} dias. O diário é preenchido noite a
        noite pela equipe junto com o paciente.
      </p>

      {recentIsi && (
        <p className="mt-2 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
          ISI respondido em {recentIsi} — o resultado será reutilizado, sem reenviar.
        </p>
      )}
      {selectedNames.has(SLEEP_PSQI) && (
        <p className="mt-2 rounded-md bg-muted px-2 py-1 text-xs text-muted-foreground">
          PSQI é desfecho, fora dos pacotes: a reaplicação em 12 semanas será agendada ao salvar.
        </p>
      )}
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => togglePreset(SLEEP_TRIAGE_TESTS, triageActive)}
          className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${
            triageActive ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"
          }`}
        >
          <Moon className="mt-0.5 size-4 text-primary" />
          <span>
            <span className="block text-sm font-semibold text-primary">{SLEEP_TRIAGE_LABEL}</span>
            <span className="block text-xs text-muted-foreground">
              {SLEEP_TRIAGE_TESTS.join(" · ")} — padrão da primeira avaliação.
            </span>
          </span>
        </button>
        <button
          type="button"
          onClick={() => togglePreset(SLEEP_PLAN_TESTS, planActive)}
          className={`flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${
            planActive ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"
          }`}
        >
          <Moon className="mt-0.5 size-4 text-primary" />
          <span>
            <span className="block text-sm font-semibold text-primary">{SLEEP_PLAN_LABEL}</span>
            <span className="block text-xs text-muted-foreground">
              {SLEEP_PLAN_TESTS.join(" · ")}
            </span>
          </span>
        </button>
      </div>

      <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {SLEEP_CATALOG.map((name) => {
          const purpose = instrumentPurpose(name);
          return (
            <label
              key={name}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-transparent px-2 py-1.5 text-sm hover:border-border hover:bg-muted/40"
            >
              <Checkbox
                className="mt-0.5"
                checked={selectedNames.has(name)}
                onCheckedChange={() => toggle(name)}
              />
              <span>
                {name}
                {purpose && (
                  <span className="block text-xs text-muted-foreground">{purpose}</span>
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

      {customs.length > 0 && (
        <div className="mt-3 space-y-2">
          {customs.map((c) => (
            <div key={c.key} className="space-y-1">
              <Label htmlFor={`slname-${c.key}`} className="text-xs">
                Digite o nome do instrumento
              </Label>
              <div className="flex gap-2">
                <Input
                  id={`slname-${c.key}`}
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
        <Plus className="size-4" /> Adicionar outro item de sono
      </Button>

      {items.length > 0 && (
        <div className="mt-4 space-y-3 rounded-lg border border-border bg-background p-3">
          <div className="flex flex-wrap gap-1.5">
            {items.map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
              >
                {item.name.trim() || "Item personalizado"}
                <button type="button" onClick={() => remove(item.key)} aria-label="Remover">
                  <Trash2 className="size-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label className="text-xs" htmlFor="sl-bulk-due">
                Prazo (todos)
              </Label>
              <Input
                id="sl-bulk-due"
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
          <p className="text-xs text-muted-foreground">
            O diário de sono abre um quadro de {SLEEP_DIARY_DAYS} noites na ficha do paciente, com
            média de horas dormidas e despertares calculada automaticamente.
          </p>
        </div>
      )}
    </section>
  );
}
