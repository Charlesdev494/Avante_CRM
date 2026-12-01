import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown, Plus, Sparkles, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import {
  QUESTIONNAIRE_CATALOG,
  QUESTIONNAIRE_DEFAULT_DAYS,
  QUESTIONNAIRE_STATUSES,
  type QuestionnaireStatus,
} from "@/lib/questionnaires";
import { dueInDays } from "@/lib/command";
import { instrumentPurpose } from "@/lib/instrument-purpose";

export interface QuestionnairePick {
  key: string;
  name: string;
  is_custom: boolean;
  assignee_id: string;
  due_date: string;
  external_system: string;
  guidance: string;
  expected_result: string;
  result_link: string;
  status: QuestionnaireStatus;
  needs_doctor_review: boolean;
  /** Usado apenas no painel de função / vida diária. */
  frequency?: string;
}

export function newPick(name: string, isCustom: boolean, assignee: string): QuestionnairePick {
  return {
    key: isCustom ? `custom-${crypto.randomUUID()}` : name,
    name,
    is_custom: isCustom,
    assignee_id: assignee,
    due_date: dueInDays(QUESTIONNAIRE_DEFAULT_DAYS),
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
  /** Sugeridos pela queixa — aparecem primeiro; o médico confirma ou desmarca. */
  suggested?: string[];
  suggestedFor?: string | null;
}

export function QuestionnairePicker({ items, onChange, defaultAssignee, suggested = [], suggestedFor }: Props) {
  const [showAll, setShowAll] = useState(false);
  const { data: active = [] } = useQuery({
    queryKey: ["questionnaire_instruments_active"],
    queryFn: async () =>
      ((await supabase.from("questionnaire_instruments").select("name").eq("active", true).order("name")).data ?? []).map((r) => r.name),
  });
  const catalog = [...new Set([...QUESTIONNAIRE_CATALOG, ...active])];
  const selectedNames = new Set(items.filter((i) => !i.is_custom).map((i) => i.name));
  const customs = items.filter((i) => i.is_custom);

  function toggle(name: string) {
    if (selectedNames.has(name)) {
      onChange(items.filter((i) => i.is_custom || i.name !== name));
    } else {
      onChange([...items, newPick(name, false, defaultAssignee)]);
    }
  }

  function addCustom() {
    onChange([...items, newPick("", true, defaultAssignee)]);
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
        Questionários a serem aplicados
      </h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Você marca aqui e o link sai do sistema direto para o paciente. A enfermagem só confere se
        ele teve dúvidas.
      </p>

      {(() => {
        const row = (name: string) => {
          const purpose = instrumentPurpose(name);
          return (
            <label
              key={name}
              className="flex cursor-pointer items-start gap-3 rounded-lg border border-transparent px-2 py-1.5 text-sm hover:border-border hover:bg-muted/40"
            >
              <Checkbox className="mt-0.5" checked={selectedNames.has(name)} onCheckedChange={() => toggle(name)} />
              <span>
                {name}
                {purpose && <span className="block text-xs text-muted-foreground">{purpose}</span>}
              </span>
            </label>
          );
        };
        const top = [...new Set([...suggested, ...selectedNames])];
        const rest = catalog.filter((n) => !top.includes(n));
        return (
          <>
            {top.length > 0 && (
              <div className="mt-3 rounded-lg bg-primary/5 p-2">
                {suggested.length > 0 && (
                  <p className="mb-1 flex items-center gap-1 px-2 text-xs font-semibold text-primary">
                    <Sparkles className="size-3.5" /> Sugeridos{suggestedFor ? ` para ${suggestedFor}` : ""} — só o necessário; o médico confirma ou desmarca
                  </p>
                )}
                <div className="grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3">{top.map(row)}</div>
              </div>
            )}
            <Button type="button" variant="ghost" size="sm" className="mt-2" onClick={() => setShowAll((v) => !v)}>
              <ChevronDown className={`size-4 transition-transform ${showAll ? "rotate-180" : ""}`} />
              {showAll ? "Ocultar outros questionários" : `Ver outros questionários (${rest.length})`}
            </Button>
      <div className={`mt-1 grid gap-1.5 sm:grid-cols-2 lg:grid-cols-3 ${showAll ? "" : "hidden"}`}>
        {rest.map(row)}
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
          </>
        );
      })()}

      {customs.length > 0 && (
        <div className="mt-3 space-y-2">
          {customs.map((c) => (
            <div key={c.key} className="space-y-1">
              <Label htmlFor={`qname-${c.key}`} className="text-xs">
                Digite o nome do questionário
              </Label>
              <div className="flex gap-2">
                <Input
                  id={`qname-${c.key}`}
                  value={c.name}
                  placeholder="Digite o nome do questionário"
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
        <Plus className="size-4" /> Adicionar outro questionário
      </Button>

      {items.length > 0 && (
        <div className="mt-4 space-y-3 rounded-lg border border-border bg-background p-3">
          <div className="flex flex-wrap gap-1.5">
            {items.map((item) => (
              <span
                key={item.key}
                className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-medium text-primary"
              >
                {item.name.trim() || "Questionário personalizado"}
                <button type="button" onClick={() => remove(item.key)} aria-label="Remover">
                  <Trash2 className="size-3" />
                </button>
              </span>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">

              <Label className="text-xs" htmlFor="q-bulk-due">
                Prazo (todos)
              </Label>
              <Input
                id="q-bulk-due"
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
            O paciente responde pelo link enviado pelo sistema. A enfermagem só confere se houve
            dúvida; as respostas e a pontuação voltam sozinhas para a ficha.
          </p>
        </div>
      )}

    </section>
  );
}
