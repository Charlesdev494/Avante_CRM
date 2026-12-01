import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { SectionTabs, RESULT_TABS } from "@/components/SectionTabs";
import {
  useBusinessUnits,
  useConsultationPrices,
  useCostItems,
  useCrmLeads,
  useMyUnitScope,
} from "@/lib/data";
import { computeCac, type CacRow } from "@/lib/cac";
import { formatPercent, monthKey, monthLabel, recentMonths } from "@/lib/finance";
import { formatPrice } from "@/lib/packages";
import { Label } from "@/components/ui/label";

const ITABUNA_UNIT_ID = "33333333-3333-4333-8333-333333333333";

export const Route = createFileRoute("/_authenticated/cac")({
  head: () => ({
    meta: [
      { title: "CAC por origem e unidade — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Custo de aquisição por origem, campanha e unidade, com comparação entre pacientes particulares e Unimed.",
      },
      { property: "og:title", content: "CAC por origem e unidade — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Acompanhe investimento, leads, consultas, procedimentos e ROAS por canal.",
      },
    ],
  }),
  component: CacPage,
});

function CacPage() {
  const { data: allLeads = [] } = useCrmLeads();
  const { data: costs = [] } = useCostItems();
  const { data: prices = [] } = useConsultationPrices();
  const { data: allUnits = [] } = useBusinessUnits();
  const scope = useMyUnitScope();

  const showsItabuna = scope.restricted && scope.unitIds.includes(ITABUNA_UNIT_ID);
  const units = useMemo(
    () => (showsItabuna ? allUnits : allUnits.filter((u) => u.id !== ITABUNA_UNIT_ID)),
    [allUnits, showsItabuna],
  );
  const leads = useMemo(
    () => (showsItabuna ? allLeads : allLeads.filter((l) => l.unit_id !== ITABUNA_UNIT_ID)),
    [allLeads, showsItabuna],
  );

  const months = useMemo(() => recentMonths(12), []);
  const [month, setMonth] = useState(monthKey(new Date()));
  const [unitId, setUnitId] = useState<string>("todas");

  const summary = useMemo(
    () =>
      computeCac({
        month,
        leads,
        costs,
        prices,
        units,
        unitId: unitId === "todas" ? null : unitId,
      }),
    [month, leads, costs, prices, units, unitId],
  );

  const { total, bySource, byCampaign, byUnit, byPayer } = summary;
  const particular = byPayer.find((p) => p.payer === "particular")!;
  const unimed = byPayer.find((p) => p.payer === "unimed")!;

  return (
    <AppShell>
      <SectionTabs tabs={RESULT_TABS} />
      <div>
        <h1 className="font-display text-2xl font-extrabold text-primary">CAC por origem</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Custo de aquisição calculado com os leads lançados no CRM, por canal, campanha e unidade,
          comparando pacientes particulares e Unimed.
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

      <div className="mt-5 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi label="Investimento em marketing" value={formatPrice(total.investment)} />
        <Kpi label="CAC por lead" value={formatPrice(Math.round(total.cacLead))} />
        <Kpi label="CAC por consulta" value={formatPrice(Math.round(total.cacConsultation))} />
        <Kpi label="CAC por procedimento" value={formatPrice(Math.round(total.cacProcedure))} />
        <Kpi label="Leads" value={String(total.leads)} />
        <Kpi label="Consultas realizadas" value={String(total.attended)} />
        <Kpi label="Procedimentos fechados" value={String(total.closed)} />
        <Kpi
          label="ROAS"
          value={total.investment > 0 ? `${total.roas.toFixed(2)}x` : "—"}
          hint={`Receita de procedimentos ${formatPrice(total.revenue)}`}
        />
      </div>

      <Section title="Particular x Unimed">
        <div className="grid gap-3 md:grid-cols-2">
          {[particular, unimed].map((row) => (
            <div key={row.key} className="rounded-xl border border-border bg-card p-4">
              <h3 className="font-display font-bold text-primary">{row.label}</h3>
              <dl className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <Line label="Leads" value={String(row.leads)} />
                <Line label="Consultas" value={String(row.attended)} />
                <Line label="Indicações" value={String(row.indicated)} />
                <Line label="Procedimentos" value={String(row.closed)} />
                <Line label="Lead → consulta" value={formatPercent(row.leadToConsultation, 1)} />
                <Line
                  label="Consulta → procedimento"
                  value={formatPercent(row.consultationToProcedure, 1)}
                />
                <Line
                  label="CAC por consulta"
                  value={formatPrice(Math.round(row.cacConsultation))}
                />
                <Line label="Receita de consultas" value={formatPrice(row.consultationRevenue)} />
                <Line label="Receita de procedimentos" value={formatPrice(row.revenue)} />
              </dl>
            </div>
          ))}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          A conversão de procedimento é o indicador principal para comparar a chegada particular com
          a Unimed. Meta desejada: 50% das consultas com indicação convertidas.
        </p>
      </Section>

      <Section title="Por origem">
        <CacTable rows={bySource} empty="Nenhum lead lançado neste mês." />
      </Section>

      <Section title="Por campanha">
        <CacTable rows={byCampaign} empty="Nenhuma campanha registrada neste mês." />
      </Section>

      {unitId === "todas" ? (
        <Section title="Por unidade">
          <CacTable rows={byUnit} empty="Nenhum lead lançado neste mês." />
        </Section>
      ) : null}
    </AppShell>
  );
}

function Kpi({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-xl font-extrabold text-primary">{value}</p>
      {hint ? <p className="mt-1 text-[11px] text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <>
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="text-right font-semibold text-foreground">{value}</dd>
    </>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="font-display text-lg font-bold text-primary">{title}</h2>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function CacTable({ rows, empty }: { rows: CacRow[]; empty: string }) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        {empty}
      </p>
    );
  }
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card">
      <table className="w-full min-w-[860px] text-sm">
        <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
          <tr>
            <th className="px-3 py-2 text-left">Origem</th>
            <th className="px-3 py-2 text-right">Investimento</th>
            <th className="px-3 py-2 text-right">Leads</th>
            <th className="px-3 py-2 text-right">Consultas</th>
            <th className="px-3 py-2 text-right">Procedimentos</th>
            <th className="px-3 py-2 text-right">CAC lead</th>
            <th className="px-3 py-2 text-right">CAC consulta</th>
            <th className="px-3 py-2 text-right">CAC procedimento</th>
            <th className="px-3 py-2 text-right">ROAS</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.key} className="border-t border-border">
              <td className="px-3 py-2 font-semibold text-primary">{r.label}</td>
              <td className="px-3 py-2 text-right">{formatPrice(Math.round(r.investment))}</td>
              <td className="px-3 py-2 text-right">{r.leads}</td>
              <td className="px-3 py-2 text-right">{r.attended}</td>
              <td className="px-3 py-2 text-right">{r.closed}</td>
              <td className="px-3 py-2 text-right">{formatPrice(Math.round(r.cacLead))}</td>
              <td className="px-3 py-2 text-right">{formatPrice(Math.round(r.cacConsultation))}</td>
              <td className="px-3 py-2 text-right">{formatPrice(Math.round(r.cacProcedure))}</td>
              <td className="px-3 py-2 text-right">
                {r.investment > 0 ? `${r.roas.toFixed(2)}x` : "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
