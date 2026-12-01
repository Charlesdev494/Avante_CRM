/**
 * Marcha 4 m, equilíbrio unipodal e notas 0–100 do hexágono funcional.
 * Tudo determinístico — a IA nunca calcula.
 */
import { asmi, bestGrip, type MuscularAssessment } from "@/lib/muscular";

export interface NormativeRef {
  id: string;
  test: string;
  sex: "F" | "M" | null;
  age_min: number;
  age_max: number;
  reference: number;
  cutoff: number;
  direction: "maior_melhor" | "menor_melhor";
  unit: string;
  source: string | null;
  needs_review: boolean;
  updated_at?: string;
}

export type GaitAid = "nenhum" | "bengala" | "muleta" | "andador";

export interface GaitFields {
  gait_t1_s: number | null;
  gait_t2_s: number | null;
  gait_aid: GaitAid | null;
  gait_pain: number | null;
  gait_not_done: boolean;
  gait_not_done_reason: string | null;
  gait_notes: string | null;
}
export interface BalanceFields {
  bal_r1: number | null;
  bal_r2: number | null;
  bal_r3: number | null;
  bal_l1: number | null;
  bal_l2: number | null;
  bal_l3: number | null;
  bal_closed_r: number | null;
  bal_closed_l: number | null;
  bal_not_done: boolean;
  bal_not_done_reason: string | null;
  bal_notes: string | null;
}
export type HexAssessment = MuscularAssessment;

const r2 = (n: number) => Math.round(n * 100) / 100;
const r1 = (n: number) => Math.round(n * 10) / 10;

export function gaitResult(a: GaitFields) {
  if (a.gait_not_done) return null;
  const valid = [a.gait_t1_s, a.gait_t2_s].filter((t): t is number => t != null && t > 0);
  if (!valid.length) return null;
  const best = Math.min(...valid);
  const speed = r2(4 / best);
  const faixa = speed < 0.6 ? "muito baixa" : speed <= 0.8 ? "baixa" : speed < 1.0 ? "intermediária" : "boa";
  return { melhor_tempo_s: best, velocidade_m_s: speed, faixa };
}

export function balanceResult(a: BalanceFields) {
  if (a.bal_not_done) return null;
  const max = (xs: (number | null)[]) => {
    const v = xs.filter((x): x is number => x != null);
    return v.length ? Math.max(...v) : null;
  };
  const d = max([a.bal_r1, a.bal_r2, a.bal_r3]);
  const e = max([a.bal_l1, a.bal_l2, a.bal_l3]);
  if (d == null || e == null) return null;
  const worst = Math.min(d, e);
  const bigger = Math.max(d, e);
  const asym = bigger > 0 ? r1((Math.abs(d - e) / bigger) * 100) : 0;
  return {
    melhor_direito_s: d,
    melhor_esquerdo_s: e,
    pior_lado_s: worst,
    assimetria_pct: asym,
    faixa: worst < 5 ? "risco de queda" : "adequado",
    ambos_30s: d >= 30 && e >= 30,
  };
}

export function closedEyesResult(a: BalanceFields) {
  if (a.bal_closed_r == null || a.bal_closed_l == null) return null;
  return { direito_s: a.bal_closed_r, esquerdo_s: a.bal_closed_l, pior_lado_s: Math.min(a.bal_closed_r, a.bal_closed_l) };
}

export function findNorm(refs: NormativeRef[], test: string, sex: "F" | "M" | null, age: number | null) {
  if (age == null) return null;
  return (
    refs.find((r) => r.test === test && r.sex === sex && age >= r.age_min && age <= r.age_max) ??
    refs.find((r) => r.test === test && r.sex == null && age >= r.age_min && age <= r.age_max) ??
    null
  );
}

/** Nota 0–100: 50 no corte, 100 na referência. */
export function normScore(value: number, ref: Pick<NormativeRef, "reference" | "cutoff" | "direction">) {
  let { reference } = ref;
  const { cutoff, direction } = ref;
  if (Math.abs(reference - cutoff) < 0.2 * cutoff) reference = direction === "maior_melhor" ? cutoff * 1.2 : cutoff * 0.8;
  const s =
    direction === "maior_melhor"
      ? 50 + (50 * (value - cutoff)) / (reference - cutoff)
      : 50 + (50 * (cutoff - value)) / (cutoff - reference);
  return Math.round(Math.max(0, Math.min(100, s)));
}

export const HEX_AXES = [
  { chave: "preensao", rotulo: "Preensão" },
  { chave: "sts5", rotulo: "Sentar-levantar 5x" },
  { chave: "tug", rotulo: "TUG" },
  { chave: "marcha", rotulo: "Marcha 4 m" },
  { chave: "unipodal", rotulo: "Equilíbrio unipodal" },
  { chave: "imme", rotulo: "Massa muscular" },
] as const;

export interface HexAxis {
  chave: string;
  rotulo: string;
  nota: number | null;
  valor_bruto: number | null;
  unidade: string;
  faixa: string | null;
}

export function faixaFromScore(n: number | null) {
  if (n == null) return null;
  return n < 50 ? "zona de risco" : n < 75 ? "intermediária" : "boa";
}

export function hexagonAxes(a: HexAssessment, refs: NormativeRef[]): HexAxis[] {
  const g = gaitResult(a);
  const b = balanceResult(a);
  const raw: Record<string, number | null> = {
    preensao: bestGrip(a),
    sts5: a.sts5_seconds,
    tug: a.tug_seconds,
    marcha: g?.velocidade_m_s ?? null,
    unipodal: b?.pior_lado_s ?? null,
    imme: asmi(a),
  };
  const units: Record<string, string> = { preensao: "kgf", sts5: "s", tug: "s", marcha: "m/s", unipodal: "s", imme: "kg/m²" };
  return HEX_AXES.map(({ chave, rotulo }) => {
    const v = raw[chave] ?? null;
    const ref = v == null ? null : findNorm(refs, chave, a.sex, a.age);
    const nota = v != null && ref ? normScore(v, ref) : null;
    const faixa =
      chave === "marcha" ? g?.faixa ?? null : chave === "unipodal" ? b?.faixa ?? null : faixaFromScore(nota);
    return { chave, rotulo, nota, valor_bruto: v, unidade: units[chave] ?? "", faixa };
  });
}

/** Versão da tabela normativa (para reprodutibilidade). */
export function normativeVersion(refs: NormativeRef[]) {
  const last = refs.reduce((m, r) => (r.updated_at && r.updated_at > m ? r.updated_at : m), "");
  return `${refs.length}@${last.slice(0, 19)}`;
}

/** Alertas que ligam "Voltar para revisão médica". */
export function hexAlerts(a: HexAssessment, sedatives: string[]) {
  const out: string[] = [];
  const g = gaitResult(a);
  const b = balanceResult(a);
  if (g && g.velocidade_m_s < 0.6) out.push(`Marcha ${g.velocidade_m_s} m/s (< 0,6).`);
  if (b && b.pior_lado_s < 5) out.push(`Equilíbrio unipodal pior lado ${b.pior_lado_s} s (< 5).`);
  if (b && b.assimetria_pct > 30) out.push(`Assimetria do unipodal ${b.assimetria_pct}% (> 30%).`);
  if (a.tug_seconds != null && a.tug_seconds >= 13.5 && sedatives.length)
    out.push(`TUG ${a.tug_seconds} s com uso de ${sedatives.join(", ")}.`);
  return out;
}
