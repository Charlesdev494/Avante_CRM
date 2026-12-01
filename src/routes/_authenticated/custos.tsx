import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  BadgePercent,
  Calculator,
  CircleDollarSign,
  Plus,
  Target,
  Trash2,
  TrendingUp,
  Upload,
  Users,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SectionTabs, RESULT_TABS } from "@/components/SectionTabs";
import {
  useBusinessUnits,
  useConsultationPrices,
  useCostItems,
  useDeleteCostItem,
  useDeleteFunnelEntry,
  useFinancialSettings,
  useFunnelEntries,
  useImportFunnelEntries,
  useSaveConsultationPrice,
  useSaveBusinessUnit,
  useSaveCostItem,
  useSaveFinancialSettings,
  useSaveFunnelEntry,
  type CostItem,
} from "@/lib/data";
import { formatPrice, parsePrice } from "@/lib/packages";
import { formatDate } from "@/lib/domain";
import {
  campaignLabel,
  campaignOptions,
  COST_KINDS,
  computeFinance,
  formatPercent,
  goalTone,
  LEAD_SOURCES,
  monthKey,
  monthLabel,
  priceOf,
  recentMonths,
  sourceLabel,
} from "@/lib/finance";
import { useMyRoles } from "@/lib/auth";
import {
  LEAD_CSV_TEMPLATE,
  LEAD_CSV_TEMPLATE_EXCEL,
  parseLeadCsv,
  type ImportRow,
} from "@/lib/lead-import";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export const Route = createFileRoute("/_authenticated/custos")({
  head: () => ({
    meta: [
      { title: "Custos e CAC — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Centro de controle de custos da clínica da dor: CAC por unidade, funil de leads a procedimentos, custos de marketing, fixos, depreciação, impostos e meta mensal de faturamento.",
      },
      { property: "og:title", content: "Custos e CAC — AVANTE Dashboard" },
      {
        property: "og:description",
        content:
          "Lance leads, consultas e procedimentos por unidade e acompanhe CAC, conversão e resultado líquido do mês.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Custos,
});

const emptyEntry = {
  id: "",
  entry_date: new Date().toISOString().slice(0, 10),
  unit_id: "",
  source: "google",
  campaign: "",
  utm_source: "",
  utm_medium: "",
  utm_campaign: "",
  utm_content: "",
  leads: 0,
  consultations_particular: 0,
  consultations_unimed: 0,
  indications: 0,
  procedures_closed: 0,
  procedure_revenue: "",
  credit_revenue: "",
  notes: "",
};

function Card({
  label,
  value,
  hint,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  hint?: string;
  icon: typeof Users;
  tone?: string;
}) {
  return (
    <div className="rounded-xl border bg-card p-4 shadow-sm">
      <div className="flex items-center gap-2 text-muted-foreground">
        <Icon className="size-4" />
        <span className="text-xs font-medium uppercase tracking-wide">{label}</span>
      </div>
      <p className={`mt-2 font-display text-2xl font-extrabold ${tone ?? "text-primary"}`}>
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Custos() {
  const { can } = useMyRoles();
  const canManage = can("finance.manage");

  const { data: units = [] } = useBusinessUnits();
  const { data: prices = [] } = useConsultationPrices();
  const { data: costs = [] } = useCostItems();
  const { data: entries = [] } = useFunnelEntries();
  const { data: settings = null } = useFinancialSettings();

  const saveEntry = useSaveFunnelEntry();
  const importEntries = useImportFunnelEntries();
  const deleteEntry = useDeleteFunnelEntry();
  const saveCost = useSaveCostItem();
  const deleteCost = useDeleteCostItem();
  const savePrice = useSaveConsultationPrice();
  const saveUnit = useSaveBusinessUnit();
  const [newUnit, setNewUnit] = useState({ name: "", city: "" });

  const saveSettings = useSaveFinancialSettings();

  const months = useMemo(() => recentMonths(12), []);
  const [month, setMonth] = useState(monthKey(new Date()));
  const [unitFilter, setUnitFilter] = useState<string>("all");
  const [sourceFilter, setSourceFilter] = useState<string>("all");
  const [campaignFilter, setCampaignFilter] = useState<string>("all");

  const [form, setForm] = useState(emptyEntry);
  const [entryOpen, setEntryOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [importUnit, setImportUnit] = useState<string>("auto");
  const [preview, setPreview] = useState<{
    rows: ImportRow[];
    totalLines: number;
    ignored: { line: number; reason: string }[];
    fileName: string;
  } | null>(null);
  const [costForm, setCostForm] = useState<Partial<CostItem> & { amount?: string }>({});
  const [costOpen, setCostOpen] = useState(false);

  const summary = useMemo(
    () =>
      computeFinance({
        month,
        unitId: unitFilter === "all" ? null : unitFilter,
        source: sourceFilter === "all" ? null : sourceFilter,
        campaign: campaignFilter === "all" ? null : campaignFilter,
        entries,
        units,
        prices,
        costs,
        settings,
      }),
    [month, unitFilter, sourceFilter, campaignFilter, entries, units, prices, costs, settings],
  );

  const conversionGoal = Number(settings?.conversion_goal ?? 0.5);
  const monthEntries = entries.filter(
    (e) =>
      monthKey(e.entry_date) === month &&
      (unitFilter === "all" || e.unit_id === unitFilter) &&
      (sourceFilter === "all" || e.source === sourceFilter) &&
      (campaignFilter === "all" || campaignLabel(e) === campaignFilter),
  );
  const campaignList = useMemo(
    () => campaignOptions(entries.filter((e) => monthKey(e.entry_date) === month)),
    [entries, month],
  );
  const unitName = (id: string) => units.find((u) => u.id === id)?.name ?? "—";

  function openNewEntry() {
    setForm({ ...emptyEntry, unit_id: units[0]?.id ?? "" });
    setEntryOpen(true);
  }

  async function submitEntry() {
    if (!form.unit_id) {
      toast.error("Escolha a unidade.");
      return;
    }
    try {
      await saveEntry.mutateAsync({
        ...(form.id ? { id: form.id } : {}),
        entry_date: form.entry_date,
        unit_id: form.unit_id,
        source: form.source,
        campaign: form.campaign || null,
        utm_source: form.utm_source || null,
        utm_medium: form.utm_medium || null,
        utm_campaign: form.utm_campaign || null,
        utm_content: form.utm_content || null,
        leads: Number(form.leads) || 0,
        consultations_particular: Number(form.consultations_particular) || 0,
        consultations_unimed: Number(form.consultations_unimed) || 0,
        indications: Number(form.indications) || 0,
        procedures_closed: Number(form.procedures_closed) || 0,
        procedure_revenue_cents: parsePrice(form.procedure_revenue) ?? 0,
        credit_revenue_cents: parsePrice(form.credit_revenue) ?? 0,
        notes: form.notes || null,
      });
      toast.success("Lançamento salvo");
      setEntryOpen(false);
    } catch (e) {
      toast.error("Não foi possível salvar", { description: (e as Error).message });
    }
  }

  async function handleImportFile(file: File) {
    const text = await file.text();
    const result = parseLeadCsv(text, units, importUnit === "auto" ? undefined : importUnit);
    setPreview({ ...result, fileName: file.name });
    if (result.rows.length === 0) {
      toast.error("Nenhuma linha aproveitável no arquivo", {
        description: "Confira se há colunas de data e base (Campinas/Divinópolis).",
      });
    }
  }

  async function confirmImport() {
    if (!preview || preview.rows.length === 0) return;
    try {
      const rows = preview.rows.map(({ unitName: _unitName, ...r }) => r);
      await importEntries.mutateAsync(rows);
      toast.success(`${rows.length} lançamentos importados`);
      setImportOpen(false);
      setPreview(null);
    } catch (e) {
      toast.error("Não foi possível importar", { description: (e as Error).message });
    }
  }

  function downloadTemplate(variant: "csv" | "excel" = "csv") {
    const content = variant === "excel" ? LEAD_CSV_TEMPLATE_EXCEL : LEAD_CSV_TEMPLATE;
    const url = URL.createObjectURL(new Blob([content], { type: "text/csv;charset=utf-8" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = variant === "excel" ? "modelo-leads-excel.csv" : "modelo-leads.csv";
    a.click();
    URL.revokeObjectURL(url);
  }

  async function submitCost() {
    if (!costForm.name) {
      toast.error("Informe o nome do custo.");
      return;
    }
    try {
      await saveCost.mutateAsync({
        ...(costForm.id ? { id: costForm.id } : {}),
        name: costForm.name,
        kind: costForm.kind ?? "fixo",
        amount_cents: parsePrice(costForm.amount ?? "") ?? costForm.amount_cents ?? 0,
        unit_id: costForm.unit_id ?? null,
        source: (costForm.kind ?? "fixo") === "marketing" ? (costForm.source ?? null) : null,
        notes: costForm.notes ?? null,
        active: costForm.active ?? true,
      });
      toast.success("Custo salvo");
      setCostOpen(false);
      setCostForm({});
    } catch (e) {
      toast.error("Não foi possível salvar", { description: (e as Error).message });
    }
  }

  const funnelSteps = [
    { label: "Leads", value: summary.leads, rate: null as number | null },
    { label: "Consultas", value: summary.consultations, rate: summary.leadToConsultation },
    {
      label: "Com indicação de procedimento",
      value: summary.indications,
      rate: summary.consultationToIndication,
    },
    {
      label: "Procedimentos fechados",
      value: summary.procedures,
      rate: summary.indicationToProcedure,
    },
  ];

  return (
    <AppShell>
      <SectionTabs tabs={RESULT_TABS} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-primary">Custos e CAC</h1>
          <p className="text-sm text-muted-foreground">
            Do lead ao procedimento: custo de aquisição, conversão e quanto falta para a meta.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Select value={month} onValueChange={setMonth}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {months.map((m) => (
                <SelectItem key={m} value={m}>
                  {monthLabel(m)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={unitFilter} onValueChange={setUnitFilter}>
            <SelectTrigger className="w-44">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as unidades</SelectItem>
              {units.map((u) => (
                <SelectItem key={u.id} value={u.id}>
                  {u.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={sourceFilter} onValueChange={setSourceFilter}>
            <SelectTrigger className="w-40">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todos os canais</SelectItem>
              {LEAD_SOURCES.map((s) => (
                <SelectItem key={s.value} value={s.value}>
                  {s.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={campaignFilter} onValueChange={setCampaignFilter}>
            <SelectTrigger className="w-48">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">Todas as campanhas</SelectItem>
              {campaignList.map((c) => (
                <SelectItem key={c} value={c}>
                  {c}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => setImportOpen(true)}>
            <Upload className="mr-2 size-4" /> Importar CSV
          </Button>
          <Button onClick={openNewEntry}>
            <Plus className="mr-2 size-4" /> Lançar números
          </Button>
        </div>
      </div>

      <Tabs defaultValue="painel" className="mt-6">
        <TabsList>
          <TabsTrigger value="painel">Painel</TabsTrigger>
          <TabsTrigger value="lancamentos">Lançamentos</TabsTrigger>
          <TabsTrigger value="custos">Custos e metas</TabsTrigger>
        </TabsList>

        <TabsContent value="painel" className="space-y-6">
          <div className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  Faturamento bruto de {monthLabel(month)}
                </p>
                <p className="font-display text-3xl font-extrabold text-primary">
                  {formatPrice(summary.revenue)}
                </p>
              </div>
              <p className="text-sm text-muted-foreground">
                Meta {formatPrice(summary.goal)} · faltam {formatPrice(summary.goalMissing)}
                {summary.procedureTicket > 0
                  ? ` (≈ ${Math.ceil(summary.goalMissing / summary.procedureTicket)} procedimentos no ticket atual)`
                  : ""}
              </p>
            </div>
            <Progress value={Math.min(summary.goalProgress * 100, 100)} className="mt-3" />
            <p className="mt-1 text-xs text-muted-foreground">
              {formatPercent(summary.goalProgress, 1)} da meta alcançada
            </p>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Card
              label="CAC por consulta"
              value={formatPrice(summary.cac)}
              hint={`${formatPrice(summary.marketingCost)} de marketing ÷ ${summary.consultations} consultas`}
              icon={Users}
            />
            <Card
              label="CAC por procedimento"
              value={formatPrice(summary.cacProcedure)}
              hint={`${summary.procedures} procedimentos fechados`}
              icon={Target}
            />
            <Card
              label="Custo total do mês"
              value={formatPrice(summary.totalCost)}
              hint="Marketing + fixos + depreciação + impostos + cartão"
              icon={CircleDollarSign}
            />
            <Card
              label="Resultado líquido"
              value={formatPrice(summary.netResult)}
              tone={summary.netResult >= 0 ? "text-status-ok" : "text-status-late"}
              hint={`Retorno sobre marketing: ${summary.roas.toFixed(2)}x`}
              icon={TrendingUp}
            />
          </div>

          <div className="grid gap-4 lg:grid-cols-2">
            <section className="rounded-xl border bg-card p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold text-primary">Funil do mês</h2>
              <div className="mt-3 space-y-3">
                {funnelSteps.map((s) => (
                  <div key={s.label} className="flex items-center justify-between gap-3">
                    <span className="text-sm text-muted-foreground">{s.label}</span>
                    <span className="flex items-baseline gap-2">
                      <span className="font-display text-xl font-bold text-primary">{s.value}</span>
                      {s.rate != null ? (
                        <span className="text-xs text-muted-foreground">
                          {formatPercent(s.rate, 1)}
                        </span>
                      ) : null}
                    </span>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-lg bg-muted p-3 text-sm">
                Conversão de indicação em procedimento:{" "}
                <strong className={goalTone(summary.indicationToProcedure, conversionGoal)}>
                  {formatPercent(summary.indicationToProcedure, 1)}
                </strong>{" "}
                <span className="text-muted-foreground">
                  (meta {formatPercent(conversionGoal)})
                </span>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">
                Valor médio gerado por lead: {formatPrice(summary.revenuePerLead)}
              </p>
            </section>

            <section className="rounded-xl border bg-card p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold text-primary">Composição dos custos</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {[
                  ["Marketing", summary.marketingCost],
                  ["Custos fixos", summary.fixedCost],
                  ["Depreciação de equipamentos", summary.depreciationCost],
                  [
                    `Impostos (${formatPercent(Number(settings?.tax_rate ?? 0.15), 0)})`,
                    summary.taxCost,
                  ],
                  [
                    `Taxa de cartão (${formatPercent(Number(settings?.card_fee_rate ?? 0.025), 1)} do crédito)`,
                    summary.cardCost,
                  ],
                ].map(([label, value]) => (
                  <li key={label as string} className="flex justify-between gap-3">
                    <span className="text-muted-foreground">{label}</span>
                    <span className="font-medium text-foreground">
                      {formatPrice(value as number)}
                    </span>
                  </li>
                ))}
                <li className="flex justify-between gap-3 border-t pt-2 font-semibold">
                  <span>Total</span>
                  <span>{formatPrice(summary.totalCost)}</span>
                </li>
              </ul>
            </section>
          </div>

          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold text-primary">
              CAC e conversão por origem
            </h2>
            <p className="text-xs text-muted-foreground">
              {unitFilter === "all" ? "Todas as bases" : unitName(unitFilter)} · {monthLabel(month)}
            </p>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              {summary.sources.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Lance leads com origem (Google, Instagram, indicação) para ver o CAC de cada
                  canal.
                </p>
              ) : null}
              {summary.sources.map((o) => (
                <div key={`card-${o.key}`} className="rounded-lg border p-4">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    CAC {o.label}
                  </p>
                  <p className="font-display text-2xl font-extrabold text-primary">
                    {formatPrice(o.cac)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    por consulta · {formatPrice(o.cacProcedure)} por procedimento
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Investimento {formatPrice(o.marketingCost)} · {o.leads} leads ·{" "}
                    {o.consultations} consultas · ROAS {o.roas.toFixed(2)}x
                  </p>
                </div>
              ))}
            </div>

            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead>
                  <tr className="text-left text-xs uppercase tracking-wide text-muted-foreground">
                    <th className="py-2">Origem</th>
                    <th className="py-2">Leads</th>
                    <th className="py-2">Consultas</th>
                    <th className="py-2">Procedimentos</th>
                    <th className="py-2">Marketing</th>
                    <th className="py-2">CAC / consulta</th>
                    <th className="py-2">CAC / procedimento</th>
                    <th className="py-2">Conversão</th>
                    <th className="py-2">Receita</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {[
                    ...summary.sources,
                    ...summary.campaigns.map((c) => ({ ...c, key: `c-${c.key}` })),
                  ].length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-4 text-muted-foreground">
                        Nenhum lançamento com origem neste mês.
                      </td>
                    </tr>
                  ) : null}
                  {summary.sources.map((o) => (
                    <tr key={o.key}>
                      <td className="py-2 font-medium text-primary">{o.label}</td>
                      <td className="py-2">{o.leads}</td>
                      <td className="py-2">{o.consultations}</td>
                      <td className="py-2">{o.procedures}</td>
                      <td className="py-2">{formatPrice(o.marketingCost)}</td>
                      <td className="py-2">{formatPrice(o.cac)}</td>
                      <td className="py-2">{formatPrice(o.cacProcedure)}</td>
                      <td className={`py-2 ${goalTone(o.indicationToProcedure, conversionGoal)}`}>
                        {formatPercent(o.indicationToProcedure, 1)}
                      </td>
                      <td className="py-2">{formatPrice(o.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {summary.campaigns.length > 0 ? (
              <div className="mt-5">
                <h3 className="font-semibold text-primary">Por campanha</h3>
                <ul className="mt-2 divide-y rounded-lg border">
                  {summary.campaigns.map((c) => (
                    <li key={c.key} className="flex flex-wrap justify-between gap-2 px-3 py-2">
                      <span className="text-sm font-medium">{c.label}</span>
                      <span className="text-xs text-muted-foreground">
                        {c.leads} leads · {c.consultations} consultas · {c.procedures} procedimentos
                        · CAC {formatPrice(c.cac)} · ROAS {c.roas.toFixed(2)}x ·{" "}
                        {formatPrice(c.revenue)}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold text-primary">Comparativo por unidade</h2>
            <div className="mt-3 grid gap-4 md:grid-cols-2">
              {summary.units.map((u) => {
                const particularRevenue =
                  u.consultationsParticular * priceOf(prices, u.unitId, "particular");
                const unimedRevenue = u.consultationsUnimed * priceOf(prices, u.unitId, "unimed");
                return (
                  <div key={u.unitId} className="rounded-lg border p-4">
                    <p className="font-semibold text-primary">{u.unitName}</p>
                    <p className="mt-1 font-display text-2xl font-extrabold text-primary">
                      {formatPrice(u.revenue)}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {u.leads} leads · {u.consultations} consultas · {u.procedures} procedimentos
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Ticket médio por consulta:{" "}
                      {formatPrice(u.consultations ? u.revenue / u.consultations : 0)}
                    </p>
                    <div className="mt-3 grid gap-2 sm:grid-cols-2">
                      <div className="rounded-lg bg-muted p-3">
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Particular
                        </p>
                        <p className="font-display text-lg font-bold text-primary">
                          {formatPrice(particularRevenue)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {u.consultationsParticular} consultas
                        </p>
                      </div>
                      <div className="rounded-lg bg-muted p-3">
                        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                          Convênio
                        </p>
                        <p className="font-display text-lg font-bold text-primary">
                          {formatPrice(unimedRevenue)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {u.consultationsUnimed} consultas
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        </TabsContent>

        <TabsContent value="lancamentos" className="space-y-3">
          {monthEntries.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Nenhum lançamento em {monthLabel(month)}. Use “Lançar números” para começar.
            </p>
          ) : null}
          {monthEntries.map((e) => (
            <div
              key={e.id}
              className="grid gap-2 rounded-xl border bg-card p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
            >
              <div className="min-w-0">
                <p className="font-semibold text-primary">
                  {formatDate(e.entry_date)} · {unitName(e.unit_id)} · {sourceLabel(e.source)} ·{" "}
                  {campaignLabel(e)}
                </p>
                {e.utm_source || e.utm_medium || e.utm_campaign || e.utm_content ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    {[
                      e.utm_source && `utm_source=${e.utm_source}`,
                      e.utm_medium && `utm_medium=${e.utm_medium}`,
                      e.utm_campaign && `utm_campaign=${e.utm_campaign}`,
                      e.utm_content && `utm_content=${e.utm_content}`,
                    ]
                      .filter(Boolean)
                      .join(" · ")}
                  </p>
                ) : null}
                <p className="mt-1 text-sm text-muted-foreground">
                  {e.leads} leads · {e.consultations_particular} particular ·{" "}
                  {e.consultations_unimed} Unimed · {e.indications} com indicação ·{" "}
                  {e.procedures_closed} procedimentos · {formatPrice(e.procedure_revenue_cents)} em
                  procedimentos
                </p>
                {e.notes ? <p className="mt-1 text-xs text-muted-foreground">{e.notes}</p> : null}
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setForm({
                      id: e.id,
                      entry_date: e.entry_date,
                      unit_id: e.unit_id,
                      source: e.source,
                      campaign: e.campaign ?? "",
                      utm_source: e.utm_source ?? "",
                      utm_medium: e.utm_medium ?? "",
                      utm_campaign: e.utm_campaign ?? "",
                      utm_content: e.utm_content ?? "",
                      leads: e.leads,
                      consultations_particular: e.consultations_particular,
                      consultations_unimed: e.consultations_unimed,
                      indications: e.indications,
                      procedures_closed: e.procedures_closed,
                      procedure_revenue: String(e.procedure_revenue_cents / 100),
                      credit_revenue: String(e.credit_revenue_cents / 100),
                      notes: e.notes ?? "",
                    });
                    setEntryOpen(true);
                  }}
                >
                  Editar
                </Button>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => void deleteEntry.mutateAsync(e.id)}
                  aria-label="Excluir lançamento"
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          ))}
        </TabsContent>

        <TabsContent value="custos" className="space-y-6">
          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-primary">Custos cadastrados</h2>
              {canManage ? (
                <Dialog open={costOpen} onOpenChange={setCostOpen}>
                  <DialogTrigger asChild>
                    <Button size="sm" onClick={() => setCostForm({ kind: "fixo" })}>
                      <Plus className="mr-2 size-4" /> Novo custo
                    </Button>
                  </DialogTrigger>
                  <DialogContent className="sm:max-w-md">
                    <DialogHeader>
                      <DialogTitle>{costForm.id ? "Editar custo" : "Novo custo"}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-3">
                      <div className="space-y-1">
                        <Label>Nome</Label>
                        <Input
                          value={costForm.name ?? ""}
                          onChange={(ev) => setCostForm({ ...costForm, name: ev.target.value })}
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Tipo</Label>
                        <Select
                          value={costForm.kind ?? "fixo"}
                          onValueChange={(v) =>
                            setCostForm({ ...costForm, kind: v as CostItem["kind"] })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {COST_KINDS.map((k) => (
                              <SelectItem key={k.value} value={k.value}>
                                {k.label}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <p className="text-xs text-muted-foreground">
                          {COST_KINDS.find((k) => k.value === (costForm.kind ?? "fixo"))?.hint}
                        </p>
                      </div>
                      <div className="space-y-1">
                        <Label>Valor</Label>
                        <Input
                          value={
                            costForm.amount ??
                            (costForm.amount_cents ? String(costForm.amount_cents / 100) : "")
                          }
                          onChange={(ev) => setCostForm({ ...costForm, amount: ev.target.value })}
                          placeholder="3000,00"
                        />
                      </div>
                      <div className="space-y-1">
                        <Label>Unidade</Label>
                        <Select
                          value={costForm.unit_id ?? "geral"}
                          onValueChange={(v) =>
                            setCostForm({ ...costForm, unit_id: v === "geral" ? null : v })
                          }
                        >
                          <SelectTrigger>
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="geral">Geral (rateado)</SelectItem>
                            {units.map((u) => (
                              <SelectItem key={u.id} value={u.id}>
                                {u.name}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      {(costForm.kind ?? "fixo") === "marketing" ? (
                        <div className="space-y-1">
                          <Label>Canal deste investimento</Label>
                          <Select
                            value={costForm.source ?? "todos"}
                            onValueChange={(v) =>
                              setCostForm({ ...costForm, source: v === "todos" ? null : v })
                            }
                          >
                            <SelectTrigger>
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="todos">Todos os canais (rateado)</SelectItem>
                              {LEAD_SOURCES.map((s) => (
                                <SelectItem key={s.value} value={s.value}>
                                  {s.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </div>
                      ) : null}
                    </div>
                    <DialogFooter>
                      <Button onClick={() => void submitCost()}>Salvar</Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>
              ) : null}
            </div>

            {COST_KINDS.map((kind) => {
              const list = costs.filter((c) => c.kind === kind.value);
              if (list.length === 0) return null;
              const total = list.reduce(
                (s, c) =>
                  s +
                  (kind.value === "equipamento"
                    ? (c.amount_cents * Number(c.depreciation_rate)) / 12
                    : c.amount_cents),
                0,
              );
              return (
                <div key={kind.value} className="mt-5">
                  <div className="flex items-baseline justify-between">
                    <h3 className="font-semibold text-primary">{kind.label}</h3>
                    <span className="text-sm text-muted-foreground">
                      {formatPrice(total)} / mês
                    </span>
                  </div>
                  <ul className="mt-2 divide-y rounded-lg border">
                    {list.map((c) => (
                      <li key={c.id} className="flex items-center justify-between gap-3 px-3 py-2">
                        <div className="min-w-0">
                          <p className="truncate text-sm font-medium">{c.name}</p>
                          <p className="text-xs text-muted-foreground">
                            {formatPrice(c.amount_cents)}
                            {kind.value === "equipamento"
                              ? ` · depreciação ${formatPercent(Number(c.depreciation_rate))} ao ano = ${formatPrice((c.amount_cents * Number(c.depreciation_rate)) / 12)}/mês`
                              : ""}
                            {c.unit_id ? ` · ${unitName(c.unit_id)}` : " · geral"}
                            {c.source ? ` · ${sourceLabel(c.source)}` : ""}
                          </p>
                        </div>
                        {canManage ? (
                          <div className="flex shrink-0 gap-1">
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => {
                                setCostForm({ ...c, amount: String(c.amount_cents / 100) });
                                setCostOpen(true);
                              }}
                            >
                              Editar
                            </Button>
                            <Button
                              variant="ghost"
                              size="sm"
                              aria-label="Excluir custo"
                              onClick={() => void deleteCost.mutateAsync(c.id)}
                            >
                              <Trash2 className="size-4" />
                            </Button>
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </section>
          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold text-primary">Unidades</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Cada unidade tem seus próprios custos, valores de consulta e indicadores. Novos
              consultórios podem ser cadastrados aqui.
            </p>
            <ul className="mt-3 divide-y rounded-lg border">
              {units.map((u) => (
                <li
                  key={u.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-3 py-2"
                >
                  <div>
                    <p className="text-sm font-medium text-primary">{u.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {u.city ?? "Cidade não informada"} · {u.active ? "ativa" : "inativa"}
                    </p>
                  </div>
                  {canManage ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() =>
                        void saveUnit
                          .mutateAsync({ id: u.id, name: u.name, city: u.city, active: !u.active })
                          .then(() =>
                            toast.success(u.active ? "Unidade desativada" : "Unidade ativada"),
                          )
                      }
                    >
                      {u.active ? "Desativar" : "Ativar"}
                    </Button>
                  ) : null}
                </li>
              ))}
            </ul>
            {canManage ? (
              <div className="mt-3 flex flex-wrap items-end gap-2">
                <div className="space-y-1">
                  <Label>Nova unidade</Label>
                  <Input
                    className="w-48"
                    placeholder="Nome"
                    value={newUnit.name}
                    onChange={(ev) => setNewUnit({ ...newUnit, name: ev.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label>Cidade</Label>
                  <Input
                    className="w-48"
                    placeholder="Cidade"
                    value={newUnit.city}
                    onChange={(ev) => setNewUnit({ ...newUnit, city: ev.target.value })}
                  />
                </div>
                <Button
                  onClick={() => {
                    if (!newUnit.name.trim()) {
                      toast.error("Informe o nome da unidade.");
                      return;
                    }
                    void saveUnit
                      .mutateAsync({
                        name: newUnit.name.trim(),
                        city: newUnit.city.trim() || null,
                        sort_order: units.length + 1,
                      })
                      .then(() => {
                        setNewUnit({ name: "", city: "" });
                        toast.success("Unidade criada. Defina os valores de consulta e os custos.");
                      })
                      .catch((e: Error) =>
                        toast.error("Não foi possível criar", { description: e.message }),
                      );
                  }}
                >
                  Adicionar unidade
                </Button>
              </div>
            ) : null}
          </section>

          <section className="rounded-xl border bg-card p-5 shadow-sm">
            <h2 className="font-display text-lg font-bold text-primary">Valores de consulta</h2>
            <ul className="mt-3 divide-y rounded-lg border">
              {prices.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 px-3 py-2">
                  <span className="text-sm">
                    {unitName(p.unit_id)} · {p.payer === "unimed" ? "Unimed" : "Particular"}
                  </span>
                  {canManage ? (
                    <Input
                      className="w-32"
                      defaultValue={String(p.price_cents / 100)}
                      onBlur={(ev) => {
                        const cents = parsePrice(ev.target.value);
                        if (cents != null && cents !== p.price_cents) {
                          void savePrice.mutateAsync({ id: p.id, price_cents: cents });
                        }
                      }}
                    />
                  ) : (
                    <span className="text-sm font-medium">{formatPrice(p.price_cents)}</span>
                  )}
                </li>
              ))}
            </ul>
          </section>

          {settings && canManage ? (
            <section className="rounded-xl border bg-card p-5 shadow-sm">
              <h2 className="font-display text-lg font-bold text-primary">Metas e percentuais</h2>
              <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
                <div className="space-y-1">
                  <Label>Meta bruta mensal</Label>
                  <Input
                    defaultValue={String(settings.monthly_goal_cents / 100)}
                    onBlur={(ev) => {
                      const cents = parsePrice(ev.target.value);
                      if (cents != null)
                        void saveSettings.mutateAsync({
                          id: settings.id,
                          monthly_goal_cents: cents,
                        });
                    }}
                  />
                </div>
                {(
                  [
                    ["tax_rate", "Imposto (%)"],
                    ["card_fee_rate", "Taxa de cartão (%)"],
                    ["conversion_goal", "Meta de conversão (%)"],
                  ] as const
                ).map(([field, label]) => (
                  <div key={field} className="space-y-1">
                    <Label>{label}</Label>
                    <Input
                      defaultValue={String(Number(settings[field]) * 100)}
                      onBlur={(ev) => {
                        const num = Number(ev.target.value.replace(",", "."));
                        if (Number.isFinite(num))
                          void saveSettings.mutateAsync({ id: settings.id, [field]: num / 100 });
                      }}
                    />
                  </div>
                ))}
              </div>
              <p className="mt-2 flex items-center gap-2 text-xs text-muted-foreground">
                <BadgePercent className="size-3.5" /> Os percentuais são aplicados no cálculo do mês
                assim que você sai do campo.
              </p>
            </section>
          ) : null}
        </TabsContent>
      </Tabs>

      <Dialog
        open={importOpen}
        onOpenChange={(o) => {
          setImportOpen(o);
          if (!o) setPreview(null);
        }}
      >
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Upload className="size-4" /> Importar leads por CSV
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-3">
            <p className="text-sm text-muted-foreground">
              Uma linha por lead. O arquivo pode trazer data, base (Campinas ou Divinópolis), canal,
              campanha, utm_source, utm_medium, utm_campaign, utm_content e, se quiser, consulta,
              pagamento (particular/Unimed), indicação, procedimento, valor e crédito.
            </p>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1">
                <Label>Base quando o arquivo não informar</Label>
                <Select value={importUnit} onValueChange={setImportUnit}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="auto">Somente a base do arquivo</SelectItem>
                    {units.map((u) => (
                      <SelectItem key={u.id} value={u.id}>
                        {u.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label>Arquivo CSV</Label>
                <Input
                  type="file"
                  accept=".csv,text/csv"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) void handleImportFile(file);
                  }}
                />
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button variant="ghost" size="sm" onClick={() => downloadTemplate("csv")}>
                Exportar modelo atualizado (CSV)
              </Button>
              <Button variant="ghost" size="sm" onClick={() => downloadTemplate("excel")}>
                Exportar modelo para Excel (;)
              </Button>
            </div>
            <p className="text-xs text-muted-foreground">
              O modelo já vem com as colunas de campanha e UTM e com exemplos de Campinas e
              Divinópolis (particular e Unimed).
            </p>

            {preview ? (
              <div className="rounded-lg border p-3">
                <p className="text-sm font-medium text-primary">
                  {preview.fileName}: {preview.totalLines} linhas lidas · {preview.rows.length}{" "}
                  lançamentos a criar
                  {preview.ignored.length > 0 ? ` · ${preview.ignored.length} ignoradas` : ""}
                </p>
                {preview.ignored.length > 0 ? (
                  <p className="mt-1 text-xs text-status-late">
                    Linhas ignoradas:{" "}
                    {preview.ignored
                      .slice(0, 5)
                      .map((i) => `${i.line} (${i.reason})`)
                      .join(", ")}
                    {preview.ignored.length > 5 ? "…" : ""}
                  </p>
                ) : null}
                <ul className="mt-2 max-h-56 space-y-1 overflow-y-auto text-xs">
                  {preview.rows.slice(0, 30).map((r, i) => (
                    <li key={i} className="flex flex-wrap justify-between gap-2 border-b pb-1">
                      <span className="font-medium">
                        {formatDate(r.entry_date)} · {r.unitName} · {sourceLabel(r.source)} ·{" "}
                        {r.campaign ?? "Sem campanha"}
                      </span>
                      <span className="text-muted-foreground">
                        {r.leads} leads · {r.consultations_particular + r.consultations_unimed}{" "}
                        consultas · {r.procedures_closed} procedimentos
                      </span>
                    </li>
                  ))}
                </ul>
                {preview.rows.length > 30 ? (
                  <p className="mt-1 text-xs text-muted-foreground">
                    Mostrando os 30 primeiros de {preview.rows.length}.
                  </p>
                ) : null}
              </div>
            ) : null}
          </div>
          <DialogFooter>
            <Button
              onClick={() => void confirmImport()}
              disabled={!preview || preview.rows.length === 0 || importEntries.isPending}
            >
              Importar {preview?.rows.length ? `${preview.rows.length} lançamentos` : ""}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={entryOpen} onOpenChange={setEntryOpen}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Calculator className="size-4" />
              {form.id ? "Editar lançamento" : "Lançar números do dia"}
            </DialogTitle>
          </DialogHeader>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Data</Label>
              <Input
                type="date"
                value={form.entry_date}
                onChange={(e) => setForm({ ...form, entry_date: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Unidade</Label>
              <Select value={form.unit_id} onValueChange={(v) => setForm({ ...form, unit_id: v })}>
                <SelectTrigger>
                  <SelectValue placeholder="Escolha" />
                </SelectTrigger>
                <SelectContent>
                  {units.map((u) => (
                    <SelectItem key={u.id} value={u.id}>
                      {u.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Origem dos leads</Label>
              <Select value={form.source} onValueChange={(v) => setForm({ ...form, source: v })}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {LEAD_SOURCES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label>Campanha</Label>
              <Input
                value={form.campaign}
                placeholder="Ex.: Dor lombar - setembro"
                onChange={(e) => setForm({ ...form, campaign: e.target.value })}
              />
            </div>
            {(
              [
                ["utm_source", "utm_source"],
                ["utm_medium", "utm_medium"],
                ["utm_campaign", "utm_campaign"],
                ["utm_content", "utm_content"],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="space-y-1">
                <Label>{label}</Label>
                <Input
                  value={form[field]}
                  onChange={(e) => setForm({ ...form, [field]: e.target.value })}
                />
              </div>
            ))}
            {(
              [
                ["leads", "Leads que entraram em contato"],
                ["consultations_particular", "Consultas particulares"],
                ["consultations_unimed", "Consultas Unimed"],
                ["indications", "Consultas com indicação de procedimento"],
                ["procedures_closed", "Procedimentos fechados"],
              ] as const
            ).map(([field, label]) => (
              <div key={field} className="space-y-1">
                <Label>{label}</Label>
                <Input
                  type="number"
                  min={0}
                  value={String(form[field])}
                  onChange={(e) => setForm({ ...form, [field]: Number(e.target.value) })}
                />
              </div>
            ))}
            <div className="space-y-1">
              <Label>Receita dos procedimentos</Label>
              <Input
                value={form.procedure_revenue}
                placeholder="0,00"
                onChange={(e) => setForm({ ...form, procedure_revenue: e.target.value })}
              />
            </div>
            <div className="space-y-1">
              <Label>Parte recebida no crédito</Label>
              <Input
                value={form.credit_revenue}
                placeholder="0,00"
                onChange={(e) => setForm({ ...form, credit_revenue: e.target.value })}
              />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Observações</Label>
              <Textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>
          </div>
          <DialogFooter>
            <Button onClick={() => void submitEntry()}>Salvar lançamento</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
