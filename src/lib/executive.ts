import {
  CRM_ATTENDED_STATUSES,
  CRM_CLOSED_STATUSES,
  CRM_INDICATED_STATUSES,
  CRM_SCHEDULED_STATUSES,
  type BusinessUnit,
  type ConsultationPrice,
  type CostItem,
  type CrmLead,
  type CrmLeadStageEvent,
  type CrmLeadStatus,
  type PackageSale,
} from "./data";
import { computeCac } from "./cac";
import { monthKey, monthLabel, sourceLabel } from "./finance";

const div = (a: number, b: number) => (b > 0 ? a / b : 0);

export interface CacPoint {
  month: string;
  label: string;
  total: number;
  [source: string]: number | string;
}

/** Série mensal do CAC total e por canal de origem (valores em centavos). */
export function cacOverTime(input: {
  months: string[];
  leads: CrmLead[];
  costs: CostItem[];
  prices: ConsultationPrice[];
  units: BusinessUnit[];
  unitId?: string | null;
}): { points: CacPoint[]; sources: string[] } {
  const sources = new Set<string>();
  const points = input.months.map((month) => {
    const summary = computeCac({
      month,
      leads: input.leads,
      costs: input.costs,
      prices: input.prices,
      units: input.units,
      unitId: input.unitId ?? null,
    });
    const point: CacPoint = {
      month,
      label: monthLabel(month),
      total: Math.round(summary.total.cacLead),
    };
    for (const row of summary.bySource) {
      sources.add(row.label);
      point[row.label] = Math.round(row.cacLead);
    }
    return point;
  });
  return { points, sources: [...sources] };
}

export interface CacProcedureRow {
  label: string;
  cac: number;
  closed: number;
}

/** CAC por procedimento fechado, quebrado por canal de origem. */
export function cacPerProcedure(input: {
  month: string;
  leads: CrmLead[];
  costs: CostItem[];
  prices: ConsultationPrice[];
  units: BusinessUnit[];
  unitId?: string | null;
}): CacProcedureRow[] {
  const summary = computeCac({ ...input, unitId: input.unitId ?? null });
  return summary.bySource
    .map((r) => ({ label: r.label, cac: Math.round(r.cacProcedure), closed: r.closed }))
    .sort((a, b) => b.cac - a.cac);
}

export interface FunnelStep {
  key: string;
  label: string;
  count: number;
  /** Conversão em relação à etapa anterior. */
  rate: number;
}

export function journeyFunnel(leads: CrmLead[]): FunnelStep[] {
  const has = (l: CrmLead, list: CrmLeadStatus[], flag?: boolean) =>
    Boolean(flag) || list.includes(l.status);

  const total = leads.length;
  const scheduled = leads.filter((l) =>
    Boolean(l.scheduled_date) || CRM_SCHEDULED_STATUSES.includes(l.status),
  ).length;
  const attended = leads.filter((l) => has(l, CRM_ATTENDED_STATUSES, l.attended)).length;
  const indicated = leads.filter((l) =>
    has(l, CRM_INDICATED_STATUSES, l.procedure_indicated),
  ).length;
  const closed = leads.filter((l) => has(l, CRM_CLOSED_STATUSES, l.procedure_closed)).length;

  const steps: [string, string, number, number][] = [
    ["leads", "Leads", total, total],
    ["agendado", "Agendados", scheduled, total],
    ["compareceu", "Compareceram", attended, scheduled],
    ["indicado", "Procedimento indicado", indicated, attended],
    ["fechado", "Procedimento fechado", closed, indicated],
  ];

  return steps.map(([key, label, count, base]) => ({
    key,
    label,
    count,
    rate: div(count, base),
  }));
}

export interface StageDuration {
  status: CrmLeadStatus;
  label: string;
  averageDays: number;
  samples: number;
}

const STATUS_LABELS: Record<string, string> = {
  novo: "Novo",
  em_contato: "Em contato",
  agendado: "Agendado",
  compareceu: "Compareceu",
  faltou: "Faltou",
  procedimento_indicado: "Procedimento indicado",
  procedimento_fechado: "Procedimento fechado",
  procedimento_realizado: "Procedimento realizado",
  em_acompanhamento: "Em acompanhamento",
  perdido: "Perdido",
  sem_resposta: "Sem resposta",
};

export function statusLabel(status: string) {
  return STATUS_LABELS[status] ?? status;
}

/** Tempo médio, em dias, que os leads permanecem em cada etapa. */
export function averageStageDuration(
  events: CrmLeadStageEvent[],
  now = new Date(),
): StageDuration[] {
  const byLead = new Map<string, CrmLeadStageEvent[]>();
  for (const e of events) {
    byLead.set(e.lead_id, [...(byLead.get(e.lead_id) ?? []), e]);
  }

  const totals = new Map<string, { days: number; samples: number }>();
  for (const list of byLead.values()) {
    const sorted = [...list].sort((a, b) => a.created_at.localeCompare(b.created_at));
    sorted.forEach((event, index) => {
      const start = new Date(event.created_at).getTime();
      const nextEvent = sorted[index + 1];
      const end = nextEvent ? new Date(nextEvent.created_at).getTime() : now.getTime();
      const days = Math.max(0, (end - start) / 86_400_000);
      const acc = totals.get(event.to_status) ?? { days: 0, samples: 0 };
      totals.set(event.to_status, { days: acc.days + days, samples: acc.samples + 1 });
    });
  }

  return [...totals.entries()]
    .map(([status, acc]) => ({
      status: status as CrmLeadStatus,
      label: statusLabel(status),
      averageDays: div(acc.days, acc.samples),
      samples: acc.samples,
    }))
    .sort((a, b) => b.averageDays - a.averageDays);
}

export interface LossReason {
  reason: string;
  count: number;
  fromLeads: number;
  fromProposals: number;
}

const LOST_LEAD_STATUSES: CrmLeadStatus[] = ["perdido", "sem_resposta"];

/** Ranking dos motivos de perda, unindo leads perdidos e propostas recusadas/adiadas. */
export function lossReasons(leads: CrmLead[], sales: PackageSale[]): LossReason[] {
  const map = new Map<string, LossReason>();
  const add = (raw: string | null | undefined, origin: "lead" | "proposal") => {
    const reason = (raw ?? "").trim() || "Não informado";
    const current =
      map.get(reason) ?? { reason, count: 0, fromLeads: 0, fromProposals: 0 };
    current.count += 1;
    if (origin === "lead") current.fromLeads += 1;
    else current.fromProposals += 1;
    map.set(reason, current);
  };

  for (const l of leads) {
    if (LOST_LEAD_STATUSES.includes(l.status)) add(l.objection, "lead");
  }
  for (const s of sales) {
    if (s.status === "recusado" || s.status === "adiado") add(s.objection, "proposal");
  }

  return [...map.values()].sort((a, b) => b.count - a.count);
}

export { monthKey, sourceLabel };
