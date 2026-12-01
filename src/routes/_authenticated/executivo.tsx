import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { AppShell } from "@/components/AppShell";
import { SectionTabs, RESULT_TABS } from "@/components/SectionTabs";
import { Label } from "@/components/ui/label";
import { useMyRoles } from "@/lib/auth";
import {
  useBusinessUnits,
  useConsultationPrices,
  useCostItems,
  useCrmLeadStageEvents,
  useCrmLeads,
  usePackageSales,
} from "@/lib/data";
import {
  averageStageDuration,
  cacOverTime,
  cacPerProcedure,
  journeyFunnel,
  lossReasons,
} from "@/lib/executive";
import { formatPercent, monthKey, monthLabel, recentMonths } from "@/lib/finance";
import { formatPrice } from "@/lib/packages";

export const Route = createFileRoute("/_authenticated/executivo")({
  head: () => ({
    meta: [
      { title: "Painel executivo — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "CAC por canal e por procedimento, conversão por etapa da jornada, tempo médio em cada etapa e ranking dos motivos de perda.",
      },
      { property: "og:title", content: "Painel executivo — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Visão gerencial de aquisição, conversão e perdas da clínica.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ExecutivePage,
});

const LINE_COLORS = ["#1e3a8a", "#0ea5e9", "#16a34a", "#f59e0b", "#dc2626", "#7c3aed"];

function ExecutivePage() {
  const { can, isLoading: rolesLoading } = useMyRoles();
  const { data: leads = [] } = useCrmLeads();
  const { data: costs = [] } = useCostItems();
  const { data: prices = [] } = useConsultationPrices();
  const { data: units = [] } = useBusinessUnits();
  const { data: sales = [] } = usePackageSales();
  const { data: stageEvents = [] } = useCrmLeadStageEvents();

  const months = useMemo(() => recentMonths(12), []);
  const [month, setMonth] = useState(monthKey(new Date()));
  const [unitId, setUnitId] = useState<string>("todas");
  const unit = unitId === "todas" ? null : unitId;

  const scopedLeads = useMemo(
    () => leads.filter((l) => !unit || l.unit_id === unit),
    [leads, unit],
  );
  const monthLeads = useMemo(
    () => scopedLeads.filter((l) => monthKey(l.first_contact_at) === month),
    [scopedLeads, month],
  );

  const series = useMemo(
    () => cacOverTime({ months, leads, costs, prices, units, unitId: unit }),
    [months, leads, costs, prices, units, unit],
  );
  const perProcedure = useMemo(
    () => cacPerProcedure({ month, leads, costs, prices, units, unitId: unit }),
    [month, leads, costs, prices, units, unit],
  );
  const funnel = useMemo(() => journeyFunnel(monthLeads), [monthLeads]);
  const durations = useMemo(
    () =>
      averageStageDuration(
        stageEvents.filter((e) => !unit || e.unit_id === unit),
      ),
    [stageEvents, unit],
  );
  const losses = useMemo(() => lossReasons(monthLeads, sales), [monthLeads, sales]);

  if (!rolesLoading && !can("executive.view")) {
    return (
      <AppShell>
        <div className="mt-10 rounded-xl border border-dashed border-border p-8 text-center">
          <h1 className="font-display text-xl font-bold text-primary">Acesso restrito</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            O painel executivo é visível apenas para o médico e o administrador.
          </p>
        </div>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <SectionTabs tabs={RESULT_TABS} />
      <div>
        <h1 className="font-display text-2xl font-extrabold text-primary">Painel executivo</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Custo de aquisição ao longo do tempo, conversão da jornada, tempo em cada etapa e os
          motivos de perda mais frequentes.
        </p>
      </div>

      <div className="mt-5 flex flex-wrap gap-4">
        <div>
          <Label htmlFor="mes">Mês</Label>
          <select
            id="mes"
            className="mt-1 h-10 rounded-md border border-border bg-background px-3 text-sm"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
          >
            {months.map((m) => (
              <option key={m} value={m}>
                {monthLabel(m)}
              </option>
            ))}
          </select>
        </div>
        <div>
          <Label htmlFor="unidade">Unidade</Label>
          <select
            id="unidade"
            className="mt-1 h-10 rounded-md border border-border bg-background px-3 text-sm"
            value={unitId}
            onChange={(e) => setUnitId(e.target.value)}
          >
            <option value="todas">Todas as unidades</option>
            {units
              .filter((u) => u.active)
              .map((u) => (
                <option key={u.id} value={u.id}>
                  {u.name}
                </option>
              ))}
          </select>
        </div>
      </div>

      <Card title="CAC total e por canal de origem" hint="Custo por lead, mês a mês.">
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={series.points}>
            <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
            <XAxis dataKey="label" fontSize={11} />
            <YAxis fontSize={11} tickFormatter={(v: number) => formatPrice(v)} />
            <Tooltip formatter={(v: number) => formatPrice(Number(v))} />
            <Legend />
            <Line
              type="monotone"
              dataKey="total"
              name="Total"
              stroke="#1e3a8a"
              strokeWidth={2.5}
              dot={false}
            />
            {series.sources.map((s, i) => (
              <Line
                key={s}
                type="monotone"
                dataKey={s}
                name={s}
                stroke={LINE_COLORS[(i + 1) % LINE_COLORS.length]}
                strokeWidth={1.6}
                dot={false}
              />
            ))}
          </LineChart>
        </ResponsiveContainer>
      </Card>

      <Card
        title="CAC por procedimento fechado"
        hint={`Investimento dividido pelos procedimentos fechados em ${monthLabel(month)}.`}
      >
        {perProcedure.length === 0 ? (
          <Empty>Nenhum lead lançado neste mês.</Empty>
        ) : (
          <ResponsiveContainer width="100%" height={280}>
            <BarChart data={perProcedure}>
              <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
              <XAxis dataKey="label" fontSize={11} />
              <YAxis fontSize={11} tickFormatter={(v: number) => formatPrice(v)} />
              <Tooltip formatter={(v: number) => formatPrice(Number(v))} />
              <Bar dataKey="cac" name="CAC por procedimento" fill="#1e3a8a" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        )}
      </Card>

      <Card title="Conversão por etapa da jornada" hint={monthLabel(month)}>
        <div className="space-y-2">
          {funnel.map((step, index) => {
            const base = funnel[0]?.count ?? 0;
            const width = base > 0 ? (step.count / base) * 100 : 0;
            return (
              <div key={step.key}>
                <div className="flex items-baseline justify-between text-sm">
                  <span className="font-semibold text-primary">{step.label}</span>
                  <span className="text-muted-foreground">
                    {step.count}
                    {index > 0 ? ` · ${formatPercent(step.rate, 1)} da etapa anterior` : null}
                  </span>
                </div>
                <div className="mt-1 h-3 rounded-full bg-secondary">
                  <div
                    className="h-3 rounded-full bg-primary"
                    style={{ width: `${Math.max(width, step.count > 0 ? 4 : 0)}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </Card>

      <Card
        title="Tempo médio em cada etapa"
        hint="Calculado a partir das mudanças de etapa registradas no CRM."
      >
        {durations.length === 0 ? (
          <Empty>Ainda não há histórico suficiente de mudanças de etapa.</Empty>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[420px] text-sm">
              <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Etapa</th>
                  <th className="px-3 py-2 text-right">Tempo médio</th>
                  <th className="px-3 py-2 text-right">Leads</th>
                </tr>
              </thead>
              <tbody>
                {durations.map((d) => (
                  <tr key={d.status} className="border-t border-border">
                    <td className="px-3 py-2 font-semibold text-primary">{d.label}</td>
                    <td className="px-3 py-2 text-right">
                      {d.averageDays.toFixed(1)} {d.averageDays === 1 ? "dia" : "dias"}
                    </td>
                    <td className="px-3 py-2 text-right">{d.samples}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card title="Motivos de perda mais frequentes" hint="Leads perdidos e propostas recusadas ou adiadas.">
        {losses.length === 0 ? (
          <Empty>Nenhuma perda registrada neste mês.</Empty>
        ) : (
          <ol className="space-y-2">
            {losses.map((l, i) => (
              <li
                key={l.reason}
                className="flex items-center justify-between rounded-lg border border-border px-3 py-2 text-sm"
              >
                <span className="font-semibold text-primary">
                  {i + 1}. {l.reason}
                </span>
                <span className="text-muted-foreground">
                  {l.count} · {l.fromLeads} no CRM / {l.fromProposals} em propostas
                </span>
              </li>
            ))}
          </ol>
        )}
      </Card>
    </AppShell>
  );
}

function Card({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="mt-6 rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-lg font-bold text-primary">{title}</h2>
      {hint ? <p className="text-xs text-muted-foreground">{hint}</p> : null}
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}
