import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { Plus, Save, Stethoscope, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  useDiagnosisMaps,
  useSaveDiagnosisMap,
  useDeleteDiagnosisMap,
} from "@/lib/data";
import type { DiagnosisMap } from "@/lib/diagnosis";
import { QUESTIONNAIRE_CATALOG } from "@/lib/questionnaires";
import { FUNCTIONAL_TEST_CATALOG } from "@/lib/functional-tests";
import { FUNCTION_CATALOG } from "@/lib/function-panel";
import { SLEEP_CATALOG } from "@/lib/sleep";
import { useMyRoles } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/diagnosticos")({
  head: () => ({
    meta: [
      { title: "Diagnósticos e instrumentos — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Cadastre diagnósticos, seus sinônimos e quais questionários, testes de força e instrumentos de função devem ser sugeridos automaticamente.",
      },
      { property: "og:title", content: "Diagnósticos e instrumentos — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Mapeamento entre queixa principal e instrumentos sugeridos no painel de ações.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: DiagnosisMapsPage,
});

type Draft = Omit<DiagnosisMap, "id" | "created_at" | "updated_at" | "created_by"> & {
  id?: string;
};

function emptyDraft(): Draft {
  return {
    name: "",
    aliases: [],
    questionnaires: [],
    functional_tests: [],
    sleep_items: [],
    function_items: [],
    notes: "",
    active: true,
  };
}

function DiagnosisMapsPage() {
  const { data: maps = [], isLoading } = useDiagnosisMaps();
  const save = useSaveDiagnosisMap();
  const remove = useDeleteDiagnosisMap();
  const { roles } = useMyRoles();
  const canEdit = roles.includes("medico") || roles.includes("admin");

  const [draft, setDraft] = useState<Draft | null>(null);

  function toggle(list: string[], name: string) {
    return list.includes(name) ? list.filter((n) => n !== name) : [...list, name];
  }

  async function commit() {
    if (!draft) return;
    if (!draft.name.trim()) {
      toast.error("Dê um nome ao diagnóstico.");
      return;
    }
    try {
      await save.mutateAsync({
        ...(draft.id ? { id: draft.id } : {}),
        name: draft.name.trim(),
        aliases: draft.aliases.map((a) => a.trim()).filter(Boolean),
        questionnaires: draft.questionnaires,
        functional_tests: draft.functional_tests,
        sleep_items: draft.sleep_items,
        function_items: draft.function_items,
        notes: draft.notes || null,
        active: draft.active,
      });
      toast.success("Diagnóstico salvo.");
      setDraft(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível salvar.");
    }
  }

  return (
    <AppShell>
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold text-primary">
            <Stethoscope className="size-6" /> Diagnósticos e instrumentos
          </h1>
          <p className="text-sm text-muted-foreground">
            O que você cadastra aqui vira sugestão automática quando o diagnóstico é digitado no
            painel de ações. A sugestão nunca trava a marcação.
          </p>
        </div>
        {canEdit ? (
          <Button onClick={() => setDraft(emptyDraft())}>
            <Plus className="size-4" /> Novo diagnóstico
          </Button>
        ) : null}
      </header>

      {!canEdit ? (
        <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Somente médico e administrador podem alterar este mapeamento.
        </p>
      ) : null}

      {draft ? (
        <section className="mt-5 rounded-xl border-2 border-primary/30 bg-card p-4">
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <Label htmlFor="dx-nome">Nome do diagnóstico</Label>
              <Input
                id="dx-nome"
                value={draft.name}
                onChange={(e) => setDraft({ ...draft, name: e.target.value })}
                placeholder="Ex.: Dor lombar"
                className="mt-1"
              />
            </div>
            <div>
              <Label htmlFor="dx-apelidos">Como também pode ser escrito (separe por vírgula)</Label>
              <Input
                id="dx-apelidos"
                value={draft.aliases.join(", ")}
                onChange={(e) =>
                  setDraft({ ...draft, aliases: e.target.value.split(",").map((a) => a.trim()) })
                }
                placeholder="lombalgia, dor nas costas, lombar"
                className="mt-1"
              />
            </div>
          </div>

          <ItemGroup
            title="Questionários sugeridos"
            options={[...QUESTIONNAIRE_CATALOG]}
            selected={draft.questionnaires}
            onToggle={(name) =>
              setDraft({ ...draft, questionnaires: toggle(draft.questionnaires, name) })
            }
          />
          <ItemGroup
            title="Testes de força sugeridos"
            options={[...FUNCTIONAL_TEST_CATALOG]}
            selected={draft.functional_tests}
            onToggle={(name) =>
              setDraft({ ...draft, functional_tests: toggle(draft.functional_tests, name) })
            }
          />
          <ItemGroup
            title="Sono sugeridos"
            options={[...SLEEP_CATALOG]}
            selected={draft.sleep_items}
            onToggle={(name) =>
              setDraft({ ...draft, sleep_items: toggle(draft.sleep_items, name) })
            }
          />
          <ItemGroup
            title="Função / vida diária sugeridos"
            options={[...FUNCTION_CATALOG]}
            selected={draft.function_items}
            onToggle={(name) =>
              setDraft({ ...draft, function_items: toggle(draft.function_items, name) })
            }
          />

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-sm">
              <Switch
                checked={draft.active}
                onCheckedChange={(v) => setDraft({ ...draft, active: v })}
              />
              Ativo nas sugestões
            </label>
            <div className="flex gap-2">
              <Button variant="outline" onClick={() => setDraft(null)}>
                Cancelar
              </Button>
              <Button onClick={() => void commit()} disabled={save.isPending}>
                <Save className="size-4" /> Salvar
              </Button>
            </div>
          </div>
        </section>
      ) : null}

      <section className="mt-5 space-y-2">
        {isLoading ? <p className="text-sm text-muted-foreground">Carregando…</p> : null}
        {maps.map((m) => (
          <article
            key={m.id}
            className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card p-3"
          >
            <div className="min-w-[240px]">
              <p className="font-semibold text-primary">
                {m.name}
                {!m.active ? (
                  <span className="ml-2 text-xs font-normal text-muted-foreground">(inativo)</span>
                ) : null}
              </p>
              <p className="text-xs text-muted-foreground">
                {m.aliases.length ? `Também: ${m.aliases.join(", ")}` : "Sem sinônimos cadastrados"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                {m.questionnaires.length} questionários · {m.functional_tests.length} testes ·{" "}
                {m.sleep_items.length} de sono · {m.function_items.length} de função
              </p>
            </div>
            {canEdit ? (
              <div className="flex gap-2">
                <Button variant="outline" size="sm" onClick={() => setDraft({ ...m })}>
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => {
                    void remove
                      .mutateAsync(m.id)
                      .then(() => toast.success("Diagnóstico removido."))
                      .catch((err: unknown) =>
                        toast.error(err instanceof Error ? err.message : "Falha ao remover."),
                      );
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            ) : null}
          </article>
        ))}
        {!isLoading && maps.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum diagnóstico cadastrado ainda.</p>
        ) : null}
      </section>
    </AppShell>
  );
}

function ItemGroup({
  title,
  options,
  selected,
  onToggle,
}: {
  title: string;
  options: string[];
  selected: string[];
  onToggle: (name: string) => void;
}) {
  return (
    <div className="mt-4">
      <p className="text-sm font-semibold text-primary">{title}</p>
      <div className="mt-2 grid gap-1 sm:grid-cols-2">
        {options.map((name) => (
          <label key={name} className="flex items-start gap-2 text-sm">
            <Checkbox checked={selected.includes(name)} onCheckedChange={() => onToggle(name)} />
            <span>{name}</span>
          </label>
        ))}
      </div>
    </div>
  );
}
