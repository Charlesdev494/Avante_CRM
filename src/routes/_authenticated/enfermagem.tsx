import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useRef, useState } from "react";
import { Camera, ChevronDown, ClipboardList, Paperclip, FlaskConical, HeartPulse } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { MuscularAssessmentPanel } from "@/components/MuscularAssessmentPanel";
import {
  usePatients,
  useQuestionnaires,
  useFunctionalTests,
  useTasks,
  useSaveQuestionnaire,
  useSaveFunctionalTest,
  useSaveTask,
  uploadFunctionalTestFile,
  getFunctionalTestFileUrl,
} from "@/lib/data";
import type { FunctionalTest } from "@/lib/data";
import { QUESTIONNAIRE_STATUSES } from "@/lib/questionnaires";
import {
  FUNCTIONAL_TEST_STATUSES,
  isPhotoOnlyTest,
  isTimedTest,
} from "@/lib/functional-tests";
import { Stopwatch } from "@/components/Stopwatch";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/enfermagem")({
  head: () => ({
    meta: [
      { title: "Enfermagem — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Aba da enfermagem: tudo o que precisa ser feito com cada paciente — questionários, testes funcionais e acompanhamento, com prazos e status.",
      },
      { property: "og:title", content: "Enfermagem — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Tudo o que o médico disparou no comando chega aqui, organizado por paciente.",
      },
    ],
  }),
  component: Enfermagem,
});

const CLOSED_Q = ["revisado", "cancelado"];
const CLOSED_T = ["revisado", "cancelado"];
const NURSE_TASK_TYPES = ["questionario", "teste_funcional", "acompanhamento", "contato"];

function Enfermagem() {
  const { data: patients = [] } = usePatients();
  const { data: questionnaires = [] } = useQuestionnaires();
  const { data: tests = [] } = useFunctionalTests();
  const { data: tasks = [] } = useTasks();
  const saveQuestionnaire = useSaveQuestionnaire();
  const saveTest = useSaveFunctionalTest();
  const saveTask = useSaveTask();

  const [search, setSearch] = useState("");
  const [showDone, setShowDone] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);

  const patientName = useMemo(
    () => Object.fromEntries(patients.map((p) => [p.id, p.full_name])),
    [patients],
  );

  const q = search.trim().toLowerCase();

  const groups = useMemo(() => {
    const map = new Map<
      string,
      {
        patientId: string;
        name: string;
        questionnaires: typeof questionnaires;
        tests: typeof tests;
        tasks: typeof tasks;
      }
    >();
    const bucket = (patientId: string) => {
      let g = map.get(patientId);
      if (!g) {
        g = {
          patientId,
          name: patientName[patientId] ?? "Paciente",
          questionnaires: [],
          tests: [],
          tasks: [],
        };
        map.set(patientId, g);
      }
      return g;
    };

    for (const i of questionnaires) {
      if (!showDone && CLOSED_Q.includes(i.status)) continue;
      bucket(i.patient_id).questionnaires.push(i);
    }
    for (const i of tests) {
      if (!showDone && CLOSED_T.includes(i.status)) continue;
      bucket(i.patient_id).tests.push(i);
    }
    for (const t of tasks) {
      if (!NURSE_TASK_TYPES.includes(t.type)) continue;
      if (!showDone && (t.status === "concluida" || t.status === "cancelada")) continue;
      bucket(t.patient_id).tasks.push(t);
    }

    return [...map.values()]
      .filter((g) => {
        if (!q) return true;
        if (g.name.toLowerCase().includes(q)) return true;
        return [...g.questionnaires, ...g.tests].some((i) => i.name.toLowerCase().includes(q));
      })
      .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
  }, [questionnaires, tests, tasks, patientName, showDone, q]);

  const totals = groups.reduce(
    (acc, g) => ({
      q: acc.q + g.questionnaires.length,
      t: acc.t + g.tests.length,
      a: acc.a + g.tasks.length,
    }),
    { q: 0, t: 0, a: 0 },
  );

  return (
    <AppShell>
      <header>
        <h1 className="font-display text-2xl font-extrabold text-primary">Enfermagem</h1>
        <p className="text-sm text-muted-foreground">
          Cada paciente com tudo o que precisa ser feito: questionários, testes funcionais,
          bioimpedância e acompanhamento. Abra o paciente para ver a lista completa.
        </p>
      </header>

      <div className="mt-4 grid gap-2 sm:grid-cols-3">
        <Summary icon={ClipboardList} label="Questionários a aplicar" value={totals.q} />
        <Summary icon={FlaskConical} label="Testes e bioimpedância" value={totals.t} />
        <Summary icon={HeartPulse} label="Acompanhamento e contatos" value={totals.a} />
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Input
          placeholder="Buscar por paciente, questionário ou teste"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-xs"
        />
        <Button
          type="button"
          size="sm"
          variant={showDone ? "default" : "outline"}
          className="h-9 rounded-full text-xs"
          onClick={() => setShowDone((v) => !v)}
        >
          {showDone ? "Mostrando concluídos" : "Mostrar concluídos"}
        </Button>
      </div>

      <div className="mt-5 space-y-3">
        {groups.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border px-4 py-10 text-center text-sm text-muted-foreground">
            Nada pendente por aqui. Assim que o médico disparar um comando, o paciente aparece nesta
            lista.
          </p>
        ) : null}

        {groups.map((g) => {
          const isOpen = openId === g.patientId;
          const pending = g.questionnaires.length + g.tests.length + g.tasks.length;
          return (
            <section key={g.patientId} className="rounded-xl border border-border bg-card">
              <button
                type="button"
                className="flex w-full flex-wrap items-center gap-2 px-4 py-3 text-left"
                onClick={() => setOpenId(isOpen ? null : g.patientId)}
              >
                <span className="font-display font-bold text-primary">{g.name}</span>
                <span className="text-xs text-muted-foreground">
                  {g.questionnaires.length} questionário(s) · {g.tests.length} teste(s) ·{" "}
                  {g.tasks.length} acompanhamento(s)
                </span>
                <span className="ml-auto flex items-center gap-2 text-xs font-semibold text-muted-foreground">
                  {pending} pendente(s)
                  <ChevronDown
                    className={`size-4 transition-transform ${isOpen ? "rotate-180" : ""}`}
                  />
                </span>
              </button>

              {isOpen ? (
                <div className="space-y-4 border-t border-border p-4">
                  <div className="flex flex-wrap gap-2">
                    <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                      <Link to="/paciente/$id" params={{ id: g.patientId }}>
                        Abrir ficha do paciente
                      </Link>
                    </Button>
                  </div>

                  <Block title="Questionários a aplicar" empty="Nenhum questionário pendente.">
                    {g.questionnaires.map((item) => (
                      <Row
                        key={item.id}
                        title={item.name}
                        due={item.due_date}
                        extra={item.assignee_label}
                        status={item.status}
                        options={QUESTIONNAIRE_STATUSES}
                        onStatus={async (status) => {
                          await saveQuestionnaire.mutateAsync({
                            id: item.id,
                            status: status as typeof item.status,
                          });
                          toast.success("Questionário atualizado");
                        }}
                      />
                    ))}
                  </Block>

                  <Block title="Testes funcionais e de força" empty="Nenhum teste pendente.">
                    {g.tests.map((item) =>
                      isPhotoOnlyTest(item.name) ? (
                        <BioRow
                          key={item.id}
                          test={item}
                          onStatus={async (status) => {
                            await saveTest.mutateAsync({
                              id: item.id,
                              status: status as typeof item.status,
                            });
                            toast.success("Bioimpedância atualizada");
                          }}
                        />
                      ) : (
                      <TestRow
                        key={item.id}
                        test={item}
                        onSave={async (payload) => {
                          await saveTest.mutateAsync({ id: item.id, ...payload });
                          toast.success("Resultado registrado");
                        }}
                        onStatus={async (status) => {
                          await saveTest.mutateAsync({
                            id: item.id,
                            status: status as typeof item.status,
                          });
                          toast.success("Teste atualizado");
                        }}
                      />
                      ),
                    )}
                  </Block>

                  <MuscularAssessmentPanel patientId={g.patientId} />

                  <Block
                    title="Acompanhamento e contatos"
                    empty="Nenhuma tarefa de enfermagem em aberto."
                  >
                    {g.tasks.map((task) => (
                      <div
                        key={task.id}
                        className="rounded-lg border border-border bg-background p-3 text-sm"
                      >
                        <p className="font-medium">{task.title}</p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {task.due_date ? `Prazo ${formatDate(task.due_date)}` : "Sem prazo"}
                          {task.assignee_label ? ` · ${task.assignee_label}` : ""}
                        </p>
                        {task.status !== "concluida" ? (
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            className="mt-2 h-8 text-xs"
                            onClick={async () => {
                              await saveTask.mutateAsync({
                                id: task.id,
                                patient_id: task.patient_id,
                                status: "concluida",
                              });
                              toast.success("Tarefa concluída");
                            }}
                          >
                            Concluir
                          </Button>
                        ) : null}
                      </div>
                    ))}
                  </Block>
                </div>
              ) : null}
            </section>
          );
        })}
      </div>
    </AppShell>
  );
}

function Summary({
  icon: Icon,
  label,
  value,
}: {
  icon: typeof ClipboardList;
  label: string;
  value: number;
}) {
  return (
    <div className="flex items-center gap-3 rounded-xl border border-border bg-secondary/40 px-4 py-3">
      <Icon className="size-4 text-primary" />
      <span className="text-sm text-muted-foreground">{label}</span>
      <span className="ml-auto font-display text-lg font-extrabold text-primary">{value}</span>
    </div>
  );
}

function Block({
  title,
  empty,
  children,
}: {
  title: string;
  empty: string;
  children: React.ReactNode;
}) {
  const list = Array.isArray(children) ? children : [children];
  const isEmpty = list.flat().filter(Boolean).length === 0;
  return (
    <div>
      <h3 className="font-display text-xs font-bold uppercase tracking-wide text-primary">
        {title}
      </h3>
      <div className="mt-2 space-y-2">
        {isEmpty ? (
          <p className="rounded-lg border border-dashed border-border px-3 py-4 text-center text-xs text-muted-foreground">
            {empty}
          </p>
        ) : (
          children
        )}
      </div>
    </div>
  );
}

function Row({
  title,
  due,
  extra,
  status,
  options,
  onStatus,
}: {
  title: string;
  due: string | null;
  extra: string | null | undefined;
  status: string;
  options: { value: string; label: string }[];
  onStatus: (status: string) => Promise<void>;
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-lg border border-border bg-background p-3 text-sm">
      <div className="min-w-0 flex-1">
        <p className="font-medium">{title}</p>
        <p className="mt-0.5 text-xs text-muted-foreground">
          {due ? `Prazo ${formatDate(due)}` : "Sem prazo"}
          {extra ? ` · ${extra}` : ""}
        </p>
      </div>
      <Select value={status} onValueChange={(v) => void onStatus(v)}>
        <SelectTrigger className="h-8 w-44 text-xs">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o.value} value={o.value}>
              {o.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  );
}

/** Bioimpedância: apenas solicitado/executado + foto do laudo. */
function BioRow({
  test,
  onStatus,
}: {
  test: FunctionalTest;
  onStatus: (status: string) => Promise<void>;
}) {
  const save = useSaveFunctionalTest();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const path = await uploadFunctionalTestFile(test.id, file);
      await save.mutateAsync({ id: test.id, result_file_path: path, status: "realizado" });
      toast.success("Foto do laudo anexada");
    } catch (err) {
      toast.error("Falha ao anexar a foto", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUploading(false);
    }
  }

  async function openFile() {
    if (!test.result_file_path) return;
    try {
      window.open(await getFunctionalTestFileUrl(test.result_file_path), "_blank", "noopener");
    } catch {
      toast.error("Não foi possível abrir o anexo");
    }
  }

  return (
    <div className="rounded-lg border border-border bg-background p-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{test.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {test.due_date ? `Prazo ${formatDate(test.due_date)}` : "Sem prazo"}
            {test.location ?? test.assignee_label ? ` · ${test.location ?? test.assignee_label}` : ""}
          </p>
        </div>
        <Select
          value={test.status === "realizado" ? "realizado" : "solicitado"}
          onValueChange={(v) => {
            if (v === "realizado" && !test.result_file_path) {
              toast.error("Envie a foto do laudo da bioimpedância antes de marcar como executado");
              return;
            }
            void onStatus(v);
          }}
        >
          <SelectTrigger className="h-8 w-40 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="solicitado">Solicitado</SelectItem>
            <SelectItem value="realizado" disabled={!test.result_file_path}>
              Executado{test.result_file_path ? "" : " (envie a foto)"}
            </SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) void handleFile(f);
            e.target.value = "";
          }}
        />
        <Button
          type="button"
          variant="outline"
          size="sm"
          className="h-8 text-xs"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
        >
          <Camera className="size-4" />
          {uploading
            ? "Enviando..."
            : test.result_file_path
              ? "Trocar foto do laudo"
              : "Enviar foto do laudo"}
        </Button>
        {test.result_file_path ? (
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 text-xs"
            onClick={() => void openFile()}
          >
            <Paperclip className="size-4" /> Ver foto
          </Button>
        ) : (
          <span className="text-xs text-muted-foreground">
            Anexe a foto do laudo; ela entra no relatório de capacidade funcional.
          </span>
        )}
      </div>
    </div>
  );
}

/** Linha de teste funcional com registro do resultado pela enfermagem. */
function TestRow({
  test,
  onSave,
  onStatus,
}: {
  test: FunctionalTest;
  onSave: (payload: Partial<FunctionalTest>) => Promise<void>;
  onStatus: (status: string) => Promise<void>;
}) {
  const [result, setResult] = useState(test.result_text ?? "");
  const [seconds, setSeconds] = useState(
    test.elapsed_seconds != null ? String(test.elapsed_seconds) : "",
  );
  const [saving, setSaving] = useState(false);
  const timed = isTimedTest(test.name);

  const dirty =
    result !== (test.result_text ?? "") ||
    seconds !== (test.elapsed_seconds != null ? String(test.elapsed_seconds) : "");

  return (
    <div className="rounded-lg border border-border bg-background p-3 text-sm">
      <div className="flex flex-wrap items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="font-medium">{test.name}</p>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {test.due_date ? `Prazo ${formatDate(test.due_date)}` : "Sem prazo"}
            {test.location ?? test.assignee_label ? ` · ${test.location ?? test.assignee_label}` : ""}
          </p>
        </div>
        <Select value={test.status} onValueChange={(v) => void onStatus(v)}>
          <SelectTrigger className="h-8 w-44 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {FUNCTIONAL_TEST_STATUSES.map((o) => (
              <SelectItem key={o.value} value={o.value}>
                {o.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {timed ? (
        <div className="mt-2">
          <Stopwatch
            initialSeconds={test.elapsed_seconds ?? null}
            onSave={(s: number) => setSeconds(String(s))}
          />
          <p className="mt-1 text-xs text-muted-foreground">
            Ao registrar o tempo, confirme em “Salvar resultado”.
          </p>
        </div>
      ) : null}

      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Input
          value={result}
          onChange={(e) => setResult(e.target.value)}
          placeholder="Resultado medido (ex.: 28 kgf à direita)"
          className="h-8 min-w-52 flex-1 text-xs"
        />
        <Input
          value={seconds}
          onChange={(e) => setSeconds(e.target.value.replace(/[^\d.,]/g, ""))}
          placeholder="Tempo (s)"
          inputMode="decimal"
          className="h-8 w-28 text-xs"
        />

        <Button
          type="button"
          size="sm"
          className="h-8 text-xs"
          disabled={!dirty || saving}
          onClick={async () => {
            setSaving(true);
            try {
              const parsed = Number(seconds.replace(",", "."));
              await onSave({
                result_text: result.trim() || null,
                elapsed_seconds: seconds.trim() && !Number.isNaN(parsed) ? parsed : null,
                status: "resultado_registrado",
              });
            } finally {
              setSaving(false);
            }
          }}
        >
          {saving ? "Salvando..." : "Salvar resultado"}
        </Button>
      </div>
    </div>
  );
}
