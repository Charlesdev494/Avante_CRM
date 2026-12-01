import type {
  BusinessUnit,
  ConsultationPrice,
  CostItem,
  FinancialSettings,
  FunnelEntry,
} from "./data";

export type PayerKind = "particular" | "unimed";

export const LEAD_SOURCES: { value: string; label: string }[] = [
  { value: "google", label: "Google" },
  { value: "instagram", label: "Instagram" },
  { value: "indicacao", label: "Indicação" },
  { value: "outros", label: "Outros" },
];

export function sourceLabel(value: string) {
  return LEAD_SOURCES.find((s) => s.value === value)?.label ?? value;
}

export const COST_KINDS: { value: CostItem["kind"]; label: string; hint: string }[] = [
  { value: "marketing", label: "Marketing", hint: "Valor mensal investido em aquisição." },
  { value: "fixo", label: "Custo fixo", hint: "Valor mensal recorrente da operação." },
  {
    value: "equipamento",
    label: "Equipamento",
    hint: "Valor do bem; entra no mês pela depreciação anual.",
  },
];

/** Mês no formato AAAA-MM. */
export function monthKey(date: Date | string) {
  const d = typeof date === "string" ? new Date(`${date}T12:00:00`) : date;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export function monthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return new Date(y!, (m ?? 1) - 1, 1).toLocaleDateString("pt-BR", {
    month: "long",
    year: "numeric",
  });
}

/** Últimos 12 meses, do mais recente para o mais antigo. */
export function recentMonths(count = 12) {
  const now = new Date();
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    return monthKey(d);
  });
}

export function priceOf(prices: ConsultationPrice[], unitId: string, payer: PayerKind) {
  return prices.find((p) => p.unit_id === unitId && p.payer === payer)?.price_cents ?? 0;
}

export interface UnitBreakdown {
  unitId: string;
  unitName: string;
  leads: number;
  consultations: number;
  consultationsParticular: number;
  consultationsUnimed: number;
  indications: number;
  procedures: number;
  consultationRevenue: number;
  procedureRevenue: number;
  revenue: number;
  creditRevenue: number;
}

export interface OriginBreakdown {
  key: string;
  label: string;
  source: string;
  campaign: string | null;
  leads: number;
  consultations: number;
  indications: number;
  procedures: number;
  revenue: number;
  marketingCost: number;
  cac: number;
  cacProcedure: number;
  roas: number;
  leadToConsultation: number;
  indicationToProcedure: number;
}

export interface FinanceSummary {
  leads: number;
  consultations: number;
  indications: number;
  procedures: number;
  consultationRevenue: number;
  procedureRevenue: number;
  revenue: number;
  creditRevenue: number;
  marketingCost: number;
  fixedCost: number;
  depreciationCost: number;
  taxCost: number;
  cardCost: number;
  totalCost: number;
  netResult: number;
  cac: number;
  cacProcedure: number;
  revenuePerLead: number;
  roas: number;
  leadToConsultation: number;
  consultationToIndication: number;
  indicationToProcedure: number;
  goal: number;
  goalProgress: number;
  goalMissing: number;
  averageTicket: number;
  procedureTicket: number;
  units: UnitBreakdown[];
  sources: OriginBreakdown[];
  campaigns: OriginBreakdown[];
  unimed: { consultations: number; revenue: number; ticket: number };
  particularDivinopolis: { consultations: number; revenue: number; ticket: number };
}

const ratio = (n: number, base: number) => (base > 0 ? n / base : 0);

export function campaignLabel(entry: {
  campaign?: string | null;
  utm_campaign?: string | null;
}) {
  return entry.campaign || entry.utm_campaign || "Sem campanha";
}

/** Lista de campanhas distintas presentes nos lançamentos. */
export function campaignOptions(entries: FunnelEntry[]) {
  const set = new Set<string>();
  for (const e of entries) {
    const name = e.campaign || e.utm_campaign;
    if (name) set.add(name);
  }
  return [...set].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

/** Consolida faturamento, custos, CAC e conversão de um mês (opcionalmente por unidade, origem e campanha). */
export function computeFinance(input: {
  month: string;
  unitId?: string | null;
  source?: string | null;
  campaign?: string | null;
  entries: FunnelEntry[];
  units: BusinessUnit[];
  prices: ConsultationPrice[];
  costs: CostItem[];
  settings: FinancialSettings | null;
}): FinanceSummary {
  const { month, unitId, source, campaign, entries, units, prices, costs, settings } = input;
  const taxRate = Number(settings?.tax_rate ?? 0.15);
  const cardRate = Number(settings?.card_fee_rate ?? 0.025);
  const depRate = Number(settings?.depreciation_rate ?? 0.2);
  const goal = settings?.monthly_goal_cents ?? 15000000;

  const monthEntries = entries.filter((e) => monthKey(e.entry_date) === month);

  const entryRevenue = (e: FunnelEntry) => {
    const particular = e.consultations_particular * priceOf(prices, e.unit_id, "particular");
    const unimed = e.consultations_unimed * priceOf(prices, e.unit_id, "unimed");
    return {
      consultationRevenue: particular + unimed,
      revenue: particular + unimed + e.procedure_revenue_cents,
    };
  };

  const totals = (list: FunnelEntry[]) => {
    let leads = 0,
      consultationsParticular = 0,
      consultationsUnimed = 0,
      indications = 0,
      procedures = 0,
      consultationRevenue = 0,
      procedureRevenue = 0,
      revenue = 0,
      creditRevenue = 0;
    for (const e of list) {
      const r = entryRevenue(e);
      leads += e.leads;
      consultationsParticular += e.consultations_particular;
      consultationsUnimed += e.consultations_unimed;
      indications += e.indications;
      procedures += e.procedures_closed;
      consultationRevenue += r.consultationRevenue;
      procedureRevenue += e.procedure_revenue_cents;
      revenue += r.revenue;
      creditRevenue += e.credit_revenue_cents;
    }
    return {
      leads,
      consultationsParticular,
      consultationsUnimed,
      consultations: consultationsParticular + consultationsUnimed,
      indications,
      procedures,
      consultationRevenue,
      procedureRevenue,
      revenue,
      creditRevenue,
    };
  };

  const allUnits: UnitBreakdown[] = units.map((u) => {
    const t = totals(monthEntries.filter((e) => e.unit_id === u.id));
    return { unitId: u.id, unitName: u.name, ...t };
  });

  const inUnit = (e: FunnelEntry) => !unitId || e.unit_id === unitId;
  const matchesSource = (e: FunnelEntry) => !source || e.source === source;
  const matchesCampaign = (e: FunnelEntry) => !campaign || campaignLabel(e) === campaign;

  const unitScope = monthEntries.filter(inUnit);
  const filtered = unitScope.filter((e) => matchesSource(e) && matchesCampaign(e));

  const t = totals(filtered);
  const {
    leads,
    consultations,
    indications,
    procedures,
    revenue,
    creditRevenue,
    procedureRevenue,
  } = t;

  const totalRevenueAll = allUnits.reduce((s, u) => s + u.revenue, 0);
  const unitRevenue = totals(unitScope).revenue;

  // Custos gerais são rateados pela participação da unidade no faturamento.
  const unitShare = (cost: CostItem) => {
    if (cost.unit_id) return unitId ? (cost.unit_id === unitId ? 1 : 0) : 1;
    if (!unitId) return 1;
    if (totalRevenueAll <= 0) return 1 / Math.max(allUnits.length, 1);
    return unitRevenue / totalRevenueAll;
  };

  /**
   * Rateio do marketing por origem/campanha: um custo marcado com canal ou campanha
   * é atribuído integralmente a ele; os demais são divididos pela participação em leads.
   */
  const originShare = (cost: CostItem, list: FunnelEntry[], base: FunnelEntry[]) => {
    if (cost.source) {
      const costLeads = list
        .filter((e) => e.source === cost.source)
        .reduce((s, e) => s + e.leads, 0);
      const baseLeads = base
        .filter((e) => e.source === cost.source)
        .reduce((s, e) => s + e.leads, 0);
      return baseLeads > 0 ? costLeads / baseLeads : 1;
    }
    const baseLeads = base.reduce((s, e) => s + e.leads, 0);
    const listLeads = list.reduce((s, e) => s + e.leads, 0);
    if (baseLeads <= 0) return list.length === base.length ? 1 : 0;
    return listLeads / baseLeads;
  };

  const active = costs.filter((c) => c.active);
  const marketingItems = active.filter((c) => c.kind === "marketing");
  const marketingCost = marketingItems.reduce(
    (s, c) => s + c.amount_cents * unitShare(c) * originShare(c, filtered, unitScope),
    0,
  );
  const fixedCost = active
    .filter((c) => c.kind === "fixo")
    .reduce((s, c) => s + c.amount_cents * unitShare(c), 0);
  const depreciationCost = active
    .filter((c) => c.kind === "equipamento")
    .reduce(
      (s, c) => s + ((c.amount_cents * Number(c.depreciation_rate ?? depRate)) / 12) * unitShare(c),
      0,
    );

  const taxCost = revenue * taxRate;
  const cardCost = creditRevenue * cardRate;
  const totalCost = marketingCost + fixedCost + depreciationCost + taxCost + cardCost;

  const buildOrigin = (
    key: string,
    label: string,
    originSource: string,
    originCampaign: string | null,
    list: FunnelEntry[],
  ): OriginBreakdown => {
    const o = totals(list);
    const cost = marketingItems.reduce(
      (s, c) => s + c.amount_cents * unitShare(c) * originShare(c, list, unitScope),
      0,
    );
    return {
      key,
      label,
      source: originSource,
      campaign: originCampaign,
      leads: o.leads,
      consultations: o.consultations,
      indications: o.indications,
      procedures: o.procedures,
      revenue: o.revenue,
      marketingCost: cost,
      cac: o.consultations > 0 ? cost / o.consultations : 0,
      cacProcedure: o.procedures > 0 ? cost / o.procedures : 0,
      roas: cost > 0 ? o.revenue / cost : 0,
      leadToConsultation: ratio(o.consultations, o.leads),
      indicationToProcedure: ratio(o.procedures, o.indications),
    };
  };

  const campaignScope = unitScope.filter(matchesCampaign);
  const sources = LEAD_SOURCES.map((s) =>
    buildOrigin(
      s.value,
      s.label,
      s.value,
      null,
      campaignScope.filter((e) => e.source === s.value),
    ),
  ).filter((s) => s.leads > 0 || s.consultations > 0 || s.revenue > 0 || s.marketingCost > 0);

  const sourceScope = unitScope.filter(matchesSource);
  const campaignNames = [...new Set(sourceScope.map((e) => campaignLabel(e)))];
  const campaigns = campaignNames
    .map((name) =>
      buildOrigin(
        name,
        name,
        "",
        name,
        sourceScope.filter((e) => campaignLabel(e) === name),
      ),
    )
    .sort((a, b) => b.revenue - a.revenue);

  const divinopolis = allUnits.find((u) => u.unitName.toLowerCase().startsWith("divin"));
  const divUnitId = divinopolis?.unitId ?? "";
  const unimedRevenue =
    (divinopolis?.consultationsUnimed ?? 0) * priceOf(prices, divUnitId, "unimed");
  const divParticularRevenue =
    (divinopolis?.consultationsParticular ?? 0) * priceOf(prices, divUnitId, "particular");

  return {
    leads,
    consultations,
    indications,
    procedures,
    consultationRevenue: t.consultationRevenue,
    procedureRevenue,
    revenue,
    creditRevenue,
    marketingCost,
    fixedCost,
    depreciationCost,
    taxCost,
    cardCost,
    totalCost,
    netResult: revenue - totalCost,
    cac: consultations > 0 ? marketingCost / consultations : 0,
    cacProcedure: procedures > 0 ? marketingCost / procedures : 0,
    revenuePerLead: leads > 0 ? revenue / leads : 0,
    roas: marketingCost > 0 ? revenue / marketingCost : 0,
    leadToConsultation: ratio(consultations, leads),
    consultationToIndication: ratio(indications, consultations),
    indicationToProcedure: ratio(procedures, indications),
    goal,
    goalProgress: ratio(revenue, goal),
    goalMissing: Math.max(goal - revenue, 0),
    averageTicket: consultations > 0 ? revenue / consultations : 0,
    procedureTicket: procedures > 0 ? procedureRevenue / procedures : 0,
    units: allUnits,
    sources,
    campaigns,
    unimed: {
      consultations: divinopolis?.consultationsUnimed ?? 0,
      revenue: unimedRevenue,
      ticket: divinopolis?.consultationsUnimed ? unimedRevenue / divinopolis.consultationsUnimed : 0,
    },
    particularDivinopolis: {
      consultations: divinopolis?.consultationsParticular ?? 0,
      revenue: divParticularRevenue,
      ticket: divinopolis?.consultationsParticular
        ? divParticularRevenue / divinopolis.consultationsParticular
        : 0,
    },
  };
}


export function formatPercent(value: number, digits = 0) {
  return `${(value * 100).toFixed(digits)}%`;
}

/** Cor de acordo com a meta de conversão desejada. */
export function goalTone(value: number, target: number) {
  if (value >= target) return "text-status-ok";
  if (value >= target * 0.8) return "text-status-soon";
  return "text-status-late";
}
