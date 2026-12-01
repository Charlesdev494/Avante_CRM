/** Relatório de Saúde Muscular: tipos, classificação e metas (regras determinísticas). */

export type Classification = "abaixo" | "limitrofe" | "adequado" | "acima";
export type AssessmentStatus = "rascunho" | "gerado_ia" | "em_revisao" | "aprovado" | "enviado";

export const CLASS_LABEL: Record<Classification, string> = {
  abaixo: "Abaixo",
  limitrofe: "Limítrofe",
  adequado: "Adequado",
  acima: "Acima",
};

export const STATUS_LABEL: Record<AssessmentStatus, string> = {
  rascunho: "Rascunho",
  gerado_ia: "Gerado pela IA",
  em_revisao: "Em revisão",
  aprovado: "Aprovado",
  enviado: "Enviado ao paciente",
};

export const TEST_LABEL: Record<string, string> = {
  grip: "Preensão palmar (melhor lado)",
  sts5: "5xSTS – levantar e sentar 5 vezes",
  tug: "TUG – Timed Up and Go",
  asmi: "Massa muscular apendicular / altura²",
  bmi: "IMC",
  fat_pct: "Gordura corporal (%)",
  phase_angle: "Ângulo de fase",
};

export interface ClinicalReference {
  id: string;
  test_key: string;
  sex: "F" | "M" | null;
  age_min: number;
  age_max: number;
  min_value: number | null;
  max_value: number | null;
  classification: Classification;
  label: string | null;
  source: string | null;
  sort_order: number;
}

export interface MuscularAssessment {
  id: string;
  patient_id: string;
  assessed_on: string;
  assessor_label: string | null;
  age: number | null;
  sex: "F" | "M" | null;
  weight_kg: number | null;
  height_cm: number | null;
  muscle_mass_kg: number | null;
  muscle_mass_pct: number | null;
  fat_mass_kg: number | null;
  fat_pct: number | null;
  lean_mass_kg: number | null;
  lean_mass_pct: number | null;
  appendicular_muscle_kg: number | null;
  water_total_l: number | null;
  water_intra_l: number | null;
  water_extra_l: number | null;
  water_lean_pct: number | null;
  hydration_index: number | null;
  phase_angle: number | null;
  bmr_kcal: number | null;
  muscle_fat_ratio: number | null;
  device_model: string | null;
  device_refs: Record<string, { min: number | null; max: number | null }>;
  grip_right_kgf: number | null;
  grip_left_kgf: number | null;
  dominant_hand: "D" | "E" | null;
  sts5_seconds: number | null;
  sts5_with_support: boolean;
  tug_seconds: number | null;
  walking_aid: boolean;
  main_complaint: string | null;
  pain_eva: number | null;
  pain_during_test: number | null;
  assessor_notes: string | null;
  status: AssessmentStatus;
  classifications: ClassResult[] | null;
  goals: Goal[] | null;
  report_json: MuscularReport | null;
  edited_report_json: MuscularReport | null;
  evolution?: EvolutionRow[] | null;
  ai_audit?: { aprovado: boolean; problemas: string[]; em?: string } | null;
  gait_t1_s: number | null;
  gait_t2_s: number | null;
  gait_aid: "nenhum" | "bengala" | "muleta" | "andador" | null;
  gait_pain: number | null;
  gait_not_done: boolean;
  gait_not_done_reason: string | null;
  gait_notes: string | null;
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
  hexagon_scores?: { chave: string; rotulo: string; nota: number | null; valor_bruto: number | null; unidade: string; faixa: string | null }[] | null;
  normative_version?: string | null;
  approved_by: string | null;
  approved_label: string | null;
  approved_at: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface ClassResult {
  test: string;
  label: string;
  value: number;
  unit: string;
  classification: Classification;
  reference: string;
  source: string;
  distance_pct: number | null;
}

export interface Goal {
  test: string;
  text: string;
}

export interface MuscularReport {
  introducao: string;
  testes: { teste: string; o_que_avalia: string; resultado: string; interpretacao: string }[];
  evolucao: string | null;
  conclusao: string;
  metas_60_dias: string[];
  plano_autocuidado: {
    fortalecimento: string[];
    caminhada: string[];
    equilibrio: string[];
    alimentacao: string[];
  };
  mensagem_ao_paciente: string;
  alertas_para_medico: string[];
}

export function bmi(a: Pick<MuscularAssessment, "weight_kg" | "height_cm">) {
  if (!a.weight_kg || !a.height_cm) return null;
  const m = a.height_cm / 100;
  return Math.round((a.weight_kg / (m * m)) * 10) / 10;
}

export function asmi(a: Pick<MuscularAssessment, "appendicular_muscle_kg" | "height_cm">) {
  if (!a.appendicular_muscle_kg || !a.height_cm) return null;
  const m = a.height_cm / 100;
  return Math.round((a.appendicular_muscle_kg / (m * m)) * 100) / 100;
}

export function bestGrip(a: Pick<MuscularAssessment, "grip_right_kgf" | "grip_left_kgf">) {
  const v = [a.grip_right_kgf, a.grip_left_kgf].filter((x): x is number => x != null);
  return v.length ? Math.max(...v) : null;
}

function findRef(refs: ClinicalReference[], key: string, sex: string | null, age: number, value: number) {
  return refs
    .filter(
      (r) =>
        r.test_key === key &&
        (r.sex == null || r.sex === sex) &&
        age >= r.age_min &&
        age <= r.age_max &&
        (r.min_value == null || value >= Number(r.min_value)) &&
        (r.max_value == null || value < Number(r.max_value)),
    )
    .sort((a, b) => (a.sex ? 0 : 1) - (b.sex ? 0 : 1))[0];
}

/** Distância percentual até o limite mais próximo da faixa "adequado". */
function distanceToAdequate(refs: ClinicalReference[], key: string, sex: string | null, age: number, value: number) {
  const ok = refs.find(
    (r) =>
      r.test_key === key &&
      r.classification === "adequado" &&
      (r.sex == null || r.sex === sex) &&
      age >= r.age_min &&
      age <= r.age_max,
  );
  if (!ok) return null;
  const lo = ok.min_value != null ? Number(ok.min_value) : null;
  const hi = ok.max_value != null ? Number(ok.max_value) : null;
  let limit: number | null = null;
  if (lo != null && value < lo) limit = lo;
  else if (hi != null && value >= hi) limit = hi;
  if (limit == null || limit === 0) return 0;
  return Math.round(((value - limit) / limit) * 1000) / 10;
}

export function classify(a: MuscularAssessment, refs: ClinicalReference[]): ClassResult[] {
  const age = a.age ?? 0;
  const sex = a.sex;
  const out: ClassResult[] = [];
  const push = (key: string, value: number | null, unit: string) => {
    if (value == null || Number.isNaN(value)) return;
    const device = a.device_refs?.[key];
    if (device && (device.min != null || device.max != null)) {
      let c: Classification = "adequado";
      if (device.min != null && value < device.min) c = "abaixo";
      else if (device.max != null && value > device.max) c = "acima";
      out.push({
        test: key,
        label: TEST_LABEL[key] ?? key,
        value,
        unit,
        classification: c,
        reference: `faixa do aparelho: ${device.min ?? "—"} a ${device.max ?? "—"}`,
        source: a.device_model ?? "laudo do aparelho",
        distance_pct: null,
      });
      return;
    }
    const r = findRef(refs, key, sex, age, value);
    if (!r) return;
    out.push({
      test: key,
      label: TEST_LABEL[key] ?? key,
      value,
      unit,
      classification: r.classification,
      reference: r.label ?? "",
      source: r.source ?? "",
      distance_pct: distanceToAdequate(refs, key, sex, age, value),
    });
  };
  push("grip", bestGrip(a), "kgf");
  push("sts5", a.sts5_seconds, "s");
  push("tug", a.tug_seconds, "s");
  push("asmi", asmi(a), "kg/m²");
  push("bmi", bmi(a), "kg/m²");
  push("fat_pct", a.fat_pct, "%");
  push("phase_angle", a.phase_angle, "°");
  return out;
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** Metas para a reavaliação de 90 dias (regras combinadas com o médico). */
export function goals(a: MuscularAssessment, cls: ClassResult[]): Goal[] {
  const g: Goal[] = [];
  const grip = bestGrip(a);
  if (grip != null) g.push({ test: "grip", text: `Preensão palmar: chegar a ${r1(grip * 1.1)} kgf no melhor lado (+10%).` });
  if (a.sts5_seconds != null) {
    const s = a.sts5_seconds;
    const target = r1(Math.max(s - 1, 0));
    g.push({ test: "sts5", text: `5xSTS: fazer os 5 movimentos em até ${target} s (hoje ${r1(s)} s).` });
  }
  if (a.tug_seconds != null) {
    const t = a.tug_seconds;
    const target = r1(Math.max(t - 1, 0));
    g.push({ test: "tug", text: `TUG: completar em até ${target} s (hoje ${r1(t)} s).` });
  }
  if (a.muscle_mass_kg != null) g.push({ test: "muscle", text: `Massa muscular: manter ou aumentar a partir de ${r1(a.muscle_mass_kg)} kg.` });
  const fat = cls.find((c) => c.test === "fat_pct");
  if (fat?.classification === "acima") g.push({ test: "fat_pct", text: `Gordura corporal: redução gradual a partir de ${r1(fat.value)}%.` });
  return g;
}

export interface EvolutionRow {
  test: string;
  label: string;
  unit: string;
  antes: number;
  agora: number;
  diferenca: number;
  diferenca_pct: number | null;
  meta: number | null;
  /** "maior" = quanto maior melhor; "menor" = quanto menor melhor */
  sentido: "maior" | "menor";
  meta_atingida: boolean | null;
}

/** Meta numérica de cada teste, com as mesmas regras de goals(). */
function numericGoals(a: MuscularAssessment, cls: ClassResult[]) {
  const m: Record<string, { meta: number; sentido: "maior" | "menor" }> = {};
  const grip = bestGrip(a);
  if (grip != null) m["grip"] = { meta: r1(grip * 1.1), sentido: "maior" };
  if (a.sts5_seconds != null) m["sts5"] = { meta: r1(Math.max(a.sts5_seconds - 1, 0)), sentido: "menor" };
  if (a.tug_seconds != null) m["tug"] = { meta: r1(Math.max(a.tug_seconds - 1, 0)), sentido: "menor" };
  if (a.muscle_mass_kg != null) m["muscle"] = { meta: r1(a.muscle_mass_kg), sentido: "maior" };
  const fat = cls.find((c) => c.test === "fat_pct");
  if (fat?.classification === "acima") m["fat_pct"] = { meta: r1(fat.value - 0.1), sentido: "menor" };
  return m;
}

/** Compara com a avaliação anterior: diferença absoluta, %, e se a meta anterior foi atingida. */
export function compareWithPrevious(
  cur: MuscularAssessment,
  prev: MuscularAssessment,
  prevCls: ClassResult[],
): EvolutionRow[] {
  const prevGoals = numericGoals(prev, prevCls);
  const vals = (x: MuscularAssessment): Record<string, [string, string, number | null, "maior" | "menor"]> => ({
    grip: ["Preensão palmar", "kgf", bestGrip(x), "maior"],
    sts5: ["Sentar e levantar 5x", "s", x.sts5_seconds, "menor"],
    tug: ["TUG (levantar e caminhar)", "s", x.tug_seconds, "menor"],
    muscle: ["Massa muscular", "kg", x.muscle_mass_kg, "maior"],
    fat_pct: ["Gordura corporal", "%", x.fat_pct, "menor"],
    phase_angle: ["Ângulo de fase", "°", x.phase_angle, "maior"],
  });
  const c = vals(cur);
  const p = vals(prev);
  const rows: EvolutionRow[] = [];
  for (const key of Object.keys(c)) {
    const [label, unit, agora, sentido] = c[key]!;
    const antes = p[key]![2];
    if (agora == null || antes == null) continue;
    const g = prevGoals[key];
    rows.push({
      test: key,
      label,
      unit,
      antes: r1(antes),
      agora: r1(agora),
      diferenca: r1(agora - antes),
      diferenca_pct: antes !== 0 ? r1(((agora - antes) / antes) * 100) : null,
      meta: g?.meta ?? null,
      sentido,
      meta_atingida: g ? (sentido === "maior" ? agora >= g.meta : agora <= g.meta) : null,
    });
  }
  return rows;
}

export const CLASS_BADGE: Record<Classification, string> = {
  abaixo: "bg-destructive/15 text-destructive",
  limitrofe: "bg-accent text-accent-foreground",
  adequado: "bg-primary/15 text-primary",
  acima: "bg-secondary text-secondary-foreground",
};
