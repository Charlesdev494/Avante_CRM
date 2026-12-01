import type { BusinessUnit, FinancialSettings, TreatmentPackage } from "./data";

export interface PlanComponent {
  label: string;
  qty: number;
  unit_cost_cents: number;
}

export interface PlanEconomics {
  price: number;
  directCost: number;
  creditCost: number;
  revisionCost: number;
  componentsCost: number;
  extraCost: number;
  taxes: number;
  commission: number;
  doctorCommission: number;
  therapyCommission: number;
  operationalCost: number;
  operationalHours: number;
  hourlyRate: number;
  cardFee: number;
  contribution: number;
  margin: number;
  installment: number;
  installments: number;
  targetMargin: number;
  meetsTarget: boolean;
}

export function planComponents(pkg: Pick<TreatmentPackage, "components">): PlanComponent[] {
  const raw = pkg.components;
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((c): c is PlanComponent => !!c && typeof c === "object")
    .map((c) => ({
      label: String(c.label ?? ""),
      qty: Number(c.qty ?? 0) || 0,
      unit_cost_cents: Number(c.unit_cost_cents ?? 0) || 0,
    }));
}

/**
 * Calcula custo direto, encargos e margem final de um plano.
 * Impostos e taxa de cartão vêm das configurações financeiras da clínica.
 */
export function planEconomics(
  pkg: TreatmentPackage,
  settings?: FinancialSettings | null,
  units?: BusinessUnit[],
): PlanEconomics {
  const price = pkg.price_cents ?? 0;
  const componentsCost = planComponents(pkg).reduce(
    (sum, c) => sum + c.qty * c.unit_cost_cents,
    0,
  );
  const creditCost = (pkg.credits ?? 0) * (pkg.credit_cost_cents ?? 0);
  const extraCost = pkg.extra_cost_cents ?? 0;
  const revisionCost = (Number(pkg.revisions ?? 0) || 0) * (Number((pkg as { revision_cost_cents?: number }).revision_cost_cents ?? 15000) || 0);
  const directCost = componentsCost + creditCost + extraCost + revisionCost;

  const taxRate = settings?.tax_rate ?? 0.16;
  const cardRate = settings?.card_fee_rate ?? 0.025;
  const commissionRate = pkg.commission_rate ?? 0.02;
  const cardShare = pkg.card_share ?? 0.7;

  const taxes = Math.round(price * taxRate);
  const commission = Math.round(price * commissionRate);
  const cardFee = Math.round(price * cardShare * cardRate);
  const doctorCommission = Math.round(price * (pkg.doctor_commission_rate ?? 0));
  // Comissão médica sobre o valor das terapias físicas, limitada a 10%.
  const therapyRate = Math.min(Math.max(Number(pkg.therapy_commission_rate ?? 0) || 0, 0), 0.1);
  const therapyCommission = Math.round(creditCost * therapyRate);
  const hourlyRate = operationalHourlyRate(settings, units?.find((u) => u.id === pkg.unit_id));
  // 1 hora de operação por crédito + 1 hora por procedimento.
  // Só contam como procedimento itens de sala/hospital/procedimento — materiais
  // (ampolas, medicamentos, kits) não geram hora de operação.
  const procedures = planComponents(pkg)
    .filter((c) => isProcedureItem(c.label))
    .reduce((sum, c) => sum + c.qty, 0);
  const operationalHours = (Number(pkg.credits ?? 0) || 0) + procedures;
  const operationalCost = Math.round(operationalHours * hourlyRate);
  const contribution =
    price - directCost - taxes - commission - cardFee - doctorCommission - therapyCommission - operationalCost;
  const margin = price > 0 ? contribution / price : 0;
  const installments = pkg.installments || 4;

  return {
    price,
    directCost,
    creditCost,
    revisionCost,
    componentsCost,
    extraCost,
    taxes,
    commission,
    doctorCommission,
    therapyCommission,
    operationalCost,
    operationalHours,
    hourlyRate,
    cardFee,
    contribution,
    margin,
    installment: installments > 0 ? Math.round(price / installments) : price,
    installments,
    targetMargin: pkg.target_margin ?? 0.65,
    meetsTarget: margin >= (pkg.target_margin ?? 0.65) - 0.0001,
  };
}

export function isProcedureItem(label: string) {
  const t = label.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  // Materiais (ampolas, insumos, kits, agulhas) não geram hora de operação.
  if (/material|insumo|ampola|\bkit|agulha|medicamento/i.test(t)) return false;
  return /sala|procedimento|hospital|centro cir|bloco|bloqueio|inor|bsv|\brf\b|radiofreq|infiltra/i.test(t);
}

export function formatPercent(value: number) {
  return `${(value * 100).toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

/** Custo operacional por hora = custo fixo mensal ÷ (horas enfermeira + horas médico). */
export function operationalHourlyRate(
  settings?: FinancialSettings | null,
  unit?: BusinessUnit | null,
) {
  if (unit?.rooms_count && unit.rooms_count > 0) {
    const roomHours = Number(unit.rooms_count) * Number(unit.room_hours ?? 160);
    return roomHours > 0 ? (unit.ops_fixed_cost_cents ?? 0) / roomHours : 0;
  }
  const fixed = unit?.ops_fixed_cost_cents ?? settings?.ops_fixed_cost_cents ?? 3000000;
  const hours =
    Number(unit?.nurse_hours ?? settings?.nurse_hours ?? 160) +
    Number(unit?.doctor_hours ?? settings?.doctor_hours ?? 80);
  return hours > 0 ? fixed / hours : 0;
}
