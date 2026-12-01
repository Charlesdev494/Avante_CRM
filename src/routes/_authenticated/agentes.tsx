import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Bot, Sparkles, Loader2, Copy } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { runAgent } from "@/lib/agents.functions";
import { AgentPreparation } from "@/components/AgentPreparation";
import {
  useAgentRuns,
  useBusinessUnits,
  useContactCheckins,
  useCostItems,
  useFunctionalTests,
  useFunnelEntries,
  useMonthlyGoals,
  usePackageSales,
  usePatients,
  useQuestionnaires,
  useSaveAgentRun,
  type AgentId,
} from "@/lib/data";
import { CADENCE, daysSince } from "@/lib/followup-cadence";
import { monthKey, monthLabel } from "@/lib/finance";

export const Route = createFileRoute("/_authenticated/agentes")({
  component: AgentesPage,
  head: () => ({
    meta: [
      { title: "Agentes de IA | AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Quatro agentes de IA da clínica: vendas e objeções, follow-up, laudos funcionais e gestão de CAC.",
      },
      { property: "og:title", content: "Agentes de IA | AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Vendas, follow-up, laudos e gestão apoiados por agentes de IA na AVANTE Dashboard.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
});

const AGENTS: { id: AgentId; name: string; role: string; sees: string }[] = [
  {
    id: "vendas",
    name: "Agente de vendas",
    role: "Lê cada negociação aberta e sugere a próxima frase conforme a objeção registrada.",
    sees: "Propostas em aberto, valores, objeções e prazo de retorno.",
  },
  {
    id: "followup",
    name: "Agente de follow-up",
    role: "Monta os contatos dos dias 1, 3, 5 e 7 e escreve a mensagem de cada paciente.",
    sees: "Pacientes por dia de cadência e contatos já realizados.",
  },
  {
    id: "clinico",
    name: "Agente de laudos",
    role: "Consolida questionários, testes funcionais e bioimpedância em um relatório único.",
    sees: "Resultados registrados pela enfermagem para o paciente escolhido.",
  },
  {
    id: "gestao",
    name: "Agente de gestão e CAC",
    role: "Compara os números do mês com as metas e aponta o que está fora e por quê.",
    sees: "Funil do mês, custos de marketing e metas por unidade.",
  },
];

function brl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

function AgentesPage() {
  const [tab, setTab] = useState<AgentId | "preparar">("preparar");
  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-display text-2xl font-bold text-primary">Agentes de IA</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Cada agente lê os dados que a equipe já lança no sistema e devolve o próximo passo. Tudo
          que eles respondem fica guardado no histórico.
        </p>
      </header>

      <Tabs value={tab} onValueChange={(v) => setTab(v as AgentId | "preparar")}>
        <TabsList className="mb-4 flex h-auto flex-wrap justify-start gap-1">
          <TabsTrigger value="preparar" className="gap-2">
            <Sparkles className="size-4" />
            Preparar os agentes
          </TabsTrigger>
          {AGENTS.map((a) => (
            <TabsTrigger key={a.id} value={a.id} className="gap-2">
              <Bot className="size-4" />
              {a.name}
            </TabsTrigger>
          ))}
        </TabsList>
        <TabsContent value="preparar">
          <AgentPreparation />
        </TabsContent>
        {AGENTS.map((a) => (
          <TabsContent key={a.id} value={a.id}>
            <AgentPanel agent={a} />
          </TabsContent>
        ))}
      </Tabs>
    </AppShell>
  );
}

function AgentPanel({ agent }: { agent: (typeof AGENTS)[number] }) {
  const run = useServerFn(runAgent);
  const saveRun = useSaveAgentRun();
  const { data: history = [] } = useAgentRuns(agent.id);

  const [focus, setFocus] = useState("");
  const [patientId, setPatientId] = useState("");
  const [busy, setBusy] = useState(false);
  const [answer, setAnswer] = useState("");

  const { data: patients = [] } = usePatients();
  const { data: sales = [] } = usePackageSales();
  const { data: checkins = [] } = useContactCheckins();
  const { data: questionnaires = [] } = useQuestionnaires();
  const { data: tests = [] } = useFunctionalTests();
  const { data: entries = [] } = useFunnelEntries();
  const { data: goals = [] } = useMonthlyGoals();
  const { data: costs = [] } = useCostItems();
  const { data: units = [] } = useBusinessUnits();

  const patientName = (id: string) => patients.find((p) => p.id === id)?.full_name ?? "Paciente";
  const unitName = (id: string | null) => units.find((u) => u.id === id)?.name ?? "Geral";
  const currentMonth = monthKey(new Date());

  const context = useMemo(() => {
    if (agent.id === "vendas") {
      const open = sales.filter((s) => ["proposta", "negociacao", "adiado"].includes(s.status));
      if (open.length === 0) return "";
      return open
        .slice(0, 15)
        .map((s) =>
          [
            `Paciente: ${patientName(s.patient_id)}`,
            `Plano: ${s.package_name}`,
            `Valor: ${s.price_cents ? brl(s.price_cents) : "não informado"}`,
            `Situação: ${s.status}`,
            `Objeção registrada: ${s.objection || "nenhuma"}`,
            `Retorno combinado: ${s.follow_up_date || "sem data"}`,
            `Observações: ${s.notes || "—"}`,
          ].join(" | "),
        )
        .join("\n");
    }

    if (agent.id === "followup") {
      const lines: string[] = [];
      for (const p of patients) {
        if (p.stage === "encerrado") continue;
        const days = daysSince(p.consult_date);
        const step = CADENCE.filter((c) => c.day <= days).at(-1);
        if (!step) continue;
        const done = checkins.some(
          (c) => c.patient_id === p.id && c.day_offset === step.day,
        );
        if (done) continue;
        lines.push(
          [
            `Paciente: ${p.full_name}`,
            `Dias desde a consulta: ${days}`,
            `Etapa pendente: ${step.label} (${step.talkAboutPrice ? "pode falar de valores" : "NÃO falar de valores"})`,
            `Objetivo da etapa: ${step.goal}`,
            `Próximo passo do paciente: ${p.next_step || "não definido"}`,
            `Queixa principal: ${p.main_condition || "não informada"}`,
            `Médico: ${p.doctor_name || "—"}`,
          ].join(" | "),
        );
      }
      return lines.slice(0, 15).join("\n");
    }

    if (agent.id === "clinico") {
      if (!patientId) return "";
      const p = patients.find((x) => x.id === patientId);
      const q = questionnaires.filter((x) => x.patient_id === patientId);
      const t = tests.filter((x) => x.patient_id === patientId);
      return [
        `Paciente: ${p?.full_name ?? "—"}`,
        `Queixa principal: ${p?.main_condition || "não informada"}`,
        `Objetivo do paciente: ${p?.main_goal || "não informado"}`,
        "",
        "Questionários:",
        q.length
          ? q
              .map(
                (x) =>
                  `- ${x.name} | situação: ${x.status} | resultado esperado: ${x.expected_result || "—"} | link: ${x.result_link ? "enviado" : "sem link"}`,
              )
              .join("\n")
          : "- nenhum registrado",
        "",
        "Testes funcionais e bioimpedância:",
        t.length
          ? t
              .map(
                (x) =>
                  `- ${x.name} | situação: ${x.status} | resultado: ${x.result_text || "não registrado"}${x.elapsed_seconds ? ` | tempo: ${x.elapsed_seconds}s` : ""}${x.result_file_path ? " | laudo anexado" : ""}`,
              )
              .join("\n")
          : "- nenhum registrado",
      ].join("\n");
    }

    const monthEntries = entries.filter((e) => monthKey(e.entry_date) === currentMonth);
    const totals = monthEntries.reduce(
      (acc, e) => ({
        leads: acc.leads + e.leads,
        consultas: acc.consultas + e.consultations_particular + e.consultations_unimed,
        indicacoes: acc.indicacoes + e.indications,
        fechados: acc.fechados + e.procedures_closed,
        receita: acc.receita + e.procedure_revenue_cents,
      }),
      { leads: 0, consultas: 0, indicacoes: 0, fechados: 0, receita: 0 },
    );
    const marketing = costs
      .filter((c) => c.active && c.kind === "marketing")
      .reduce((s, c) => s + c.amount_cents, 0);
    const monthGoals = goals.filter((g) => g.month.startsWith(currentMonth));
    return [
      `Mês analisado: ${monthLabel(currentMonth)}`,
      `Leads: ${totals.leads}`,
      `Consultas realizadas: ${totals.consultas}`,
      `Consultas com indicação de procedimento: ${totals.indicacoes}`,
      `Procedimentos fechados: ${totals.fechados}`,
      `Receita de procedimentos: ${brl(totals.receita)}`,
      `Investimento mensal em marketing: ${brl(marketing)}`,
      "",
      "Metas cadastradas:",
      monthGoals.length
        ? monthGoals
            .map(
              (g) =>
                `- ${unitName(g.unit_id)}: ${g.consult_goal} consultas | indicação esperada ${Math.round(g.indication_rate * 100)}% | conversão mínima ${Math.round(g.min_conversion * 100)}% e ideal ${Math.round(g.ideal_conversion * 100)}% | faturamento ${brl(g.revenue_goal_cents)}`,
            )
            .join("\n")
        : "- nenhuma meta cadastrada para este mês",
    ].join("\n");
  }, [agent.id, sales, patients, checkins, questionnaires, tests, entries, goals, costs, units, patientId, currentMonth]);

  const title =
    agent.id === "clinico" && patientId
      ? `Laudo de ${patientName(patientId)}`
      : agent.id === "gestao"
        ? `Gestão · ${monthLabel(currentMonth)}`
        : agent.name;

  async function handleRun() {
    if (!context.trim()) {
      toast.error("Ainda não há dados suficientes para este agente trabalhar.");
      return;
    }
    setBusy(true);
    setAnswer("");
    try {
      const res = await run({ data: { agent: agent.id, context, focus } });
      setAnswer(res.text);
      await saveRun.mutateAsync({
        agent: agent.id,
        subject_kind: agent.id === "clinico" ? "paciente" : "geral",
        subject_id: agent.id === "clinico" ? patientId || null : null,
        title,
        input: { focus },
        output: res.text,
      });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível consultar o agente.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
      <Card>
        <CardHeader>
          <CardTitle className="text-primary">{agent.name}</CardTitle>
          <p className="text-sm text-muted-foreground">{agent.role}</p>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">
            O que ele lê: {agent.sees}
          </p>

          {agent.id === "clinico" && (
            <div className="space-y-1">
              <label className="text-sm font-medium">Paciente</label>
              <Select value={patientId} onValueChange={setPatientId}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha o paciente" />
                </SelectTrigger>
                <SelectContent>
                  {patients.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.full_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-sm font-medium">Foco desta consulta (opcional)</label>
            <Textarea
              value={focus}
              onChange={(e) => setFocus(e.target.value)}
              rows={2}
              placeholder="Ex.: priorize quem está travado no valor"
            />
          </div>

          <div className="flex items-center gap-3">
            <Button onClick={handleRun} disabled={busy}>
              {busy ? <Loader2 className="size-4 animate-spin" /> : <Sparkles className="size-4" />}
              {busy ? "Analisando..." : "Consultar agente"}
            </Button>
            {!context.trim() && (
              <span className="text-xs text-muted-foreground">Sem dados para analisar ainda.</span>
            )}
          </div>

          {answer && (
            <div className="rounded-lg border border-border bg-card p-4">
              <div className="mb-2 flex items-center justify-between">
                <Badge variant="secondary">Resposta do agente</Badge>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    void navigator.clipboard.writeText(answer);
                    toast.success("Texto copiado.");
                  }}
                >
                  <Copy className="size-4" />
                  Copiar
                </Button>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{answer}</p>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base text-primary">Histórico</CardTitle>
          <p className="text-xs text-muted-foreground">
            Últimas análises deste agente, disponíveis para toda a equipe.
          </p>
        </CardHeader>
        <CardContent className="space-y-3">
          {history.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhuma análise registrada ainda.</p>
          )}
          {history.map((h) => (
            <details key={h.id} className="rounded-md border border-border p-3">
              <summary className="cursor-pointer text-sm font-medium text-primary">
                {h.title}
                <span className="ml-2 text-xs font-normal text-muted-foreground">
                  {new Date(h.created_at).toLocaleString("pt-BR")}
                </span>
              </summary>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed">{h.output}</p>
            </details>
          ))}
        </CardContent>
      </Card>
    </div>
  );
}
