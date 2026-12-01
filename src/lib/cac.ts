import {
  CRM_ATTENDED_STATUSES,
  CRM_CLOSED_STATUSES,
  CRM_INDICATED_STATUSES,
  CRM_SCHEDULED_STATUSES,
  type BusinessUnit,
  type ConsultationPrice,
  type CostItem,
  type CrmLead,
} from "./data";
import { monthKey, priceOf, sourceLabel, type PayerKind } from "./finance";


export interface CacRow {
  key: string;
  label: string;
  leads: number;
  scheduled: number;
  attended: number;
  indicated: number;
  closed: number;
  revenue: number;
  investment: number;
  cacLead: number;
  cacConsultation: number;
  cacProcedure: number;
  roas: number;
  leadToConsultation: number;
  consultationToProcedure: number;
}

export interface PayerRow extends CacRow {
  payer: PayerKind;
  consultationRevenue: number;
}

export interface CacSummary {
  total: CacRow;
  bySource: CacRow[];
  byCampaign: CacRow[];
  byUnit: CacRow[];
  byPayer: PayerRow[];
}

const div = (a: number, b: number) => (b > 0 ? a / b : 0);

function isAttended(l: CrmLead) {
  return l.attended || CRM_ATTENDED_STATUSES.includes(l.status);
}

function isScheduled(l: CrmLead) {
  return Boolean(l.scheduled_date) || CRM_SCHEDULED_STATUSES.includes(l.status);
}

function isIndicated(l: CrmLead) {
  return l.procedure_indicated || CRM_INDICATED_STATUSES.includes(l.status);
}

function isClosed(l: CrmLead) {
  return l.procedure_closed || CRM_CLOSED_STATUSES.includes(l.status);
}

export function leadCampaign(l: CrmLead) {
  return l.campaign || l.utm_campaign || "Sem campanha";
}

function buildRow(key: string, label: string, rows: CrmLead[], investment: number): CacRow {
  const leads = rows.length;
  const scheduled = rows.filter(isScheduled).length;
  const attended = rows.filter(isAttended).length;
  const indicated = rows.filter(isIndicated).length;
  const closed = rows.filter(isClosed).length;
  const revenue = rows.reduce((s, l) => s + (l.procedure_revenue_cents ?? 0), 0);
  return {
    key,
    label,
    leads,
    scheduled,
    attended,
    indicated,
    closed,
    revenue,
    investment,
    cacLead: div(investment, leads),
    cacConsultation: div(investment, attended),
    cacProcedure: div(investment, closed),
    roas: div(revenue, investment),
    leadToConsultation: div(attended, leads),
    consultationToProcedure: div(closed, attended),
  };
}

/**
 * CAC calculado a partir dos leads reais do CRM.
 * Custos de marketing com origem/campanha definidas são atribuídos diretamente;
 * os demais são rateados pela participação de leads.
 */
export function computeCac(input: {
  month: string;
  leads: CrmLead[];
  costs: CostItem[];
  prices: ConsultationPrice[];
  units: BusinessUnit[];
  unitId?: string | null;
}): CacSummary {
  const { month, prices, units, unitId } = input;

  const leads = input.leads.filter(
    (l) =>
      monthKey(l.first_contact_at) === month && (!unitId || l.unit_id === unitId),
  );

  const marketing = input.costs.filter(
    (c) => c.active && c.kind === "marketing" && (!unitId || !c.unit_id || c.unit_id === unitId),
  );
  const totalInvestment = marketing.reduce((s, c) => s + c.amount_cents, 0);

  const share = (rows: CrmLead[], match: (c: CostItem) => boolean) => {
    let value = 0;
    for (const c of marketing) {
      if (match(c)) {
        value += c.amount_cents;
        continue;
      }
      const targeted = Boolean(c.source) || Boolean(c.campaign);
      if (!targeted) value += c.amount_cents * div(rows.length, leads.length);
    }
    return value;
  };

  const groupBy = <T extends string>(
    pick: (l: CrmLead) => T,
    label: (key: T) => string,
    match: (key: T, c: CostItem) => boolean,
  ) => {
    const map = new Map<T, CrmLead[]>();
    for (const l of leads) {
      const k = pick(l);
      map.set(k, [...(map.get(k) ?? []), l]);
    }
    return [...map.entries()]
      .map(([k, rows]) => buildRow(k, label(k), rows, share(rows, (c) => match(k, c))))
      .sort((a, b) => b.leads - a.leads);
  };

  const bySource = groupBy(
    (l) => l.source,
    (k) => sourceLabel(k),
    (k, c) => c.source === k,
  );

  const byCampaign = groupBy(
    (l) => leadCampaign(l) as string,
    (k) => k,
    (k, c) => (c.campaign ?? "") === k,
  );

  const byUnit = groupBy(
    (l) => l.unit_id ?? "sem",
    (k) => units.find((u) => u.id === k)?.name ?? "Sem unidade",
    (k, c) => c.unit_id === k && !c.source && !c.campaign,
  );

  const byPayer: PayerRow[] = (["particular", "unimed"] as PayerKind[]).map((payer) => {
    const rows = leads.filter((l) => l.payer === payer);
    const base = buildRow(payer, payer === "unimed" ? "Unimed" : "Particular", rows, share(rows, () => false));
    const consultationRevenue = rows
      .filter(isAttended)
      .reduce((s, l) => s + (l.unit_id ? priceOf(prices, l.unit_id, payer) : 0), 0);
    return { ...base, payer, consultationRevenue };
  });

  return {
    total: buildRow("total", "Total", leads, totalInvestment),
    bySource,
    byCampaign,
    byUnit,
    byPayer,
  };
}

/* ------------------------------------------------------------------ *
 * CAC por lead: rateio automático do custo mensal de cada canal.
 * Um custo sem unidade vale para todas as unidades; sem origem vale
 * para todos os canais; sem campanha vale para todas as campanhas.
 * ------------------------------------------------------------------ */

export interface LeadCac {
  /** Custo de aquisição rateado para o lead, em centavos. */
  costCents: number;
  /** Nomes dos custos/canais que compõem o valor. */
  sources: string[];
}

export interface LeadCacSummary {
  totalCostCents: number;
  leads: number;
  attended: number;
  closed: number;
  revenueCents: number;
  cacPerLeadCents: number;
  cacPerConsultCents: number;
  cacPerClosedCents: number;
  roas: number;
}

function leadMonth(date: string) {
  return (date ?? "").slice(0, 7);
}

function costMatchesLead(item: CostItem, lead: CrmLead) {
  if (item.unit_id && item.unit_id !== lead.unit_id) return false;
  if (item.source && item.source !== lead.source) return false;
  if (item.campaign && item.campaign.trim() !== (lead.campaign ?? "").trim()) return false;
  return true;
}

/** Rateia os custos mensais de marketing entre os leads e devolve o CAC de cada um. */
export function computeLeadCac(leads: CrmLead[], costItems: CostItem[]): Map<string, LeadCac> {
  const result = new Map<string, LeadCac>();
  for (const lead of leads) result.set(lead.id, { costCents: 0, sources: [] });

  const marketing = costItems.filter((c) => c.active && c.kind === "marketing");
  if (marketing.length === 0) return result;

  const byMonth = new Map<string, CrmLead[]>();
  for (const lead of leads) {
    const key = leadMonth(lead.first_contact_at);
    const list = byMonth.get(key);
    if (list) list.push(lead);
    else byMonth.set(key, [lead]);
  }

  for (const monthLeads of byMonth.values()) {
    for (const item of marketing) {
      const scoped = monthLeads.filter((l) => costMatchesLead(item, l));
      if (scoped.length === 0) continue;
      const share = Math.round(item.amount_cents / scoped.length);
      for (const lead of scoped) {
        const entry = result.get(lead.id);
        if (!entry) continue;
        entry.costCents += share;
        entry.sources.push(item.name);
      }
    }
  }

  return result;
}

/** Consolida o CAC de um conjunto de leads já filtrado na tela. */
export function summarizeLeadCac(leads: CrmLead[], cac: Map<string, LeadCac>): LeadCacSummary {
  let totalCostCents = 0;
  let attended = 0;
  let closed = 0;
  let revenueCents = 0;

  for (const lead of leads) {
    totalCostCents += cac.get(lead.id)?.costCents ?? 0;
    if (lead.attended) attended += 1;
    if (lead.procedure_closed) closed += 1;
    revenueCents += lead.procedure_revenue_cents ?? 0;
  }

  const div = (value: number, by: number) => (by > 0 ? Math.round(value / by) : 0);

  return {
    totalCostCents,
    leads: leads.length,
    attended,
    closed,
    revenueCents,
    cacPerLeadCents: div(totalCostCents, leads.length),
    cacPerConsultCents: div(totalCostCents, attended),
    cacPerClosedCents: div(totalCostCents, closed),
    roas: totalCostCents > 0 ? revenueCents / totalCostCents : 0,
  };
}
