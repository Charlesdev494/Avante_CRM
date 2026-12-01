import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { reviewProposal } from "@/lib/proposal-review.functions";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  ArrowLeft,
  ClipboardList,
  FlaskConical,
  HeartPulse,
  ListChecks,
  Moon,
  Phone,
  Sparkles,
  Stethoscope,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import {
  usePatient,
  useTasks,
  useTeam,
  useCreateActionPlan,
  useCreateQuestionnaires,
  useCreateFunctionalTests,
  useQuestionnaires,
  useFunctionalTests,

  useTreatmentPackages,
  useSavePackageSale,
  useSavePatient,
  type PlanTaskInput,
} from "@/lib/data";
import {
  QuestionnairePicker,
  newPick,
  type QuestionnairePick,
} from "@/components/QuestionnairePicker";
import {
  FunctionalTestPicker,
  newTestPick,
  type FunctionalTestPick,
} from "@/components/FunctionalTestPicker";
import { DiagnosisSuggest } from "@/components/DiagnosisSuggest";
import type { DiagnosisMap } from "@/lib/diagnosis";
import { SleepPicker, newSleepPick } from "@/components/SleepPicker";
import { SleepEscalation } from "@/components/SleepEscalation";
import { useQuestionnaireResponses } from "@/lib/screening-data";
import {
  SLEEP_ISI,
  SLEEP_ISI_REUSE_DAYS,
  SLEEP_PLAN_TESTS as SL_PLAN,
  SLEEP_PSQI,
  SLEEP_PSQI_REPEAT_DAYS,
  SLEEP_DIARY_WINDOW_DAYS,
} from "@/lib/sleep";
import { FunctionPicker, newFunctionPick } from "@/components/FunctionPicker";
import {
  FUNCTION_CADENCE_FREQUENCY,
  FUNCTION_CADENCE_MILESTONES,
  FUNCTION_PANEL,
  addDaysIso,
  defaultFrequency,
  hasMilestoneCadence,
  milestoneGuidance,
} from "@/lib/function-panel";
import {
  GENERAL_PANEL,
  SLEEP_PANEL,
  SLEEP_TRIAGE_TESTS,
  hasSleepCadence,
} from "@/lib/sleep";
import { ExamPicker, type ExamPick } from "@/components/ExamPicker";
import { PackagePicker } from "@/components/PackagePicker";
import { ConsultSummaryComposer } from "@/components/ConsultSummaryComposer";


import { dueInDays } from "@/lib/command";
import { formatDate, type TaskPriority } from "@/lib/domain";
import { useMyRoles } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatPrice } from "@/lib/packages";



export const Route = createFileRoute("/_authenticated/comando/$id")({
  head: () => ({
    meta: [
      { title: "Painel de ações do paciente — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Tela rápida em que o médico seleciona as ações pós-consulta e gera o plano com responsáveis, prazos e prioridades.",
      },
      { property: "og:title", content: "Painel de ações do paciente" },
      {
        property: "og:description",
        content: "Transforme as decisões da consulta em tarefas com responsável, prazo e prioridade.",
      },
    ],
  }),
  component: Comando,
});

type YN = "" | "sim" | "nao";
type Place = "" | "hospital" | "clinica";
type CapFin = "" | "sim" | "parcial" | "nao";


type Handoff = "auto" | "enfermeira" | "secretaria";

const HANDOFF_OPTIONS: { value: Handoff; label: string }[] = [
  { value: "auto", label: "Deixar com a equipe" },
  { value: "enfermeira", label: "Enfermagem" },
  { value: "secretaria", label: "Secretaria" },
];

/** Escolha opcional e leve de quem cuida do bloco. Por padrão, a equipe se organiza. */
function HandoffRow({ value, onChange }: { value: Handoff; onChange: (v: Handoff) => void }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <span className="text-xs text-muted-foreground">Quem cuida disso (opcional):</span>
      {HANDOFF_OPTIONS.map((o) => (
        <Button
          key={o.value}
          type="button"
          size="sm"
          variant={value === o.value ? "default" : "outline"}
          className="h-7 rounded-full text-xs"
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </Button>
      ))}
    </div>
  );
}

function Comando() {
  const { id } = Route.useParams();
  const { data: patient, isLoading } = usePatient(id);
  const { data: patientTasks = [] } = useTasks(id);
  const { data: team = [] } = useTeam();
  const createPlan = useCreateActionPlan();
  const createQuestionnaires = useCreateQuestionnaires();
  const createFunctionalTests = useCreateFunctionalTests();
  const { data: packages = [] } = useTreatmentPackages();
  const savePackageSale = useSavePackageSale();
  const runProposalReview = useServerFn(reviewProposal);
  const savePatient = useSavePatient();
  const navigate = useNavigate();
  const { can } = useMyRoles();

  const [qItems, setQItems] = useState<QuestionnairePick[]>([]);
  const [ftItems, setFtItems] = useState<FunctionalTestPick[]>([]);
  const [slItems, setSlItems] = useState<QuestionnairePick[]>([]);
  const [fnItems, setFnItems] = useState<QuestionnairePick[]>([]);
  const [exItems, setExItems] = useState<ExamPick[]>([]);
  const [pkgIds, setPkgIds] = useState<string[]>([]);
  const [qTo, setQTo] = useState<Handoff>("auto");
  const [ftTo, setFtTo] = useState<Handoff>("auto");
  const [slTo, setSlTo] = useState<Handoff>("auto");
  const [fnTo, setFnTo] = useState<Handoff>("auto");
  const { data: appliedQs = [], isSuccess: appliedLoaded } = useQuestionnaires(id);
  const appliedNames = useMemo(
    () => Array.from(new Set(appliedQs.map((q) => q.name))),
    [appliedQs],
  );
  const sleepDefaulted = useRef(false);
  const { data: qResponses = [] } = useQuestionnaireResponses(id);
  const recentIsi = useMemo(() => {
    const limite = Date.now() - SLEEP_ISI_REUSE_DAYS * 86_400_000;
    const r = qResponses.find(
      (x) => x.questionnaire_name === SLEEP_ISI && new Date(x.submitted_at).getTime() >= limite,
    );
    return r ? new Date(r.submitted_at).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" }) : null;
  }, [qResponses]);

  /** Dia 0: sono já nasce com a triagem inicial (ISI + STOP-Bang), nada além disso. */
  useEffect(() => {
    if (!appliedLoaded || sleepDefaulted.current) return;
    sleepDefaulted.current = true;
    if (appliedQs.length === 0) {
      setSlItems(SLEEP_TRIAGE_TESTS.map((n) => newSleepPick(n, false, "")));
    }
  }, [appliedLoaded, appliedQs.length]);
  const [dxText, setDxText] = useState("");
  const [dxApplied, setDxApplied] = useState<string | null>(null);
  const [dxKeys, setDxKeys] = useState<{
    q: string[];
    ft: string[];
    sl: string[];
    fn: string[];
  }>({ q: [], ft: [], sl: [], fn: [] });

  /** Pré-marca os itens do diagnóstico, sem apagar nada que o médico já marcou. */
  function applyDiagnosis(map: DiagnosisMap) {
    const addedQ: string[] = [];
    const addedFt: string[] = [];
    const addedSl: string[] = [];
    const addedFn: string[] = [];

    setQItems((prev) => {
      const have = new Set(prev.map((p) => p.name));
      const add = map.questionnaires.filter((n) => !have.has(n));
      addedQ.push(...add);
      return [...prev, ...add.map((n) => newPick(n, false, ""))];
    });
    setFtItems((prev) => {
      const have = new Set(prev.map((p) => p.name));
      const add = map.functional_tests.filter((n) => !have.has(n));
      addedFt.push(...add);
      return [...prev, ...add.map((n) => newTestPick(n, false, ""))];
    });
    setSlItems((prev) => {
      const have = new Set(prev.map((p) => p.name));
      const add = map.sleep_items.filter((n) => !have.has(n));
      addedSl.push(...add);
      return [...prev, ...add.map((n) => newSleepPick(n, false, ""))];
    });
    setFnItems((prev) => {
      const have = new Set(prev.map((p) => p.name));
      const add = map.function_items.filter((n) => !have.has(n));
      addedFn.push(...add);
      return [...prev, ...add.map((n) => newFunctionPick(n, false, ""))];
    });

    setDxApplied(map.name);
    setDxKeys((prev) => ({
      q: [...prev.q, ...addedQ],
      ft: [...prev.ft, ...addedFt],
      sl: [...prev.sl, ...addedSl],
      fn: [...prev.fn, ...addedFn],
    }));
  }

  /** Tira só o que veio da sugestão; o que o médico marcou permanece. */
  function clearDiagnosis() {
    setQItems((prev) => prev.filter((p) => !dxKeys.q.includes(p.name)));
    setFtItems((prev) => prev.filter((p) => !dxKeys.ft.includes(p.name)));
    setSlItems((prev) => prev.filter((p) => !dxKeys.sl.includes(p.name)));
    setFnItems((prev) => prev.filter((p) => !dxKeys.fn.includes(p.name)));
    setDxKeys({ q: [], ft: [], sl: [], fn: [] });
    setDxApplied(null);
  }

  const [exTo, setExTo] = useState<Handoff>("auto");
  const [decisionNote, setDecisionNote] = useState("");
  const [capFin, setCapFin] = useState<CapFin>("");
  const [propenso, setPropenso] = useState<YN>("");
  const [urgencia, setUrgencia] = useState<YN>("");
  const [place, setPlace] = useState<Place>("");
  const [occupation, setOccupation] = useState("");
  const [prefilled, setPrefilled] = useState(false);

  useEffect(() => {
    if (!patient || prefilled) return;
    const b = (v: boolean | null | undefined): YN => (v === true ? "sim" : v === false ? "nao" : "");
    setCapFin((patient.financial_capacity as CapFin) ?? "");
    setPropenso(b(patient.close_propensity));
    setUrgencia(b(patient.pain_urgent));
    setPlace((patient.care_preference as Place) ?? "");
    setDecisionNote(patient.decision_notes ?? "");
    setOccupation(patient.occupation ?? "");
    setPrefilled(true);
  }, [patient, prefilled]);


  const roleId = (role: "enfermeira" | "secretaria") =>
    team.find((m) => m.roles.includes(role))?.id ?? "";
  const resolveTo = (to: Handoff, fallback: string) =>
    to === "auto" ? fallback : roleId(to) || fallback;

  const yn = (v: YN) => (v === "sim" ? "Sim" : v === "nao" ? "Não" : "");

  const brief = useMemo(() => {
    const lines: string[] = [];
    if (decisionNote.trim()) lines.push(decisionNote.trim());
    if (occupation.trim()) lines.push(`Profissão: ${occupation.trim()}`);
  
    if (propenso) lines.push(`Propenso a fechar: ${yn(propenso)}`);
    if (urgencia) lines.push(`Dor é urgência: ${yn(urgencia)}`);
    if (place) lines.push(`Preferência: ${place === "hospital" ? "Hospital" : "Clínica"}`);
    return lines.join("\n");
  }, [decisionNote, occupation, capFin, propenso, urgencia, place]);

  const briefCount = [decisionNote.trim(), occupation.trim(), capFin, propenso, urgencia, place].filter(Boolean)
    .length;

  const totalItems =
    (brief ? 1 : 0) +
    qItems.length +
    ftItems.length +
    slItems.length +
    fnItems.length +
    exItems.length +
    pkgIds.length;

  const ownerName = team.find((m) => m.id === patient?.owner_id)?.full_name ?? null;
  const allowed = can("tasks.create");


  async function generate() {
    if (totalItems === 0) {
      toast.error("Selecione pelo menos uma ação, questionário, teste, exame ou plano.");
      return;
    }
    if (
      qItems.length === 0 &&
      ftItems.length === 0 &&
      slItems.length === 0 &&
      fnItems.length === 0 &&
      exItems.length === 0 &&
      pkgIds.length === 0 &&
      !brief
    ) {
      toast.error("Preencha ao menos um item antes de gerar o plano.");
      return;
    }

    if (qItems.some((q) => !q.name.trim())) {
      toast.error("Digite o nome do questionário personalizado.");
      return;
    }
    const qMissing = qItems.filter((q) => !q.due_date);
    if (qMissing.length > 0) {
      toast.error("Cada questionário precisa de um prazo.", {
        description: qMissing.map((q) => q.name).join(", "),
      });
      return;
    }
    if (ftItems.some((t) => !t.name.trim())) {
      toast.error("Digite o nome do teste funcional personalizado.");
      return;
    }
    const ftMissing = ftItems.filter((t) => !t.due_date);
    if (ftMissing.length > 0) {
      toast.error("Cada teste funcional precisa de um prazo.", {
        description: ftMissing.map((t) => t.name).join(", "),
      });
      return;
    }
    if (exItems.some((e) => !e.name.trim())) {
      toast.error("Digite o nome do exame solicitado.");
      return;
    }
    const exMissing = exItems.filter((e) => !e.due_date);
    if (exMissing.length > 0) {
      toast.error("Cada exame precisa de um prazo.", {
        description: exMissing.map((e) => e.name).join(", "),
      });
      return;
    }
    const items: PlanTaskInput[] = [
      ...(brief
        ? [
            {
              key: "comercial_brief",
              title: "Seguir com o comercial (decisões da consulta)",
              type: "proposta" as const,
              priority: (urgencia === "sim" ? "alta" : "baixa") as TaskPriority,
              assignee_id: resolveTo("secretaria", patient?.owner_id ?? ""),
              assignee_label:
                team.find((m) => m.id === resolveTo("secretaria", patient?.owner_id ?? ""))
                  ?.full_name ?? null,
              due_date: dueInDays(urgencia === "sim" ? 1 : 3),
              details: brief,
              expected_result: "Proposta apresentada e resposta do paciente registrada.",
              observation: null,
              needs_doctor_review: false,
              depends_on_key: null,
            },
          ]
        : []),

      ...exItems.map((e) => ({
        key: e.key,
        title: `Exame: ${e.name.trim()}`,
        type: "exame" as const,
        priority: "alta" as TaskPriority,
        assignee_id: resolveTo(exTo, e.assignee_id),
        assignee_label:
          team.find((m) => m.id === resolveTo(exTo, e.assignee_id))?.full_name ?? null,
        due_date: e.due_date,
        details: e.guidance.trim() || null,
        expected_result: e.awaiting.trim() || null,
        observation: null,
        needs_doctor_review: true,
        depends_on_key: null,
      })),
    ];

    try {
      if (items.length > 0) await createPlan.mutateAsync({ patientId: id, items });
      if (qItems.length > 0) {
        await createQuestionnaires.mutateAsync({
          patientId: id,
          items: qItems.map((q) => ({
            name: q.name.trim(),
            panel: GENERAL_PANEL,
            is_custom: q.is_custom,
            assignee_id: resolveTo(qTo, q.assignee_id) || null,
            assignee_label:
              team.find((m) => m.id === resolveTo(qTo, q.assignee_id))?.full_name ?? null,
            due_date: q.due_date || null,
            external_system: q.external_system.trim() || null,
            guidance: q.guidance.trim() || null,
            expected_result: q.expected_result.trim() || null,
            result_link: q.result_link.trim() || null,
            result_file_path: null,
            status: q.status,
            needs_doctor_review: q.needs_doctor_review,
          })),
        });
      }
      if (ftItems.length > 0) {
        await createFunctionalTests.mutateAsync({
          patientId: id,
          items: ftItems.map((t) => ({
            name: t.name.trim(),
            is_custom: t.is_custom,
            assignee_id: resolveTo(ftTo, t.assignee_id) || null,
            assignee_label:
              team.find((m) => m.id === resolveTo(ftTo, t.assignee_id))?.full_name ?? null,
            location: t.location.trim() || null,
            due_date: t.due_date || null,
            guidance: t.guidance.trim() || null,
            result_text: t.result_text.trim() || null,
            result_file_path: null,
            status: t.status,
            needs_doctor_review: t.needs_doctor_review,
          })),
        });
      }
      if (slItems.length > 0) {
        const slBase = slItems
          .filter((q) => !(recentIsi && q.name === SLEEP_ISI))
          .map((q) => ({
          name: q.name.trim(),
          panel: SLEEP_PANEL,
          is_custom: q.is_custom,
          assignee_id: resolveTo(slTo, q.assignee_id) || null,
          assignee_label:
            team.find((m) => m.id === resolveTo(slTo, q.assignee_id))?.full_name ?? null,
          due_date: q.due_date || null,
          external_system: q.external_system.trim() || null,
          guidance: q.guidance.trim() || null,
          expected_result: q.expected_result.trim() || null,
          result_link: q.result_link.trim() || null,
          result_file_path: null,
          status: q.status,
          needs_doctor_review: q.needs_doctor_review,
        }));

        // Dia 0: só o ISI volta em D30 e D90; Epworth, STOP-Bang e diário não se repetem.
        const slCadence =
          appliedNames.length === 0
            ? slBase
                .filter((q) => hasSleepCadence(q.name))
                .flatMap((q) =>
                  FUNCTION_CADENCE_MILESTONES.map((m) => ({
                    ...q,
                    due_date: addDaysIso(m.days),
                    guidance: milestoneGuidance(m.label),
                    needs_doctor_review: false,
                    status: "solicitado" as const,
                  })),
                )
            : [];

        // PSQI é desfecho: reaplicação automática em 12 semanas.
        const psqiRepeat = slBase
          .filter((q) => q.name === SLEEP_PSQI)
          .map((q) => ({
            ...q,
            due_date: addDaysIso(SLEEP_PSQI_REPEAT_DAYS),
            guidance: "Reaplicação do PSQI em 12 semanas (desfecho).",
            needs_doctor_review: false,
            status: "solicitado" as const,
          }));

        await createQuestionnaires.mutateAsync({
          patientId: id,
          items: [...slBase, ...slCadence, ...psqiRepeat],
        });
      }
      if (fnItems.length > 0) {
        const base = fnItems.map((q) => ({
          name: q.name.trim(),
          panel: FUNCTION_PANEL,
          frequency: q.frequency ?? defaultFrequency(q.name),
          is_custom: q.is_custom,
          assignee_id: resolveTo(fnTo, q.assignee_id) || null,
          assignee_label:
            team.find((m) => m.id === resolveTo(fnTo, q.assignee_id))?.full_name ?? null,
          due_date: q.due_date || null,
          external_system: q.external_system.trim() || null,
          guidance: q.guidance.trim() || null,
          expected_result: q.expected_result.trim() || null,
          result_link: q.result_link.trim() || null,
          result_file_path: null,
          status: q.status,
          needs_doctor_review: q.needs_doctor_review,
        }));

        // Dia 0: o instrumento regional (ou o PROMIS no lugar dele) já nasce com D30 e D90.
        const cadence =
          appliedNames.length === 0
            ? base
                .filter((q) => hasMilestoneCadence(q.name))
                .flatMap((q) =>
                  FUNCTION_CADENCE_MILESTONES.map((m) => ({
                    ...q,
                    frequency: FUNCTION_CADENCE_FREQUENCY,
                    due_date: addDaysIso(m.days),
                    guidance: milestoneGuidance(m.label),
                    needs_doctor_review: false,
                    status: "solicitado" as const,
                  })),
                )
            : [];

        await createQuestionnaires.mutateAsync({ patientId: id, items: [...base, ...cadence] });
      }
      if (pkgIds.length > 0) {
        for (const pid of pkgIds) {
          const pkg = packages.find((p) => p.id === pid);
          if (!pkg) continue;
          const saleId = await savePackageSale.mutateAsync({
            patient_id: id,
            package_id: pkg.id,
            package_name: pkg.name,
            status: "proposta",
            price_cents: pkg.price_cents,
            notes: brief
              ? `Plano indicado pelo médico.\n${brief}`
              : "Plano indicado pelo médico.",
            ai_review_status: "pendente",
            sent_to_commercial_at: new Date().toISOString(),
          });
          // A conferência da IA roda em segundo plano: a proposta já está no Comercial.
          if (saleId) {
            const contexto = [
              `Paciente: ${patient?.full_name ?? "—"}`,
              `Queixa principal: ${patient?.main_condition || "não informada"}`,
              `Objetivo do paciente: ${patient?.main_goal || "não informado"}`,
              `Plano proposto: ${pkg.name}`,
              `Valor: ${pkg.price_cents ? formatPrice(pkg.price_cents) : "não informado"}`,
              `O que inclui: ${pkg.includes || pkg.summary || "não descrito"}`,
              `Capacidade financeira percebida: ${capFin || "não informada"}`,
              `Propensão a fechar: ${propenso || "não informada"}`,
              `Dor urgente: ${urgencia || "não informada"}`,
              `Preferência de atendimento: ${place || "não informada"}`,
              `Ocupação: ${occupation.trim() || "não informada"}`,
              `Leitura do médico para o comercial: ${brief || "não escrita"}`,
            ].join("\n");
            void runProposalReview({ data: { saleId, context: contexto } }).catch(() => {
              /* conferência é opcional: falha não impede o comercial */
            });
          }
        }
      }
      if (briefCount > 0) {
        const bool = (v: YN) => (v === "sim" ? true : v === "nao" ? false : null);
        await savePatient.mutateAsync({
          id,
          financial_capacity: capFin || null,
          close_propensity: bool(propenso),
          pain_urgent: bool(urgencia),
          care_preference: place || null,
          occupation: occupation.trim() || null,
          decision_notes: decisionNote.trim() || null,
          decisions_at: new Date().toISOString(),
        });
      }
      toast.success(
        `${qItems.length} questionários, ${ftItems.length} testes, ${exItems.length} exames e ${pkgIds.length} plano(s) registrados`,
      );

      navigate({ to: "/paciente/$id", params: { id } });
    } catch (err) {
      toast.error("Não foi possível gerar o plano", {
        description: err instanceof Error ? err.message : undefined,
      });
    }

  }

  if (isLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </AppShell>
    );
  }

  if (!patient) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">Paciente não encontrado.</p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <Link
        to="/paciente/$id"
        params={{ id }}
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"
      >
        <ArrowLeft className="size-4" /> Ficha do paciente
      </Link>

      <header className="mt-3">
        <h1 className="font-display text-2xl font-extrabold text-primary">Painel de ações do paciente</h1>
        <p className="text-sm text-muted-foreground">
          Selecione as ações decididas na consulta e gere o plano da equipe em poucos cliques.
        </p>
      </header>

      <section className="mt-4 rounded-xl border border-border bg-card p-4">
        <div className="grid gap-x-6 gap-y-3 sm:grid-cols-2 lg:grid-cols-3">
          <Field label="Paciente" value={patient.full_name} strong />
          <Field
            label="WhatsApp"
            value={patient.whatsapp ?? patient.phone ?? "—"}
            icon={<Phone className="size-3.5" />}
          />
          <Field label="Data da consulta" value={formatDate(patient.consult_date)} />
          <Field label="Médico" value={patient.doctor_name ?? "—"} />
          <Field label="Responsável atual" value={ownerName ?? "—"} />
          <Field
            label="Próximo passo atual"
            value={
              patient.next_step
                ? `${patient.next_step} · ${formatDate(patient.next_step_due)}`
                : "—"
            }
          />
          <Field label="Objetivo principal" value={patient.main_goal ?? "—"} className="sm:col-span-2" />
          <Field
            label="Resumo operacional"
            value={patient.operational_summary ?? "—"}
            className="sm:col-span-2 lg:col-span-3"
          />
        </div>
      </section>

      {!allowed ? (
        <p className="mt-4 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          Seu perfil não pode criar ações. Fale com o administrador.
        </p>
      ) : (
        <>
          <DiagnosisSuggest
            value={dxText}
            onChange={setDxText}
            onApply={applyDiagnosis}
            onClear={clearDiagnosis}
            appliedName={dxApplied}
          />

          <div className="sticky top-2 z-20 mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border-2 border-primary/30 bg-card/95 p-3 shadow-sm backdrop-blur">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <Tally icon={<ClipboardList className="size-3.5" />} n={qItems.length} label="questionários" />
              <Tally icon={<HeartPulse className="size-3.5" />} n={ftItems.length} label="testes de força" />
              <Tally icon={<Moon className="size-3.5" />} n={slItems.length} label="sono" />
              <Tally icon={<Activity className="size-3.5" />} n={fnItems.length} label="função" />
              <Tally icon={<FlaskConical className="size-3.5" />} n={exItems.length} label="exames" />
              <Tally icon={<Wallet className="size-3.5" />} n={pkgIds.length} label="planos" />
              <Tally icon={<ListChecks className="size-3.5" />} n={briefCount} label="decisões" />
            </div>
            <Button
              onClick={() => void generate()}
              disabled={
                createPlan.isPending ||
                createQuestionnaires.isPending ||
                createFunctionalTests.isPending
              }
            >
              <Sparkles className="size-4" /> Gerar plano ({totalItems})
            </Button>
          </div>

          <Step
            n={1}
            icon={<ClipboardList className="size-4" />}
            title="Questionários a aplicar"
            hint="Marque os instrumentos que devem ser aplicados neste paciente."
            count={qItems.length}
          >
            <QuestionnairePicker
              items={qItems}
              onChange={(next) => {
                /** Mesmo instrumento nas duas listas: marcou acima, marca embaixo (e vice-versa ao desmarcar). */
                const SAME: Record<string, string> = {
                  "Roland-Morris (RMDQ)": "Roland-Morris (incapacidade lombar)",
                  "NDI (Neck Disability Index)": "NDI (cervical)",
                };
                const had = new Set(qItems.map((i) => i.name));
                const has = new Set(next.map((i) => i.name));
                setFnItems((prev) => {
                  let out = prev;
                  for (const [q, fn] of Object.entries(SAME)) {
                    if (has.has(q) && !out.some((p) => p.name === fn))
                      out = [...out, newFunctionPick(fn, false, patient.owner_id || "")];
                    if (had.has(q) && !has.has(q)) out = out.filter((p) => p.name !== fn);
                  }
                  return out;
                });
                setQItems(next);
              }}
              defaultAssignee={patient.owner_id || ""}
              suggested={dxKeys.q}
              suggestedFor={dxApplied}
            />
            {qItems.length > 0 ? <HandoffRow value={qTo} onChange={setQTo} /> : null}
          </Step>

          <Step
            n={2}
            icon={<HeartPulse className="size-4" />}
            title="Testes de força"
            hint="Antes chamada de testes funcionais: bioimpedância, dinamometria, marcha e equilíbrio. Marque o que deve ser realizado."
            count={ftItems.length}
          >
            <FunctionalTestPicker
              items={ftItems}
              onChange={setFtItems}
              defaultAssignee={patient.owner_id || ""}
            />
            {ftItems.length > 0 ? <HandoffRow value={ftTo} onChange={setFtTo} /> : null}
          </Step>

          <Step
            n={3}
            icon={<Moon className="size-4" />}
            title="Sono"
            hint="PROMIS Distúrbio do Sono, PROMIS Prejuízo Relacionado ao Sono, STOP-Bang e diário de sono de 7 dias."
            count={slItems.length}
          >
            <SleepEscalation
              patientId={id}
              patient={patient as never}
              responses={qResponses}
              planSelected={SL_PLAN.every((n) => slItems.some((i) => i.name === n) || (n === SLEEP_ISI && !!recentIsi))}
              psqiSelected={slItems.some((i) => i.name === SLEEP_PSQI)}
              onActivatePlan={() =>
                setSlItems((prev) => {
                  const have = new Set(prev.map((p) => p.name));
                  const add = SL_PLAN.filter((n) => !have.has(n) && !(n === SLEEP_ISI && recentIsi));
                  return [...prev, ...add.map((n) => newSleepPick(n, false, ""))].map((i) =>
                    (SL_PLAN as readonly string[]).includes(i.name)
                      ? { ...i, due_date: dueInDays(SLEEP_DIARY_WINDOW_DAYS) }
                      : i,
                  );
                })
              }
              onActivatePsqi={() =>
                setSlItems((prev) =>
                  prev.some((p) => p.name === SLEEP_PSQI) ? prev : [...prev, newSleepPick(SLEEP_PSQI, false, "")],
                )
              }
            />
            <SleepPicker
              recentIsi={recentIsi}
              items={slItems}
              onChange={setSlItems}
              defaultAssignee={patient.owner_id || ""}
            />
            {slItems.length > 0 ? <HandoffRow value={slTo} onChange={setSlTo} /> : null}
          </Step>

          <Step
            n={4}
            icon={<Activity className="size-4" />}
            title="Função / vida diária"
            hint="Oswestry, Roland-Morris, SPADI, NDI, HOOS, KOOS-12, PROMIS, PSFS e PGIC, com frequência de reaplicação por instrumento."
            count={fnItems.length}
          >
            <FunctionPicker
              items={fnItems}
              onChange={setFnItems}
              defaultAssignee={patient.owner_id || ""}
              appliedNames={appliedNames}
            />
            {fnItems.length > 0 ? <HandoffRow value={fnTo} onChange={setFnTo} /> : null}
          </Step>

          <Step
            n={5}
            icon={<FlaskConical className="size-4" />}
            title="Exames solicitados"
            hint="Escreva exatamente o exame e o que estamos aguardando, para a equipe saber o que cobrar."
            count={exItems.length}
          >
            <ExamPicker
              items={exItems}
              onChange={setExItems}
              defaultAssignee={patient.owner_id || ""}
            />
            {exItems.length > 0 ? <HandoffRow value={exTo} onChange={setExTo} /> : null}
          </Step>

          <Step
            n={6}
            icon={<Stethoscope className="size-4" />}
            title="Outras decisões e leitura para o comercial"
            hint="Escreva o que mais foi decidido e responda quatro pontos que ajudam o comercial a conduzir o plano."
            count={briefCount}
          >
            <div className="space-y-2">
              <Label htmlFor="decision-note">Outras decisões da consulta</Label>
              <Textarea
                id="decision-note"
                rows={3}
                maxLength={600}
                placeholder="Ex.: encaminhar para fisioterapia, emitir relatório, retorno em 30 dias..."
                value={decisionNote}
                onChange={(e) => setDecisionNote(e.target.value)}
              />
            </div>

            <div className="mt-4 space-y-2">
              <Label htmlFor="occupation">Profissão</Label>
              <Input
                id="occupation"
                placeholder="Ex.: professora, motorista, aposentado..."
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
              />
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <Choice
                label="Capacidade financeira"
                value={capFin}
                onChange={setCapFin}
                options={[
                  { value: "sim", label: "Sim" },
                  { value: "parcial", label: "Parcial" },
                  { value: "nao", label: "Não" },
                ]}
              />
              <YesNo label="Está propenso a fechar" value={propenso} onChange={setPropenso} />
              <YesNo label="A dor é uma urgência" value={urgencia} onChange={setUrgencia} />
              <Choice
                label="Preferência do paciente"
                value={place}
                onChange={setPlace}
                options={[
                  { value: "hospital", label: "Hospital" },
                  { value: "clinica", label: "Clínica" },
                ]}
              />
            </div>
          </Step>

          <Step
            n={7}
            icon={<Wallet className="size-4" />}
            title="Proposta de orçamento para o comercial"
            hint="Marque os planos indicados. Eles chegam ao Comercial como proposta a ser apresentada."
            count={pkgIds.length}
          >
            <PackagePicker packages={packages} selected={pkgIds} onChange={setPkgIds} />
            {pkgIds.length > 0 && (
              <div className="mt-4 rounded-lg border border-primary/30 bg-secondary/40 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  Proposta a apresentar
                </p>
                <ul className="mt-1 space-y-1 text-sm">
                  {pkgIds.map((pid) => {
                    const p = packages.find((x) => x.id === pid);
                    if (!p) return null;
                    return (
                      <li key={pid} className="flex justify-between gap-3">
                        <span>{p.name}</span>
                        <span className="font-semibold">{formatPrice(p.price_cents)}</span>
                      </li>
                    );
                  })}
                </ul>
                <p className="mt-2 flex justify-between border-t border-border pt-2 font-display font-bold text-primary">
                  <span>Total indicado</span>
                  <span>
                    {formatPrice(
                      pkgIds.reduce(
                        (sum, pid) =>
                          sum + (packages.find((x) => x.id === pid)?.price_cents ?? 0),
                        0,
                      ),
                    )}
                  </span>
                </p>
              </div>
            )}
          </Step>


          <Step
            n={8}
            icon={<Phone className="size-4" />}
            title="Resumo empático da consulta (WhatsApp)"
            hint="Cole a história da consulta e gere a mensagem para enviar ao paciente no dia seguinte, retomando o que foi combinado."
            count={0}
          >
            <ConsultSummaryComposer patient={patient} tasks={patientTasks} />
          </Step>

          <ResultsBack patientId={id} />
        </>
      )}

    </AppShell>
  );
}

function ResultsBack({ patientId }: { patientId: string }) {
  const { data: qs = [] } = useQuestionnaires(patientId);
  const { data: fts = [] } = useFunctionalTests(patientId);

  const answered = qs.filter((q) =>
    ["resultado_recebido", "encaminhado_medico", "revisado", "concluido"].includes(q.status),
  );
  const done = fts.filter((t) =>
    ["resultado_registrado", "encaminhado_medico", "revisado"].includes(t.status),
  );

  if (answered.length === 0 && done.length === 0) return null;

  return (
    <section className="mt-6 rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-base font-bold text-primary">Resultados que voltaram</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        Preenchidos pela enfermagem e devolvidos para a sua leitura.
      </p>
      <div className="mt-3 grid gap-2">
        {answered.map((q) => (
          <div key={q.id} className="rounded-lg border border-border bg-background p-3 text-sm">
            <p className="font-display font-bold text-primary">{q.name}</p>
            {q.expected_result && (
              <p className="mt-1 text-muted-foreground">Esperado: {q.expected_result}</p>
            )}
            {q.result_link && (
              <a
                href={q.result_link}
                target="_blank"
                rel="noreferrer"
                className="mt-1 inline-block text-primary underline"
              >
                Abrir resultado
              </a>
            )}
          </div>
        ))}
        {done.map((t) => (
          <div key={t.id} className="rounded-lg border border-border bg-background p-3 text-sm">
            <p className="font-display font-bold text-primary">{t.name}</p>
            {t.result_text && <p className="mt-1 whitespace-pre-wrap">{t.result_text}</p>}
          </div>
        ))}
      </div>
      <Link
        to="/paciente/$id"
        params={{ id: patientId }}
        className="mt-3 inline-block text-sm text-primary underline"
      >
        Ver ficha completa do paciente
      </Link>
    </section>
  );
}

function Field({

  label,
  value,
  strong,
  icon,
  className,
}: {
  label: string;
  value: string;
  strong?: boolean;
  icon?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={className}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={`mt-0.5 inline-flex items-center gap-1 text-sm ${
          strong ? "font-display font-bold text-primary" : "text-foreground"
        }`}
      >
        {icon}
        {value}
      </p>
    </div>
  );
}

function Tally({ icon, n, label }: { icon: React.ReactNode; n: number; label: string }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 ${
        n > 0
          ? "border-primary/40 bg-secondary text-primary"
          : "border-border text-muted-foreground"
      }`}
    >
      {icon}
      {n} {label}
    </span>
  );
}

function Step({
  n,
  icon,
  title,
  hint,
  count,
  children,
}: {
  n: number;
  icon: React.ReactNode;
  title: string;
  hint: string;
  count: number;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-5 overflow-hidden rounded-xl border-2 border-primary/20 bg-card">
      <header className="flex flex-wrap items-center gap-3 border-b border-border bg-secondary/50 px-4 py-3">
        <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary font-display text-sm font-bold text-primary-foreground">
          {n}
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="flex items-center gap-2 font-display text-base font-bold text-primary">
            {icon}
            {title}
          </h2>
          <p className="text-xs text-muted-foreground">{hint}</p>
        </div>
        <span
          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
            count > 0 ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground"
          }`}
        >
          {count} selecionado(s)
        </span>
      </header>
      <div className="p-4">{children}</div>
    </section>
  );
}

const CAP_FIN_LABEL: Record<Exclude<CapFin, "">, string> = {
  sim: "Sim",
  parcial: "Parcial",
  nao: "Não",
};

function Choice<T extends string>({
  label,
  value,
  onChange,
  options,
}: {
  label: string;
  value: T | "";
  onChange: (v: T | "") => void;
  options: { value: T; label: string }[];
}) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <p className="text-sm font-medium">{label}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <Button
            key={o.value}
            type="button"
            size="sm"
            variant={value === o.value ? "default" : "outline"}
            className="h-8 rounded-full text-xs"
            onClick={() => onChange(value === o.value ? "" : o.value)}
          >
            {o.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

function YesNo({
  label,
  value,
  onChange,
}: {
  label: string;
  value: YN;
  onChange: (v: YN) => void;
}) {
  return (
    <Choice
      label={label}
      value={value}
      onChange={(v) => onChange((v || "") as YN)}
      options={[
        { value: "sim" as const, label: "Sim" },
        { value: "nao" as const, label: "Não" },
      ]}
    />
  );
}
