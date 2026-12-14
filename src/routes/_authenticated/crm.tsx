import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Headset, Plus, Send, Trash2, Pencil, UserPlus, UserCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { PatientDialog, type PatientFormState } from "@/components/PatientDialog";
import { OPERATIONAL_SUMMARY_MAX } from "@/lib/domain";
import { AppShell } from "@/components/AppShell";
import {
  useBusinessUnits,
  useMyUnitScope,
  useCrmLeads,
  useCrmHandoffs,
  useDeleteCrmLead,
  useSaveCrmLead,
  useHandoffCrmLead,
  useDemoCrmLeads,
  useCostItems,
  CRM_OWNER_ROLES,
  CRM_ATTENDED_STATUSES,
  CRM_SCHEDULED_STATUSES,
  CRM_INDICATED_STATUSES,
  CRM_CLOSED_STATUSES,

  type CrmOwnerRole,
  type CrmLead,
  type CrmLeadStatus,
} from "@/lib/data";
import { createScreeningLink } from "@/lib/screening.functions";
import {
  SCREENING_DEFAULT_QUESTIONNAIRE,
  screeningUrl,
  screeningWhatsAppMessage,
  whatsappLink,
} from "@/lib/screening";

import { useMyRoles } from "@/lib/auth";
import { formatPrice, parsePrice } from "@/lib/packages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { LeadHistory } from "@/components/LeadHistory";
import { computeLeadCac, summarizeLeadCac } from "@/lib/cac";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/crm")({
  head: () => ({
    meta: [
      { title: "CRM de leads e agendamentos | AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Centro de atendimento ao cliente: registro de leads, agendamento por unidade, transferência entre unidades, fila Unimed e taxa de conversão em procedimentos.",
      },
      { property: "og:title", content: "CRM de leads e agendamentos" },
      {
        property: "og:description",
        content:
          "Acompanhe leads, agendamentos, fila Unimed e conversão particular x convênio em cada unidade.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: CrmPage,
});

const STATUS: { value: CrmLeadStatus; label: string; tone: string }[] = [
  { value: "novo", label: "Novo lead", tone: "bg-muted text-muted-foreground" },
  { value: "em_contato", label: "Em contato", tone: "bg-status-soon-soft text-status-soon" },
  { value: "agendado", label: "Agendado", tone: "bg-primary/10 text-primary" },
  {
    value: "triagem_em_andamento",
    label: "Triagem em andamento",
    tone: "bg-status-soon-soft text-status-soon",
  },
  { value: "compareceu", label: "Atendido", tone: "bg-status-ok-soft text-status-ok" },
  { value: "faltou", label: "Faltou", tone: "bg-status-late-soft text-status-late" },
  {
    value: "procedimento_indicado",
    label: "Procedimento indicado",
    tone: "bg-status-soon-soft text-status-soon",
  },
  {
    value: "procedimento_fechado",
    label: "Procedimento fechado",
    tone: "bg-status-ok-soft text-status-ok",
  },
  {
    value: "procedimento_realizado",
    label: "Procedimento realizado",
    tone: "bg-status-ok-soft text-status-ok",
  },
  {
    value: "em_acompanhamento",
    label: "Em plano de acompanhamento",
    tone: "bg-primary/10 text-primary",
  },
  {
    value: "sem_resposta",
    label: "Parou de responder",
    tone: "bg-muted text-muted-foreground",
  },
  { value: "perdido", label: "Perdido", tone: "bg-status-late-soft text-status-late" },
];

/** Objeções mais comuns registradas pelo centro de atendimento. */
const OBJECTIONS = [
  "Preço",
  "Demora para agendamento",
  "Distância / deslocamento",
  "Vai pensar / falar com a família",
  "Quer pelo convênio",
  "Já faz tratamento em outro lugar",
  "Sem retorno / parou de responder",
  "Outro",
] as const;



const SOURCES = [
  { value: "google", label: "Google" },
  { value: "instagram", label: "Instagram" },
  { value: "indicacao", label: "Indicação" },
  { value: "outros", label: "Outros" },
] as const;

function statusInfo(status: CrmLeadStatus) {
  return STATUS.find((s) => s.value === status) ?? STATUS[0]!;
}

interface FormState {
  id?: string;
  full_name: string;
  whatsapp: string;
  unit_id: string;
  payer: "particular" | "unimed";
  source: (typeof SOURCES)[number]["value"];
  campaign: string;
  utm_source: string;
  utm_campaign: string;
  attendant_label: string;
  owner_label: string;
  status: CrmLeadStatus;
  first_contact_at: string;
  scheduled_date: string;
  unimed_slot_date: string;
  procedure_indicated: boolean;
  procedure_closed: boolean;
  revenue: string;
  notes: string;
  objection: string;
  objection_notes: string;
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

function emptyForm(unitId = ""): FormState {
  return {
    full_name: "",
    whatsapp: "",
    unit_id: unitId,
    payer: "particular",
    source: "google",
    campaign: "",
    utm_source: "",
    utm_campaign: "",
    attendant_label: "Aline",
    owner_label: "",
    status: "novo",
    first_contact_at: today(),
    scheduled_date: "",
    unimed_slot_date: "",
    procedure_indicated: false,
    procedure_closed: false,
    revenue: "",
    notes: "",
    objection: "",
    objection_notes: "",
  };
}

function toForm(l: CrmLead): FormState {
  return {
    id: l.id,
    full_name: l.full_name,
    whatsapp: l.whatsapp ?? l.phone ?? "",
    unit_id: l.unit_id ?? "",
    payer: l.payer,
    source: l.source,
    campaign: l.campaign ?? "",
    utm_source: l.utm_source ?? "",
    utm_campaign: l.utm_campaign ?? "",
    attendant_label: l.attendant_label,
    owner_label: l.owner_label ?? "",
    status: l.status,
    first_contact_at: l.first_contact_at,
    scheduled_date: l.scheduled_date ?? "",
    unimed_slot_date: l.unimed_slot_date ?? "",
    procedure_indicated: l.procedure_indicated,
    procedure_closed: l.procedure_closed,
    revenue: l.procedure_revenue_cents
      ? (l.procedure_revenue_cents / 100).toFixed(2).replace(".", ",")
      : "",
    notes: l.notes ?? "",
    objection: l.objection ?? "",
    objection_notes: l.objection_notes ?? "",
  };
}

function rate(part: number, total: number) {
  if (!total) return "—";
  return `${((part / total) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

const SIM_USERS = [
  { label: "Aline", role: "centro de atendimento" },
  { label: "Geisiele", role: "secretaria" },
  { label: "Jeiseane", role: "acompanhamento pós-atendimento — Divinópolis" },
  { label: "Jeisiane", role: "enfermagem" },
  { label: "Dr. Charles", role: "médico gestor" },
] as const;

/** Sugestões de quem pode assumir o lead (aparecem ao clicar no campo). */
const TEAM_SUGGESTIONS = ["Aline", "Geisiele", "Jeiseane", "Jeisiane", "Dr. Charles"];


const ITABUNA_UNIT_ID = "33333333-3333-4333-8333-333333333333";

function CrmPage() {
  const { data: allLeads = [] } = useCrmLeads();
  const { data: allUnits = [] } = useBusinessUnits();
  const scope = useMyUnitScope();
  // Itabuna opera o CRM dentro da própria unidade: fica fora do painel geral.
  const showsItabuna = scope.restricted && scope.unitIds.includes(ITABUNA_UNIT_ID);
  const units = useMemo(
    () => (showsItabuna ? allUnits : allUnits.filter((u) => u.id !== ITABUNA_UNIT_ID)),
    [allUnits, showsItabuna],
  );
  const leads = useMemo(
    () => (showsItabuna ? allLeads : allLeads.filter((l) => l.unit_id !== ITABUNA_UNIT_ID)),
    [allLeads, showsItabuna],
  );
  const save = useSaveCrmLead();
  const remove = useDeleteCrmLead();
  const handoff = useHandoffCrmLead();
  const demo = useDemoCrmLeads();
  const { data: handoffs = [] } = useCrmHandoffs();
  const { can, roles } = useMyRoles();
  const canEdit =
    can("finance.entry") ||
    can("patients.create") ||
    can("admin.config") ||
    roles.includes("atendimento");
  const isManager = can("admin.config");

  const navigate = useNavigate();
  const [convert, setConvert] = useState<CrmLead | null>(null);
  const [converting, setConverting] = useState<string | null>(null);

  /** Lead vira paciente: reaproveita a ficha se o telefone já existir. */
  async function transformarEmPaciente(l: CrmLead) {
    const fone = digits(l.whatsapp ?? l.phone);
    if (fone.length >= 8) {
      setConverting(l.id);
      try {
        const { data } = await supabase
          .from("patients")
          .select("id, full_name, whatsapp, phone")
          .limit(5000);
        const achado = (data ?? []).find((p) =>
          [p.whatsapp, p.phone].some((t) => {
            const d = digits(t);
            return d.length >= 8 && d.slice(-8) === fone.slice(-8);
          }),
        );
        if (achado) {
          await save.mutateAsync({ id: l.id, full_name: l.full_name, patient_id: achado.id });
          toast.success(`Já existia a ficha de ${achado.full_name} com esse telefone. Lead ligado a ela.`);
          navigate({ to: "/paciente/$id", params: { id: achado.id } });
          return;
        }
      } catch {
        /* segue para o cadastro novo */
      } finally {
        setConverting(null);
      }
    }
    setConvert(l);
  }

  const [simMode, setSimMode] = useState(false);
  const [simUser, setSimUser] = useState("Aline");
  useEffect(() => {
    setSimMode(localStorage.getItem("crm-sim-mode") === "1");
    setSimUser(localStorage.getItem("crm-sim-user") ?? "Aline");
  }, []);
  function toggleSim(on: boolean) {
    setSimMode(on);
    localStorage.setItem("crm-sim-mode", on ? "1" : "0");
  }
  function chooseSimUser(name: string) {
    setSimUser(name);
    localStorage.setItem("crm-sim-user", name);
  }

  const [tab, setTab] = useState<string>("todos");
  const [ownerFilter, setOwnerFilter] = useState("todos");
  const [stageFilter, setStageFilter] = useState<"todas" | CrmLeadStatus>("todas");
  const [form, setForm] = useState<FormState | null>(null);
  const [transfer, setTransfer] = useState<CrmLead | null>(null);
  const [transferUnit, setTransferUnit] = useState("");
  const [transferOwner, setTransferOwner] = useState("Geisiele");
  const [transferRole, setTransferRole] = useState<CrmOwnerRole>("secretaria");
  const [transferPayer, setTransferPayer] = useState<"particular" | "unimed">("particular");
  const [transferDate, setTransferDate] = useState("");
  const [transferNote, setTransferNote] = useState("");

  const unitName = (id: string | null) => units.find((u) => u.id === id)?.name ?? "Sem unidade";
  const divinopolisId = useMemo(
    () => units.find((u) => u.name.toLowerCase().startsWith("divin"))?.id ?? null,
    [units],
  );
  const campinasId = useMemo(
    () => units.find((u) => u.name.toLowerCase().startsWith("campin"))?.id ?? null,
    [units],
  );

  const owners = useMemo(() => {
    const set = new Set<string>();
    leads.forEach((l) => {
      if (l.owner_label) set.add(l.owner_label);
      if (l.attendant_label) set.add(l.attendant_label);
    });
    return [...set].sort();
  }, [leads]);

  const lastHandoff = (leadId: string) => handoffs.find((h) => h.lead_id === leadId) ?? null;

  // Unimed existe apenas em Divinópolis; Campinas atende só particular.
  const unitHasUnimed = (id: string | null) => !!divinopolisId && id === divinopolisId;
  const showUnimedPanel = tab === "todos" || tab === "unimed" || unitHasUnimed(tab);


  const visible = useMemo(() => {
    let rows = leads.filter((l) => !!l.is_demo === simMode);
    if (tab === "unimed") rows = rows.filter((l) => l.payer === "unimed");
    else if (tab !== "todos") rows = rows.filter((l) => l.unit_id === tab);
    if (ownerFilter !== "todos")
      rows = rows.filter((l) => (l.owner_label ?? l.attendant_label) === ownerFilter);
    return rows;
  }, [leads, tab, ownerFilter, simMode]);

  // Base sem o filtro de etapa, para contar quantos leads existem em cada janela.
  const stageCounts = useMemo(() => {
    const map = new Map<string, number>();
    visible.forEach((l) => map.set(l.status, (map.get(l.status) ?? 0) + 1));
    return map;
  }, [visible]);

  const rows = useMemo(
    () => (stageFilter === "todas" ? visible : visible.filter((l) => l.status === stageFilter)),
    [visible, stageFilter],
  );

  // Custo de aquisição: rateia o custo mensal de cada canal entre os leads do mês.
  const { data: costItems = [] } = useCostItems();
  const leadCac = useMemo(() => computeLeadCac(leads, costItems), [leads, costItems]);
  const cacSummary = useMemo(() => summarizeLeadCac(visible, leadCac), [visible, leadCac]);

  const stats = useMemo(() => {
    const build = (rows: CrmLead[]) => {
      const scheduled = rows.filter((l) => CRM_SCHEDULED_STATUSES.includes(l.status)).length;
      const attended = rows.filter((l) => CRM_ATTENDED_STATUSES.includes(l.status)).length;
      const missed = rows.filter((l) => l.status === "faltou").length;
      const indicated = rows.filter(
        (l) => l.procedure_indicated || CRM_INDICATED_STATUSES.includes(l.status),
      ).length;
      const closed = rows.filter(
        (l) => l.procedure_closed || CRM_CLOSED_STATUSES.includes(l.status),
      ).length;
      const done = rows.filter((l) =>
        ["procedimento_realizado", "em_acompanhamento"].includes(l.status),
      ).length;
      const followUp = rows.filter((l) => l.status === "em_acompanhamento").length;
      const revenue = rows.reduce((s, l) => s + (l.procedure_revenue_cents ?? 0), 0);
      return { leads: rows.length, scheduled, attended, missed, indicated, closed, done, followUp, revenue };
    };

    return {
      all: build(visible),
      particular: build(visible.filter((l) => l.payer === "particular")),
      unimed: build(visible.filter((l) => l.payer === "unimed")),
    };
  }, [visible]);

  function updateForm(patch: Partial<FormState>) {
    setForm((f) => (f ? { ...f, ...patch } : f));
  }

  /**
   * Ao entrar em triagem, gera o link do questionário e abre o WhatsApp
   * com a mensagem pronta para a equipe enviar em um clique.
   */
  async function enviarTriagem(lead: CrmLead) {
    try {
      const res = await createScreeningLink({
        data: { leadId: lead.id, questionnaireName: SCREENING_DEFAULT_QUESTIONNAIRE },
      });
      const url = screeningUrl(window.location.origin, res.token);
      const msg = screeningWhatsAppMessage({
        patientName: res.patientName,
        link: url,
        attendantName: lead.attendant_label,
      });
      window.open(whatsappLink(lead.whatsapp ?? lead.phone ?? res.whatsapp, msg), "_blank", "noopener");
      toast.success("Questionário de triagem pronto para envio no WhatsApp.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar o questionário.");
    }
  }


  async function submit() {
    if (!form) return;
    if (!form.full_name.trim()) {
      toast.error("Informe o nome do lead.");
      return;
    }
    await save.mutateAsync({
      ...(form.id ? { id: form.id } : {}),
      full_name: form.full_name.trim(),
      whatsapp: form.whatsapp.trim() || null,
      phone: form.whatsapp.trim() || null,
      unit_id: form.unit_id || null,
      payer: form.payer,
      source: form.source,
      campaign: form.campaign.trim() || null,
      utm_source: form.utm_source.trim() || null,
      utm_campaign: form.utm_campaign.trim() || null,
      attendant_label: form.attendant_label.trim() || (simMode ? simUser : "Aline"),
      ...(form.id ? {} : { is_demo: simMode }),
      owner_label: form.owner_label.trim() || null,
      status: form.status,
      first_contact_at: form.first_contact_at || today(),
      scheduled_date: form.scheduled_date || null,
      unimed_slot_date: form.unimed_slot_date || null,
      attended: CRM_ATTENDED_STATUSES.includes(form.status),
      procedure_indicated:
        form.procedure_indicated || CRM_INDICATED_STATUSES.includes(form.status),
      procedure_closed: form.procedure_closed || CRM_CLOSED_STATUSES.includes(form.status),

      procedure_revenue_cents: parsePrice(form.revenue) ?? 0,
      notes: form.notes.trim() || null,
      objection: form.objection || null,
      objection_notes: form.objection_notes.trim() || null,
    });
    toast.success(form.id ? "Lead atualizado." : "Lead registrado.");
    setForm(null);
  }

  async function confirmTransfer() {
    if (!transfer || !transferUnit) return;
    const goesToDivinopolis = transferUnit === divinopolisId;
    if (goesToDivinopolis && !transferDate) {
      toast.error("Informe a data da consulta ao encaminhar para Divinópolis.");
      return;
    }
    await handoff.mutateAsync({
      lead: transfer,
      to_unit_id: transferUnit,
      to_label: transferOwner.trim() || "Sem responsável",
      to_role: transferRole,
      ...(goesToDivinopolis
        ? {
            payer: transferPayer,
            scheduled_date: transferDate,
            unimed_slot_date: transferPayer === "unimed" ? transferDate : null,
          }
        : {}),
      note: transferNote.trim() || null,
    });
    toast.success(
      goesToDivinopolis
        ? `Consulta gerada em Divinópolis (${transferPayer === "unimed" ? "Unimed" : "Particular"}) com ${transferOwner}.`
        : `Lead encaminhado para ${unitName(transferUnit)}.`,
    );
    setTransfer(null);
  }


  return (
    <AppShell>
      <datalist id="crm-team-suggestions">
        {TEAM_SUGGESTIONS.map((n) => (
          <option key={n} value={n} />
        ))}
      </datalist>

      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-primary">
              <Headset className="size-6" /> CRM — centro de atendimento
            </h1>
            <p className="text-sm text-muted-foreground">
              A atendente registra cada lead, agenda para a unidade, transfere o acompanhamento
              quando necessário e separa os pacientes de convênio. Tudo alimenta a análise de CAC e
              conversão.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {(isManager || simMode) && simMode && (
              <>
                <Button
                  variant="outline"
                  disabled={demo.seed.isPending}
                  onClick={async () => {
                    try {
                      const n = await demo.seed.mutateAsync({
                        campinas: campinasId,
                        divinopolis: divinopolisId,
                      });
                      toast.success(`${n} leads de exemplo criados.`);
                    } catch {
                      toast.error("Não foi possível criar os leads de exemplo.");
                    }
                  }}
                >
                  Gerar leads de exemplo
                </Button>
                <Button
                  variant="outline"
                  disabled={demo.clear.isPending}
                  onClick={async () => {
                    await demo.clear.mutateAsync();
                    toast.success("Leads de exemplo removidos.");
                  }}
                >
                  Limpar exemplos
                </Button>
              </>
            )}
            {canEdit && (
              <Button
                onClick={() =>
                  setForm({
                    ...emptyForm(tab !== "todos" && tab !== "unimed" ? tab : ""),
                    ...(simMode ? { attendant_label: simUser } : {}),
                  })
                }
              >
                <Plus className="size-4" /> Novo lead
              </Button>
            )}
          </div>
        </header>

        <section
          className={`flex flex-wrap items-center gap-3 rounded-xl border p-3 text-sm ${
            simMode ? "border-warning bg-warning/10" : "border-dashed border-border"
          }`}
        >
          <label className="flex items-center gap-2 font-medium text-foreground">
            <input
              type="checkbox"
              className="size-4"
              checked={simMode}
              onChange={(e) => toggleSim(e.target.checked)}
            />
            Modo simulação
          </label>
          {simMode ? (
            <>
              <span className="text-muted-foreground">Estou agindo como</span>
              <select
                className="h-9 rounded-md border border-input bg-background px-3 text-sm"
                value={simUser}
                onChange={(e) => chooseSimUser(e.target.value)}
                aria-label="Pessoa simulada"
              >
                {SIM_USERS.map((u) => (
                  <option key={u.label} value={u.label}>
                    {u.label} — {u.role}
                  </option>
                ))}
              </select>
              <span className="text-muted-foreground">
                Só aparecem leads de treino. Nada aqui entra nos números reais.
              </span>
            </>
          ) : (
            <span className="text-muted-foreground">
              Ligue para treinar o fluxo (Aline, Geisiele, Jeisiane) com leads de exemplo, sem tocar
              nos dados reais.
            </span>
          )}
        </section>

        <div className="flex flex-wrap items-center gap-2">
          <TabButton active={tab === "todos"} onClick={() => setTab("todos")}>
            Todos
          </TabButton>
          {units
            .filter((u) => u.active)
            .map((u) => (
              <TabButton key={u.id} active={tab === u.id} onClick={() => setTab(u.id)}>
                {u.name}
              </TabButton>
            ))}
          <TabButton active={tab === "unimed"} onClick={() => setTab("unimed")}>
            Unimed
          </TabButton>
          <select
            className="ml-auto h-9 rounded-full border border-border bg-card px-3 text-sm"
            value={ownerFilter}
            onChange={(e) => setOwnerFilter(e.target.value)}
            aria-label="Filtrar por responsável"
          >
            <option value="todos">Todos os responsáveis</option>
            {owners.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </select>
        </div>


        <section className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          <Metric label="Leads" value={String(stats.all.leads)} />
          <Metric label="Agendados" value={String(stats.all.scheduled)} />
          <Metric label="Atendidos" value={String(stats.all.attended)} />
          <Metric label="Faltaram" value={String(stats.all.missed)} />
          <Metric label="Procedimento indicado" value={String(stats.all.indicated)} />
          <Metric label="Procedimento fechado" value={String(stats.all.closed)} strong />
          <Metric label="Procedimento realizado" value={String(stats.all.done)} />
          <Metric label="Em plano de acompanhamento" value={String(stats.all.followUp)} />
          <Metric label="Receita de procedimentos" value={formatPrice(stats.all.revenue)} strong />

        </section>

        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="font-bold text-primary">Custo de aquisição (CAC)</h2>
          <p className="text-xs text-muted-foreground">
            Calculado automaticamente: o custo mensal de cada canal cadastrado em Resultados &gt;
            Custos é dividido entre os leads do mesmo mês, unidade, origem e campanha.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-5">
            <Metric
              label="Investimento atribuído"
              value={formatPrice(cacSummary.totalCostCents)}
            />
            <Metric label="CAC por lead" value={formatPrice(cacSummary.cacPerLeadCents)} strong />
            <Metric label="CAC por consulta" value={formatPrice(cacSummary.cacPerConsultCents)} />
            <Metric
              label="CAC por procedimento"
              value={formatPrice(cacSummary.cacPerClosedCents)}
            />
            <Metric
              label="Retorno (ROAS)"
              value={cacSummary.totalCostCents > 0 ? `${cacSummary.roas.toFixed(2)}x` : "—"}
              strong
            />
          </div>
          {cacSummary.totalCostCents === 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Cadastre os custos de marketing por canal (tráfego pago, Google, Instagram) para que o
              CAC apareça em cada lead.
            </p>
          )}
        </section>


        <section className={`grid gap-3 ${showUnimedPanel ? "sm:grid-cols-2" : ""}`}>
          {(
            showUnimedPanel
              ? ([
                  ["Chegada particular", stats.particular],
                  ["Chegada Unimed", stats.unimed],
                ] as const)
              : ([["Chegada particular", stats.particular]] as const)
          ).map(([label, s]) => (
            <article key={label} className="rounded-xl border border-border bg-card p-4">
              <h2 className="font-bold text-primary">{label}</h2>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <Metric label="Leads" value={String(s.leads)} />
                <Metric label="Consultas realizadas" value={String(s.attended)} />
                <Metric label="Lead → consulta" value={rate(s.attended, s.leads)} />
                <Metric label="Consulta → procedimento" value={rate(s.closed, s.attended)} strong />
                <Metric label="Indicações de procedimento" value={String(s.indicated)} />
                <Metric label="Receita" value={formatPrice(s.revenue)} />
              </div>
            </article>
          ))}
        </section>

        {!showUnimedPanel && (
          <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
            Campinas atende somente particular. O convênio Unimed existe apenas em Divinópolis.
          </p>
        )}

        {tab === "unimed" && (
          <p className="rounded-lg border border-dashed border-border p-3 text-sm text-muted-foreground">
            Fila Unimed (somente Divinópolis): use o campo “Data reservada Unimed” para marcar os
            dias específicos de atendimento do convênio.
          </p>
        )}


        <section className="rounded-xl border border-border bg-card p-3">
          <h2 className="text-sm font-bold text-primary">Etapas do funil</h2>
          <p className="text-xs text-muted-foreground">
            Clique em uma etapa para ver somente os leads que estão nela.
          </p>
          <div className="mt-2 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => setStageFilter("todas")}
              className={`rounded-full border px-3 py-1 text-xs transition ${
                stageFilter === "todas"
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-background text-muted-foreground hover:border-primary"
              }`}
            >
              Todas ({visible.length})
            </button>
            {STATUS.map((s) => (
              <button
                key={s.value}
                type="button"
                onClick={() => setStageFilter(s.value)}
                className={`rounded-full border px-3 py-1 text-xs transition ${
                  stageFilter === s.value
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-background text-muted-foreground hover:border-primary"
                }`}
              >
                {s.label} ({stageCounts.get(s.value) ?? 0})
              </button>
            ))}
          </div>
        </section>

        <section className="overflow-x-auto rounded-xl border border-border bg-card">
          <table className="w-full min-w-[900px] text-sm">
            <thead className="bg-muted/50 text-left text-xs uppercase text-muted-foreground">
              <tr>
                <th className="p-3">Lead</th>
                <th className="p-3">Unidade</th>
                <th className="p-3">Tipo</th>
                <th className="p-3">Origem</th>
                <th className="p-3">Atendente / responsável</th>
                <th className="p-3">Agenda</th>
                <th className="p-3">Etapa</th>
                <th className="p-3 text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-muted-foreground">
                    Nenhum lead nesta aba ainda.
                  </td>
                </tr>
              )}
              {rows.map((l) => {
                const info = statusInfo(l.status);
                return (
                  <tr key={l.id} className="border-t border-border align-top">
                    <td className="p-3">
                      <span className="font-medium text-foreground">{l.full_name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {l.whatsapp ?? l.phone ?? "sem contato"} · {l.first_contact_at}
                      </span>
                    </td>
                    <td className="p-3">
                      {unitName(l.unit_id)}
                      {l.transferred_from_unit_id && (
                        <span className="block text-xs text-muted-foreground">
                          transferido de {unitName(l.transferred_from_unit_id)}
                        </span>
                      )}
                    </td>
                    <td className="p-3">{l.payer === "unimed" ? "Unimed" : "Particular"}</td>
                    <td className="p-3">
                      {SOURCES.find((s) => s.value === l.source)?.label ?? l.source}
                      {l.campaign && (
                        <span className="block text-xs text-muted-foreground">{l.campaign}</span>
                      )}
                      {(() => {
                        const c = leadCac.get(l.id);
                        if (!c || c.costCents === 0) return null;
                        return (
                          <span
                            className="mt-1 block text-xs font-medium text-primary"
                            title={`Rateio de: ${c.sources.join(", ")}`}
                          >
                            CAC {formatPrice(c.costCents)}
                          </span>
                        );
                      })()}
                    </td>
                    <td className="p-3">
                      <span className="font-medium text-foreground">
                        {l.owner_label ?? l.attendant_label}
                      </span>
                      <span className="block text-xs text-muted-foreground">
                        {CRM_OWNER_ROLES.find((r) => r.value === l.owner_role)?.label ??
                          "Centro de atendimento"}
                      </span>
                      {(() => {
                        const h = lastHandoff(l.id);
                        return h ? (
                          <span className="block text-xs text-muted-foreground">
                            recebido de {h.from_label ?? "—"} em{" "}
                            {new Date(h.created_at).toLocaleDateString("pt-BR")}
                            {h.note ? ` · ${h.note}` : ""}
                          </span>
                        ) : null;
                      })()}
                    </td>

                    <td className="p-3">
                      {l.scheduled_date ?? "—"}
                      {l.unimed_slot_date && (
                        <span className="block text-xs text-muted-foreground">
                          Unimed: {l.unimed_slot_date}
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${info.tone}`}>
                        {info.label}
                      </span>
                      {canEdit && (
                        <select
                          aria-label={`Mudar etapa de ${l.full_name}`}
                          className="mt-1 block w-full rounded-md border border-input bg-background px-2 py-1 text-xs"
                          value={l.status}
                          onChange={async (e) => {
                            const status = e.target.value as CrmLeadStatus;
                            try {
                              await save.mutateAsync({
                                id: l.id,
                                full_name: l.full_name,

                                status,
                                attended: CRM_ATTENDED_STATUSES.includes(status),
                                procedure_indicated:
                                  l.procedure_indicated || CRM_INDICATED_STATUSES.includes(status),
                                procedure_closed:
                                  l.procedure_closed || CRM_CLOSED_STATUSES.includes(status),
                              });
                              toast.success(`Etapa alterada para ${statusInfo(status).label}.`);
                              if (status === "triagem_em_andamento") await enviarTriagem(l);
                            } catch {
                              toast.error("Não foi possível mudar a etapa.");
                            }
                          }}
                        >
                          {STATUS.map((s) => (
                            <option key={s.value} value={s.value}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      )}
                      {l.objection && (
                        <span className="mt-1 block text-xs text-status-late">
                          Objeção: {l.objection}
                          {l.objection_notes ? ` — ${l.objection_notes}` : ""}
                        </span>
                      )}
                      {l.procedure_revenue_cents > 0 && (
                        <span className="block text-xs text-muted-foreground">
                          {formatPrice(l.procedure_revenue_cents)}
                        </span>
                      )}
                    </td>
                    <td className="p-3">
                      {canEdit && (
                        <div className="flex justify-end gap-1">
                          {l.patient_id ? (
                            <Button variant="outline" size="sm" asChild>
                              <Link to="/paciente/$id" params={{ id: l.patient_id }}>
                                <UserCheck className="size-4" />
                                Ver paciente
                              </Link>
                            </Button>
                          ) : (
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label="Transformar em paciente"
                              disabled={converting === l.id}
                              onClick={() => void transformarEmPaciente(l)}
                            >
                              <UserPlus className="size-4" />
                              Virar paciente
                            </Button>
                          )}
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Editar lead"
                            onClick={() => setForm(toForm(l))}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label="Encaminhar lead"
                            onClick={() => {
                              setTransfer(l);
                              setTransferUnit(l.unit_id ?? divinopolisId ?? "");
                              setTransferOwner(l.owner_label || "Geisiele");
                              setTransferRole(l.owner_role ?? "secretaria");
                              setTransferPayer(l.payer);
                              setTransferDate(l.scheduled_date ?? "");
                              setTransferNote("");
                            }}
                          >
                            <Send className="size-4" />
                            Encaminhar
                          </Button>


                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Excluir lead"
                            className="text-destructive hover:text-destructive"
                            onClick={async () => {
                              try {
                                await remove.mutateAsync(l.id);
                                toast.success("Lead excluído.");
                              } catch {
                                toast.error("Sem permissão para excluir este lead.");
                              }
                            }}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </section>
      </div>

      <Dialog open={!!transfer} onOpenChange={(open) => !open && setTransfer(null)}>
        <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Encaminhar acompanhamento</DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <Field label="Unidade de destino">
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={transferUnit}
                onChange={(e) => setTransferUnit(e.target.value)}
              >
                <option value="">Selecione</option>
                {units
                  .filter((u) => u.active)
                  .map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
              </select>
            </Field>
            <Field label="Quem assume agora">
              <Input
                value={transferOwner}
                list="crm-team-suggestions"
                placeholder="Ex.: Geisiele ou Jeiseane"
                onChange={(e) => setTransferOwner(e.target.value)}
              />
            </Field>

            <Field label="Função de quem assume">
              <select
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={transferRole}
                onChange={(e) => setTransferRole(e.target.value as CrmOwnerRole)}
              >
                {CRM_OWNER_ROLES.map((r) => (
                  <option key={r.value} value={r.value}>
                    {r.label}
                  </option>
                ))}
              </select>
            </Field>
            {transferUnit === divinopolisId && (
              <>
                <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                  Ao encaminhar para Divinópolis a consulta é considerada gerada: informe o tipo de
                  atendimento e a data.
                </p>
                <Field label="Tipo de atendimento">
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={transferPayer}
                    onChange={(e) =>
                      setTransferPayer(e.target.value as "particular" | "unimed")
                    }
                  >
                    <option value="particular">Particular</option>
                    <option value="unimed">Unimed</option>
                  </select>
                </Field>
                <Field label="Data da consulta">
                  <Input
                    type="date"
                    value={transferDate}
                    onChange={(e) => setTransferDate(e.target.value)}
                  />
                </Field>
              </>
            )}
            <Field label="Observação da passagem">
              <Textarea
                rows={2}
                value={transferNote}
                onChange={(e) => setTransferNote(e.target.value)}
              />
            </Field>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setTransfer(null)}>
              Cancelar
            </Button>
            <Button onClick={confirmTransfer} disabled={!transferUnit || handoff.isPending}>
              Encaminhar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {convert && (
        <PatientDialog
          key={convert.id}
          open
          onOpenChange={(o) => !o && setConvert(null)}
          prefill={leadToPatient(convert)}
          onSaved={async (id) => {
            await save.mutateAsync({ id: convert.id, full_name: convert.full_name, patient_id: id });
          }}
        />
      )}

      <Dialog open={!!form} onOpenChange={(open) => !open && setForm(null)}>

        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar lead" : "Novo lead"}</DialogTitle>
          </DialogHeader>
          {form && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="Nome completo">
                <Input
                  value={form.full_name}
                  onChange={(e) => updateForm({ full_name: e.target.value })}
                />
              </Field>
              <Field label="WhatsApp">
                <Input
                  value={form.whatsapp}
                  onChange={(e) => updateForm({ whatsapp: e.target.value })}
                />
              </Field>
              <Field label="Unidade de atendimento">
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={form.unit_id}
                  onChange={(e) =>
                    updateForm({
                      unit_id: e.target.value,
                      ...(unitHasUnimed(e.target.value)
                        ? {}
                        : { payer: "particular" as const, unimed_slot_date: "" }),
                    })
                  }
                >
                  <option value="">Selecione</option>
                  {units
                    .filter((u) => u.active)
                    .map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                </select>
              </Field>
              <Field label="Tipo de atendimento">
                {unitHasUnimed(form.unit_id) ? (
                  <select
                    className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    value={form.payer}
                    onChange={(e) =>
                      updateForm({ payer: e.target.value as "particular" | "unimed" })
                    }
                  >
                    <option value="particular">Particular (desejável)</option>
                    <option value="unimed">Unimed (necessário)</option>
                  </select>
                ) : (
                  <p className="rounded-md border border-dashed border-border px-3 py-2 text-sm text-muted-foreground">
                    Particular — Unimed só está disponível em Divinópolis.
                  </p>
                )}
              </Field>

              <Field label="Origem">
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={form.source}
                  onChange={(e) =>
                    updateForm({ source: e.target.value as FormState["source"] })
                  }
                >
                  {SOURCES.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Campanha">
                <Input
                  value={form.campaign}
                  onChange={(e) => updateForm({ campaign: e.target.value })}
                />
              </Field>
              <Field label="UTM source">
                <Input
                  value={form.utm_source}
                  onChange={(e) => updateForm({ utm_source: e.target.value })}
                />
              </Field>
              <Field label="UTM campaign">
                <Input
                  value={form.utm_campaign}
                  onChange={(e) => updateForm({ utm_campaign: e.target.value })}
                />
              </Field>
              <Field label="Atendente (centro de atendimento)">
                <Input
                  value={form.attendant_label}
                  onChange={(e) => updateForm({ attendant_label: e.target.value })}
                />
              </Field>
              <Field label="Responsável na unidade">
                <Input
                  placeholder="Ex.: Geisiele ou Jeiseane"
                  list="crm-team-suggestions"
                  value={form.owner_label}
                  onChange={(e) => updateForm({ owner_label: e.target.value })}
                />
              </Field>

              <Field label="Primeiro contato">
                <Input
                  type="date"
                  value={form.first_contact_at}
                  onChange={(e) => updateForm({ first_contact_at: e.target.value })}
                />
              </Field>
              <Field label="Data da consulta agendada">
                <Input
                  type="date"
                  value={form.scheduled_date}
                  onChange={(e) => updateForm({ scheduled_date: e.target.value })}
                />
              </Field>
              {form.payer === "unimed" && (
                <Field label="Data reservada Unimed">
                  <Input
                    type="date"
                    value={form.unimed_slot_date}
                    onChange={(e) => updateForm({ unimed_slot_date: e.target.value })}
                  />
                </Field>
              )}
              <Field label="Etapa">
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={form.status}
                  onChange={(e) => updateForm({ status: e.target.value as CrmLeadStatus })}
                >
                  {STATUS.map((s) => (
                    <option key={s.value} value={s.value}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Receita do procedimento (R$)">
                <Input
                  value={form.revenue}
                  onChange={(e) => updateForm({ revenue: e.target.value })}
                />
              </Field>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={form.procedure_indicated}
                  onChange={(e) => updateForm({ procedure_indicated: e.target.checked })}
                />
                Procedimento indicado na consulta
              </label>
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input
                  type="checkbox"
                  checked={form.procedure_closed}
                  onChange={(e) => updateForm({ procedure_closed: e.target.checked })}
                />
                Procedimento fechado
              </label>
              <Field label="Objeção do cliente">
                <select
                  className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={form.objection}
                  onChange={(e) => updateForm({ objection: e.target.value })}
                >
                  <option value="">Sem objeção registrada</option>
                  {OBJECTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Detalhe da objeção">
                <Input
                  placeholder="Ex.: achou caro, quer parcelar em 12x"
                  value={form.objection_notes}
                  onChange={(e) => updateForm({ objection_notes: e.target.value })}
                />
              </Field>
              <div className="sm:col-span-2">
                <Field label="Observações">
                  <Textarea
                    rows={3}
                    value={form.notes}
                    onChange={(e) => updateForm({ notes: e.target.value })}
                  />
                </Field>
              </div>

              {form.id ? (
                <div className="sm:col-span-2 border-t border-border pt-4">
                  <LeadHistory leadId={form.id} />
                </div>
              ) : null}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={save.isPending}>
              Salvar
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function TabButton({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-4 py-1.5 text-sm transition ${
        active
          ? "border-primary bg-primary text-primary-foreground"
          : "border-border bg-card text-muted-foreground hover:border-primary"
      }`}
    >
      {children}
    </button>
  );
}

function Metric({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div className="rounded-lg border border-border bg-background p-3">
      <span className="block text-xs text-muted-foreground">{label}</span>
      <span className={`block ${strong ? "text-lg font-bold text-primary" : "font-medium"}`}>
        {value}
      </span>
    </div>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

const digits = (t: string | null | undefined) => (t ?? "").replace(/\D/g, "");

/** Converte os dados do lead em valores iniciais do cadastro de paciente. */
function leadToPatient(l: CrmLead): Partial<PatientFormState> {
  const source =
    l.source === "indicacao" ? "indicacao_paciente" : l.source === "outros" ? "outro" : l.source;
  const resumo = [l.notes, l.campaign ? `Campanha: ${l.campaign}` : null, "Origem: lead do CRM."]
    .filter(Boolean)
    .join(" · ")
    .slice(0, OPERATIONAL_SUMMARY_MAX);
  return {
    full_name: l.full_name,
    whatsapp: l.whatsapp ?? l.phone ?? "",
    unit_id: l.unit_id ?? "",
    owner_id: l.owner_id ?? "",
    consult_date: l.scheduled_date ?? new Date().toISOString().slice(0, 10),
    next_step: "Realizar a primeira consulta",
    next_step_due: l.scheduled_date ?? "",
    source,
    payment_type: l.payer === "unimed" ? "convenio" : "particular",
    operational_summary: resumo,
  };
}
