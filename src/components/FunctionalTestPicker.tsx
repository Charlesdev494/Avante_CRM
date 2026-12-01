import { ClipboardCheck, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  FUNCTIONAL_TEST_CATALOG,
  FUNCTIONAL_TEST_DEFAULT_DAYS,
  FUNCTIONAL_PLAN_LABEL,
  FUNCTIONAL_PLAN_TESTS,
  FUNCTIONAL_TEST_STATUSES,
  type FunctionalTestStatus,
} from "@/lib/functional-tests";
import { dueInDays } from "@/lib/command";

export interface FunctionalTestPick {
  key: string;
  name: string;
  is_custom: boolean;
  assignee_id: string;
  location: string;
  due_date: string;
  guidance: string;
  result_text: string;
  status: FunctionalTestStatus;
  needs_doctor_review: boolean;
}

export function newTestPick(
  name: string,
  isCustom: boolean,
  assignee: string,
): FunctionalTestPick {
  return {
    key: isCustom ? `custom-${crypto.randomUUID()}` : name,
    name,
    is_custom: isCustom,
    assignee_id: assignee,
    location: "",
    due_date: dueInDays(FUNCTIONAL_TEST_DEFAULT_DAYS),
    guidance: "",
    result_text: "",
    status: "solicitado",
    needs_doctor_review: false,
  };
}

interface Props {
  items: FunctionalTestPick[];
  onChange: (items: FunctionalTestPick[]) => void;
  defaultAssignee: string;
}

export function FunctionalTestPicker({ items, onChange, defaultAssignee }: Props) {
  const selectedNames = new Set(items.filter((i) => !i.is_custom).map((i) => i.name));
  const customs = items.filter((i) => i.is_custom);

  function toggle(name: string) {
    if (selectedNames.has(name)) {
      onChange(items.filter((i) => i.is_custom || i.name !== name));
    } else {
      onChange([...items, newTestPick(name, false, defaultAssignee)]);
    }
  }

  const planActive = FUNCTIONAL_PLAN_TESTS.every((n) => selectedNames.has(n));

  function togglePlan() {
    if (planActive) {
      onChange(items.filter((i) => i.is_custom || !FUNCTIONAL_PLAN_TESTS.includes(i.name as never)));
    } else {
      const missing = FUNCTIONAL_PLAN_TESTS.filter((n) => !selectedNames.has(n));
      onChange([...items, ...missing.map((n) => newTestPick(n, false, defaultAssignee))]);
    }
  }

  function addCustom() {
    onChange([...items, newTestPick("", true, defaultAssignee)]);
  }

  function update(key: string, patch: Partial<FunctionalTestPick>) {
    onChange(items.map((i) => (i.key === key ? { ...i, ...patch } : i)));
  }

  function remove(key: string) {
    onChange(items.filter((i) => i.key !== key));
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-sm font-bold uppercase tracking-wide text-primary">
        Testes funcionais e avaliação muscular
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        A aplicação apenas controla a solicitação e o registro do resultado, sem interpretação
        clínica.
      </p>

      <button
        type="button"
        onClick={togglePlan}
        className={`mt-3 flex w-full items-start gap-3 rounded-lg border p-3 text-left transition ${
          planActive ? "border-primary bg-primary/10" : "border-border hover:bg-muted/40"
        }`}
      >
        <ClipboardCheck className="mt-0.5 size-4 text-primary" />
        <span>
          <span className="block text-sm font-semibold text-primary">{FUNCTIONAL_PLAN_LABEL}</span>
          <span className="block text-xs text-muted-foreground">
            {FUNCTIONAL_PLAN_TESTS.join(" · ")}
          </span>
        </span>
      </button>

      <div className="mt-3 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">
        {FUNCTIONAL_TEST_CATALOG.map((name) => (
          <label
            key={name}
            className="flex cursor-pointer items-center gap-3 rounded-lg border border-transparent px-2 py-1.5 text-sm hover:border-border hover:bg-muted/40"
          >
            <Checkbox checked={selectedNames.has(name)} onCheckedChange={() => toggle(name)} />
            <span>{name}</span>
          </label>
        ))}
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
              <Label htmlFor={`ftname-${c.key}`} className="text-xs">
                Digite o nome do teste
              </Label>
              <div className="flex gap-2">
                <Input
                  id={`ftname-${c.key}`}
                  value={c.name}
                  placeholder="Digite o nome do teste"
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
        <Plus className="size-4" /> Adicionar outro teste
      </Button>

      {items.length > 0 && (
        <div className="mt-4 space-y-3 rounded-lg border border-border bg-background p-3">
          <div className="flex flex-wrap gap-1.5">
            {items.map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
              >
                {item.name.trim() || "Teste personalizado"}
                <button type="button" onClick={() => remove(item.key)} aria-label="Remover">
                  <Trash2 className="size-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">

              <Label className="text-xs" htmlFor="ft-bulk-due">
                Prazo (todos)
              </Label>
              <Input
                id="ft-bulk-due"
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
            Local, instrução e resultado ficam com a equipe de enfermagem. O resultado retorna aqui
            quando estiver registrado.
          </p>
        </div>
      )}

    </section>
  );
}
