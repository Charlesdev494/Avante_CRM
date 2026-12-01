/**
 * Módulo Cefaleia: listas de instrumentos, sugestão determinística de fenótipo e regras de sono.
 * O médico sempre confirma o fenótipo (pode marcar mais de um) e registra a ICHD-3.
 */

export const HEADACHE_RED_FLAGS = "Bandeiras vermelhas (cefaleia)";
export const HEADACHE_FEATURES = "Características da dor de cabeça";

/** Link 1 do D0. Bandeiras vermelhas sempre primeiro. */
export const HEADACHE_D0_BASE = [
  HEADACHE_RED_FLAGS,
  HEADACHE_FEATURES,
  "NRS dor (cefaleia)",
  "MIDAS (cefaleia)",
  "PROMIS Distúrbio do Sono",
  "STOP-Bang (risco de apneia)",
  "PHQ-9 (sintomas depressivos)",
  "GAD-7 (sintomas de ansiedade)",
] as const;

export type Phenotype =
  | "enxaqueca"
  | "tensional"
  | "salvas"
  | "cervicogenica"
  | "neuralgia_occipital"
  | "neuralgia_trigemeo"
  | "dtm"
  | "outra";

export const PHENOTYPE_LABEL: Record<Phenotype, string> = {
  enxaqueca: "Enxaqueca",
  tensional: "Cefaleia tensional",
  salvas: "Cefaleia em salvas",
  cervicogenica: "Cefaleia cervicogênica",
  neuralgia_occipital: "Neuralgia occipital",
  neuralgia_trigemeo: "Neuralgia do trigêmeo",
  dtm: "Disfunção temporomandibular (DTM)",
  outra: "Outra",
};

/** Instrumentos enviados depois que o médico confirma o fenótipo. */
export const PHENOTYPE_INSTRUMENTS: Partial<Record<Phenotype, string[]>> = {
  enxaqueca: ["ID Migraine (triagem)", "ASC-12 (alodinia)"],
  salvas: ["Padrão das crises em salvas"],
  // NDI com licença "verificar": se desativado, o envio troca por PROMIS Função Física.
  cervicogenica: ["NDI (Neck Disability Index)"],
  dtm: ["TMD Pain Screener"],
};

/** Neuralgia do trigêmeo: BNI é registrado pelo médico (I–V), não pelo paciente. */
export const BNI_GRADES = [
  { v: 1, l: "I — sem dor, sem medicação" },
  { v: 2, l: "II — dor ocasional, sem medicação" },
  { v: 3, l: "III — dor controlada com medicação" },
  { v: 4, l: "IV — dor não controlada adequadamente com medicação" },
  { v: 5, l: "V — dor intensa ou sem alívio" },
];

export type FeatureAnswers = Record<string, string | string[] | number | undefined>;

const arr = (v: unknown) => (Array.isArray(v) ? (v as string[]) : []);
const has = (v: unknown, ...opts: string[]) => arr(v).some((x) => opts.includes(x));

/** Sugestão automática (regras do documento). Retorna fenótipos com o motivo. */
export function suggestPhenotypes(a: FeatureAnswers): { fenotipo: Phenotype; motivo: string }[] {
  const out: { fenotipo: Phenotype; motivo: string }[] = [];
  const unilateral = a["lado"] === "Sempre do mesmo lado" || a["lado"] === "Alterna de lado";
  const pulsatil = has(a["qualidade"], "Latejante (pulsátil)");
  const nausea = has(a["sintomas"], "Enjoo", "Vômito");
  const fotoFono = has(a["sintomas"], "Incômodo com luz", "Incômodo com barulho");
  const piora = a["piora_atividade"] === "Sim";
  const crise4a72 = a["duracao"] === "De 4 a 72 horas";

  if ((pulsatil || unilateral) && (nausea || fotoFono) && piora && crise4a72)
    out.push({ fenotipo: "enxaqueca", motivo: "Pulsátil/unilateral + náusea ou foto/fonofobia + piora com atividade, crise de 4–72 h" });

  if (has(a["qualidade"], "Aperto / peso") && a["lado"] === "Dos dois lados" && !nausea && a["piora_atividade"] === "Não")
    out.push({ fenotipo: "tensional", motivo: "Aperto bilateral, sem náusea, não piora com atividade" });

  // Salvas: crise de 15–180 min — no questionário, "Minutos" ou "Menos de 4 horas".
  const criseCurta = a["duracao"] === "Minutos" || a["duracao"] === "Menos de 4 horas";
  const orbTemp = has(a["local"], "Ao redor do olho", "Têmpora");
  const autonomico = has(a["sintomas"], "Olho lacrimejando", "Nariz escorrendo ou entupido", "Pálpebra caída", "Agitação / não consegue ficar parado");
  if (criseCurta && orbTemp && a["lado"] === "Sempre do mesmo lado" && autonomico)
    out.push({ fenotipo: "salvas", motivo: "Crise curta, orbitária/temporal unilateral + sinais autonômicos ou inquietação" });

  if (has(a["local"], "Nuca / parte de trás da cabeça", "Pescoço") && has(a["gatilhos"], "Mexer o pescoço"))
    out.push({ fenotipo: "cervicogenica", motivo: "Dor na nuca que piora com movimento do pescoço" });

  if (has(a["local"], "Nuca / parte de trás da cabeça") && has(a["qualidade"], "Choque", "Pontada"))
    out.push({ fenotipo: "neuralgia_occipital", motivo: "Choques/pontadas na região occipital" });

  if (a["duracao"] === "Segundos" && has(a["local"], "Rosto") && has(a["qualidade"], "Choque") &&
      has(a["gatilhos"], "Mastigar", "Escovar os dentes", "Tocar o rosto", "Vento"))
    out.push({ fenotipo: "neuralgia_trigemeo", motivo: "Choques faciais de segundos com gatilhos na face" });

  if ((has(a["local"], "Rosto", "Mandíbula") && has(a["gatilhos"], "Mastigar")) || has(a["dtm"], "Estalos", "Aperta ou range os dentes (bruxismo)", "Dor ao mastigar"))
    out.push({ fenotipo: "dtm", motivo: "Dor na face/mandíbula ao mastigar, estalos ou bruxismo" });

  return out;
}

/** Cefaleia ao despertar + STOP-Bang ≥ 3 → sugerir Plano sono completo. */
export function suggestSleepPlan(a: FeatureAnswers, stopBang: number | null) {
  return a["despertar"] === "Sim" && (stopBang ?? 0) >= 3;
}

// ================= 2.4 Medicação de crise e risco de MOH =================
export const MED_CLASSES = [
  "analgésico simples",
  "AINE",
  "triptano",
  "ergotamínico",
  "combinado com cafeína",
  "opioide",
  "outro",
] as const;
export type MedClass = (typeof MED_CLASSES)[number];
export interface HeadacheMed { name: string; classe: MedClass; dias_mes: number | null; meses: number | null }

const LIMITE: Record<MedClass, number> = {
  "analgésico simples": 15,
  AINE: 15,
  triptano: 10,
  ergotamínico: 10,
  "combinado com cafeína": 10,
  opioide: 10,
  outro: 10,
};

/** Um mês: algum critério de uso excessivo atingido? daysByClass = dias de uso por classe. */
export function mohMonth(daysByClass: Partial<Record<MedClass, number>>, totalDistinctDays?: number) {
  const motivos: string[] = [];
  for (const c of MED_CLASSES) {
    const d = daysByClass[c] ?? 0;
    if (c !== "outro" && d >= LIMITE[c]) motivos.push(`${c} ${d} dias/mês (≥ ${LIMITE[c]})`);
  }
  const classes = MED_CLASSES.filter((c) => (daysByClass[c] ?? 0) > 0);
  const soma = totalDistinctDays ?? classes.reduce((a, c) => a + (daysByClass[c] ?? 0), 0);
  if (classes.length >= 2 && soma >= 10) motivos.push(`classes diferentes somando ${soma} dias/mês (≥ 10)`);
  return motivos;
}

/** Autorrelato D0: por classe (dias somados), exige uso há mais de 3 meses. */
export function mohFromSelfReport(meds: HeadacheMed[]) {
  const longos = meds.filter((m) => (m.meses ?? 0) > 3 && (m.dias_mes ?? 0) > 0);
  const by: Partial<Record<MedClass, number>> = {};
  for (const m of longos) by[m.classe] = Math.min(31, (by[m.classe] ?? 0) + (m.dias_mes ?? 0));
  return mohMonth(by);
}

// ================= 3. Diário de cefaleia =================
export const DIARY_DURATIONS = ["< 1 h", "1–4 h", "4–24 h", "o dia todo"] as const;
export const SHOCK_COUNTS = ["poucos", "muitos", "incontáveis"] as const;
export interface Attack {
  intensidade: number;
  duracao?: (typeof DIARY_DURATIONS)[number] | null;
  remedios: string[]; // nomes cadastrados, "outro" ou vazio (= não)
  parou: boolean;
  choques?: (typeof SHOCK_COUNTS)[number] | null;
}
export interface DiaryEntry { entry_date: string; had_pain: boolean; attacks: Attack[] }

export interface MonthMetrics {
  mes: string;
  dias_periodo: number;
  dias_respondidos: number;
  dias_sem_dado: number;
  dias_cefaleia: number;
  dias_crise_forte: number;
  dias_incapacitantes: number;
  dias_medicacao_crise: number;
  dias_medicacao_por_classe: Partial<Record<MedClass, number>>;
  intensidade_media: number | null;
  dias_livres: number;
  taxa_resposta_diario: number;
  dado_insuficiente: boolean;
  moh: string[];
}

const iso = (d: Date) => d.toISOString().slice(0, 10);

/** Métricas por mês (YYYY-MM). Dia sem registro = "sem dado", nunca dia sem dor. */
export function monthlyMetrics(entries: DiaryEntry[], meds: HeadacheMed[], today = new Date()): MonthMetrics[] {
  if (!entries.length) return [];
  const classOf = (n: string): MedClass => meds.find((m) => m.name === n)?.classe ?? "outro";
  const byDate = new Map(entries.map((e) => [e.entry_date, e]));
  const first = [...entries].map((e) => e.entry_date).sort()[0]!;
  const out: MonthMetrics[] = [];
  const start = new Date(`${first}T12:00:00Z`);
  const end = new Date(`${iso(today)}T12:00:00Z`);
  let cur = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth(), 1, 12));
  while (cur <= end) {
    const mes = iso(cur).slice(0, 7);
    const m: MonthMetrics = {
      mes, dias_periodo: 0, dias_respondidos: 0, dias_sem_dado: 0, dias_cefaleia: 0, dias_crise_forte: 0,
      dias_incapacitantes: 0, dias_medicacao_crise: 0, dias_medicacao_por_classe: {}, intensidade_media: null,
      dias_livres: 0, taxa_resposta_diario: 0, dado_insuficiente: true, moh: [],
    };
    const ints: number[] = [];
    for (let d = new Date(cur); d.getUTCMonth() === cur.getUTCMonth() && d <= end; d.setUTCDate(d.getUTCDate() + 1)) {
      const k = iso(d);
      if (k < first) continue;
      m.dias_periodo++;
      const e = byDate.get(k);
      if (!e) { m.dias_sem_dado++; continue; }
      m.dias_respondidos++;
      if (!e.had_pain) { m.dias_livres++; continue; }
      m.dias_cefaleia++;
      const max = Math.max(0, ...e.attacks.map((a) => a.intensidade ?? 0));
      ints.push(max);
      if (max >= 7) m.dias_crise_forte++;
      if (e.attacks.some((a) => a.parou)) m.dias_incapacitantes++;
      const remedios = [...new Set(e.attacks.flatMap((a) => a.remedios ?? []))];
      if (remedios.length) m.dias_medicacao_crise++;
      for (const c of new Set(remedios.map(classOf))) m.dias_medicacao_por_classe[c] = (m.dias_medicacao_por_classe[c] ?? 0) + 1;
    }
    m.intensidade_media = ints.length ? Math.round((ints.reduce((a, b) => a + b, 0) / ints.length) * 10) / 10 : null;
    m.taxa_resposta_diario = m.dias_periodo ? Math.round((m.dias_respondidos / m.dias_periodo) * 100) : 0;
    m.dado_insuficiente = m.taxa_resposta_diario < 70;
    m.moh = mohMonth(m.dias_medicacao_por_classe, m.dias_medicacao_crise);
    out.push(m);
    cur = new Date(Date.UTC(cur.getUTCFullYear(), cur.getUTCMonth() + 1, 1, 12));
  }
  return out;
}

/** Episódica (< 15 dias/mês) | crônica (≥ 15 dias/mês por > 3 meses). Usa meses com dado suficiente. */
export function classifyFrequency(ms: MonthMetrics[]): "episódica" | "crônica" | "dado insuficiente" {
  const ok = ms.filter((m) => !m.dado_insuficiente);
  if (!ok.length) return "dado insuficiente";
  const ult = ok.slice(-4);
  if (ult.length >= 4 && ult.every((m) => m.dias_cefaleia >= 15)) return "crônica";
  return "episódica";
}

/** MOH pelo diário: critério em mais de 3 meses seguidos. */
export function mohFromDiary(ms: MonthMetrics[]) {
  const ult = ms.slice(-4);
  return ult.length >= 4 && ult.every((m) => m.moh.length > 0) ? ult[ult.length - 1]!.moh : [];
}

/** Linha de base: 30 dias de diário antes do tratamento (dispensável pelo médico em trigêmeo/salvas ativas). */
export function baselineStatus(entries: DiaryEntry[], phenotypes: string[], waived: boolean) {
  const dispensavel = phenotypes.includes("neuralgia_trigemeo") || phenotypes.includes("salvas");
  const dias = entries.length;
  return { dias, completa: dias >= 30 || waived, dispensavel, waived };
}

// ================= 5. Reavaliações e resposta =================
export const HEADACHE_REEVAL: { mes: number; itens: string[] }[] = [
  { mes: 1, itens: ["Resumo do diário", "PGIC"] },
  { mes: 3, itens: ["Diário", "MIDAS", "PROMIS Distúrbio do Sono", "PHQ-9", "GAD-7", "Instrumento do fenótipo (ASC-12, NDI, BNI ou TMD Screener)"] },
  { mes: 6, itens: ["Pacote completo do D0"] },
  { mes: 12, itens: ["Pacote completo do D0"] },
];
export const PATTERN_CHANGE_QUESTION = "Sua dor mudou de padrão?";

/** Crises por semana num conjunto de registros (salvas). */
export function attacksPerWeek(entries: DiaryEntry[], from: string, to: string) {
  const sel = entries.filter((e) => e.entry_date >= from && e.entry_date <= to);
  if (!sel.length) return null;
  const n = sel.reduce((a, e) => a + (e.had_pain ? e.attacks.length : 0), 0);
  return Math.round((n / (sel.length / 7)) * 10) / 10;
}

export type Resposta = "respondedor" | "parcial" | "não respondedor" | "controlada" | "não controlada" | "dado insuficiente" | "sem linha de base";

/** Resposta pela média mensal vs. linha de base (primeiro mês com dado suficiente). */
export function headacheResponse(
  phenotypes: string[], ms: MonthMetrics[], entries: DiaryEntry[], bni: number | null,
): { resposta: Resposta; queda_pct: number | null; detalhe: string } {
  if (phenotypes.includes("neuralgia_trigemeo")) {
    if (bni == null) return { resposta: "dado insuficiente", queda_pct: null, detalhe: "BNI não registrado" };
    return { resposta: bni <= 3 ? "controlada" : "não controlada", queda_pct: null, detalhe: `BNI ${["", "I", "II", "III", "IV", "V"][bni]}` };
  }
  const ok = ms.filter((m) => !m.dado_insuficiente);
  const atual = ms[ms.length - 1];
  if (!atual || atual.dado_insuficiente) return { resposta: "dado insuficiente", queda_pct: null, detalhe: "Diário com menos de 70% de resposta no mês" };
  const base = ok[0];
  if (!base || base.mes === atual.mes) return { resposta: "sem linha de base", queda_pct: null, detalhe: "Precisa de linha de base e de um mês de tratamento" };
  let b: number | null, a: number | null, unid: string;
  if (phenotypes.includes("salvas")) {
    b = attacksPerWeek(entries, `${base.mes}-01`, `${base.mes}-31`);
    a = attacksPerWeek(entries, `${atual.mes}-01`, `${atual.mes}-31`);
    unid = "crises/semana";
  } else {
    // Normaliza por dias respondidos para comparar meses com tamanhos diferentes.
    b = (base.dias_cefaleia / base.dias_respondidos) * 30;
    a = (atual.dias_cefaleia / atual.dias_respondidos) * 30;
    unid = "dias de cefaleia/mês";
  }
  if (b == null || a == null || b === 0) return { resposta: "dado insuficiente", queda_pct: null, detalhe: "Linha de base sem crises" };
  const q = Math.round(((b - a) / b) * 100);
  const salvas = phenotypes.includes("salvas");
  const resposta: Resposta = q >= 50 ? "respondedor" : !salvas && q >= 30 ? "parcial" : "não respondedor";
  return { resposta, queda_pct: q, detalhe: `${b.toFixed(1)} → ${a.toFixed(1)} ${unid}` };
}

export function midasGrade(score: number | null) {
  if (score == null) return null;
  return score <= 5 ? "I" : score <= 10 ? "II" : score <= 20 ? "III" : "IV";
}

/** Alerta: aumento ≥ 50% em dias de cefaleia vs. mês anterior. */
export function worseningAlert(ms: MonthMetrics[]) {
  if (ms.length < 2) return null;
  const [p, c] = ms.slice(-2) as [MonthMetrics, MonthMetrics];
  if (p.dado_insuficiente || c.dado_insuficiente || p.dias_cefaleia === 0) return null;
  const up = Math.round(((c.dias_cefaleia - p.dias_cefaleia) / p.dias_cefaleia) * 100);
  return up >= 50 ? `Dias de cefaleia subiram ${up}% (${p.dias_cefaleia} → ${c.dias_cefaleia}) vs. mês anterior` : null;
}

// ================= 6.2 Hexágono da cefaleia =================
// Âncoras editáveis — REVISAR.
export const HEADACHE_HEX_ANCHORS = [
  { chave: "dias_livres", rotulo: "Dias sem dor", piso: 0, corte: 15, ref: 28, unidade: " dias" },
  { chave: "intensidade", rotulo: "Intensidade das crises", piso: 10, corte: 6, ref: 0, unidade: "/10" },
  { chave: "impacto", rotulo: "Impacto na vida", piso: 40, corte: 21, ref: 0, unidade: " MIDAS" },
  { chave: "medicacao", rotulo: "Menos remédio de crise", piso: 20, corte: 10, ref: 0, unidade: " dias" },
  { chave: "sono", rotulo: "Sono", piso: 80, corte: 60, ref: 40, unidade: " T" },
  { chave: "humor", rotulo: "Humor", piso: 27, corte: 10, ref: 0, unidade: " PHQ-9" },
] as const;

/** piso→0, corte→50, referência→100 (linear por partes, limitado 0–100). */
export function anchorScore(v: number | null, piso: number, corte: number, ref: number) {
  if (v == null) return null;
  const t = (x: number, a: number, b: number) => (x - a) / (b - a);
  const s = (ref > piso ? v <= corte : v >= corte) ? 50 * t(v, piso, corte) : 50 + 50 * t(v, corte, ref);
  return Math.round(Math.max(0, Math.min(100, s)));
}

export function headacheHexagon(m: MonthMetrics | undefined, midas: number | null, promisSono: number | null, phq9: number | null) {
  const livres = m && !m.dado_insuficiente ? Math.round((m.dias_livres / m.dias_respondidos) * 30) : null;
  const vals: Record<string, number | null> = {
    dias_livres: livres,
    intensidade: m?.intensidade_media ?? null,
    impacto: midas,
    medicacao: m && !m.dado_insuficiente ? m.dias_medicacao_crise : null,
    sono: promisSono,
    humor: phq9,
  };
  return HEADACHE_HEX_ANCHORS.map((a) => ({
    chave: a.chave, rotulo: a.rotulo, unidade: a.unidade, valor_bruto: vals[a.chave] ?? null,
    nota: anchorScore(vals[a.chave] ?? null, a.piso, a.corte, a.ref),
  }));
}
