/**
 * Formulários dos instrumentos respondidos pelo paciente.
 * A definição (perguntas, escalas e pontuação) vive no banco, na tabela
 * questionnaire_instruments, e é interpretada aqui.
 */

/** Condição de exibição: o item só aparece quando outro item tem este valor. */
export interface ShowIf {
  field: string;
  value: number | string;
}

export type InstrumentItem = ({
  show_if?: ShowIf;
}) & (
  | { id: string; label: string; type: "scale"; min: number; max: number; help?: string }
  | { id: string; label: string; type: "text"; help?: string; required?: boolean }
  | { id: string; label: string; type: "choice"; options: string[]; help?: string }
  | { id: string; label: string; type: "multi"; options: string[]; help?: string }
  | { id: string; label: string; type: "likert"; help?: string }
  | { id: string; label: string; type: "time"; help?: string }
  | { id: string; label: string; type: "number"; min?: number; max?: number; help?: string }
  | {
      id: string;
      label: string;
      type: "choice_score";
      options: { v: number; l: string }[];
      help?: string;
    });

export function itemVisible(item: { show_if?: ShowIf }, answers: InstrumentAnswers) {
  if (!item.show_if) return true;
  return String(answers[item.show_if.field] ?? "") === String(item.show_if.value);
}

export interface ScoreBand {
  max: number;
  label: string;
}

export interface Subscale {
  key: string;
  label: string;
  fields: string[];
  max: number;
  bands?: ScoreBand[];
}

export interface InstrumentScoring {
  type: "none" | "sum" | "mean" | "count" | "subscales" | "stopbang" | "psqi" | "odi" | "startback" | "dn4" | "keele" | "hit6" | "acr2016" | "fiqr" | "ipaq" | "promis" | "midas";
  /** PROMIS: itens invertidos e tabela bruto→T. */
  reverse?: string[];
  table?: Record<string, number>;
  higher_is_worse?: boolean;
  fields?: string[];
  field?: string;
  likert?: { v: number; l: string }[];
  max?: number;
  unit?: string;
  bands?: ScoreBand[];
  subscales?: Subscale[];
  primary?: string;
  alert?: { field: string; min: number; label: string };
  /** Alerta pela pontuação total (ex.: ISI ≥ 22, Epworth ≥ 16). */
  alert_total?: { min: number; label: string };
}

export interface Instrument {
  id: string;
  name: string;
  panel: string;
  intro: string | null;
  items: InstrumentItem[];
  scoring: InstrumentScoring;
  active: boolean;
  sort_order: number;
}

export type InstrumentAnswers = Record<string, string | number | string[]>;

/** Sempre enviados ao paciente, marcados ou não pelo médico. */
export const ALWAYS_SENT = ["EVA (escala visual analógica de dor)", "Mapa da dor"] as const;

function num(v: unknown): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

function bandFor(bands: ScoreBand[] | undefined, score: number) {
  if (!bands?.length) return null;
  const hit = [...bands].sort((a, b) => a.max - b.max).find((b) => score <= b.max);
  return hit?.label ?? bands[bands.length - 1]!.label;
}

export interface ScoreResult {
  score: number | null;
  max: number | null;
  label: string | null;
  unit: string | null;
  alert: string | null;
  parts: { key: string; label: string; score: number; max: number; band: string | null }[];
  /** Componentes do PSQI (c1–c7), quando houver. */
  components?: Record<string, number>;
}

/** Calcula a pontuação de um instrumento a partir das respostas do paciente. */
export function scoreInstrument(
  scoring: InstrumentScoring,
  answers: InstrumentAnswers,
): ScoreResult {
  const empty: ScoreResult = {
    score: null,
    max: null,
    label: null,
    unit: null,
    alert: null,
    parts: [],
  };

  const alerta =
    scoring.alert && (num(answers[scoring.alert.field]) ?? -1) >= scoring.alert.min
      ? scoring.alert.label
      : null;

  if (scoring.type === "none") return { ...empty, alert: alerta };
  if (scoring.type === "stopbang") return scoreStopBang(answers);
  if (scoring.type === "psqi") return scorePsqi(answers);
  if (scoring.type === "odi") return scoreOdi(scoring, answers);
  if (scoring.type === "startback") return scoreStartBack(answers);
  if (scoring.type === "dn4") return scoreDn4(answers);
  if (scoring.type === "keele") return scoreKeele(answers);
  if (scoring.type === "hit6") return scoreHit6(answers);
  if (scoring.type === "acr2016") return scoreAcr2016(answers);
  if (scoring.type === "fiqr") return scoreFiqr(answers);
  if (scoring.type === "ipaq") return scoreIpaq(answers);
  if (scoring.type === "promis") return scorePromis(scoring, answers);
  if (scoring.type === "midas") return scoreMidas(answers);

  if (scoring.type === "count") {
    const raw = answers[scoring.field ?? ""];
    const total = Array.isArray(raw) ? raw.length : raw ? 1 : 0;
    return {
      score: total,
      max: scoring.max ?? null,
      label: bandFor(scoring.bands, total),
      unit: scoring.unit ?? null,
      alert: alerta,
      parts: [],
    };
  }

  if (scoring.type === "subscales") {
    const parts = (scoring.subscales ?? []).map((s) => {
      const total = s.fields.reduce((acc, f) => acc + (num(answers[f]) ?? 0), 0);
      return { key: s.key, label: s.label, score: total, max: s.max, band: bandFor(s.bands, total) };
    });
    const principal = parts.find((p) => p.key === scoring.primary) ?? parts[0] ?? null;
    return {
      score: principal?.score ?? null,
      max: principal?.max ?? null,
      label: principal ? `${principal.label}: ${principal.band ?? "—"}` : null,
      unit: null,
      alert: alerta,
      parts,
    };
  }

  const values = (scoring.fields ?? [])
    .map((f) => num(answers[f]))
    .filter((n): n is number => n !== null);
  if (!values.length) return { ...empty, alert: alerta };

  const total =
    scoring.type === "mean"
      ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10
      : values.reduce((a, b) => a + b, 0);

  const alertaTotal =
    scoring.alert_total && total >= scoring.alert_total.min ? scoring.alert_total.label : null;

  return {
    score: total,
    max: scoring.max ?? null,
    label: bandFor(scoring.bands, total),
    unit: scoring.unit ?? null,
    alert: [alertaTotal, alerta].filter(Boolean).join(" ") || null,
    parts: [],
  };
}

/**
 * STOP-Bang: soma 0–8. Baixo 0–2, intermediário 3–4, alto 5–8.
 * Também é alto com ≥ 2 itens STOP + (sexo masculino, IMC > 35 ou pescoço > 40 cm).
 */
export function scoreStopBang(answers: InstrumentAnswers): ScoreResult {
  const v = (k: string) => (num(answers[k]) ?? 0) >= 1 ? 1 : 0;
  const stop = v("s") + v("t") + v("o") + v("p");
  const total = stop + v("b") + v("a") + v("n") + v("g");
  const altoPorRegra = stop >= 2 && (v("g") || v("b") || v("n")) === 1;
  const label = total >= 5 || altoPorRegra ? "Alto" : total >= 3 ? "Intermediário" : "Baixo";
  return {
    score: total,
    max: 8,
    label,
    unit: null,
    alert: label === "Alto" ? "STOP-Bang de risco alto para apneia." : null,
    parts: [],
  };
}

function hhmm(v: unknown): number | null {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v ?? ""));
  if (!m) return null;
  return Number(m[1]) * 60 + Number(m[2]);
}

/** PSQI: 7 componentes (0–3), global 0–21; global > 5 = má qualidade. */
export function scorePsqi(answers: InstrumentAnswers): ScoreResult {
  const n = (k: string) => num(answers[k]) ?? 0;
  const faixa = (x: number, cortes: number[]) => cortes.filter((c) => x > c).length;

  const c1 = n("q6");
  const lat = n("q2");
  const latPts = lat <= 15 ? 0 : lat <= 30 ? 1 : lat <= 60 ? 2 : 3;
  const s2 = latPts + n("q5a");
  const c2 = s2 === 0 ? 0 : s2 <= 2 ? 1 : s2 <= 4 ? 2 : 3;
  const horas = n("q4");
  const c3 = horas > 7 ? 0 : horas >= 6 ? 1 : horas >= 5 ? 2 : 3;
  const deitar = hhmm(answers["q1"]);
  const acordar = hhmm(answers["q3"]);
  let c4 = 0;
  if (deitar !== null && acordar !== null) {
    const naCama = (acordar - deitar + 1440) % 1440 || 1440;
    const ef = ((horas * 60) / naCama) * 100;
    c4 = ef >= 85 ? 0 : ef >= 75 ? 1 : ef >= 65 ? 2 : 3;
  }
  const s5 = ["q5b", "q5c", "q5d", "q5e", "q5f", "q5g", "q5h", "q5i", "q5j"].reduce(
    (a, k) => a + n(k),
    0,
  );
  const c5 = s5 === 0 ? 0 : faixa(s5, [0, 9, 18]);
  const c6 = n("q7");
  const s7 = n("q8") + n("q9");
  const c7 = s7 === 0 ? 0 : s7 <= 2 ? 1 : s7 <= 4 ? 2 : 3;

  const comps = [
    ["c1", "Qualidade subjetiva", c1],
    ["c2", "Latência", c2],
    ["c3", "Duração", c3],
    ["c4", "Eficiência", c4],
    ["c5", "Distúrbios", c5],
    ["c6", "Medicação para dormir", c6],
    ["c7", "Disfunção diurna", c7],
  ] as const;
  const total = comps.reduce((a, c) => a + c[2], 0);
  return {
    score: total,
    max: 21,
    label: total > 5 ? "Má qualidade" : "Boa qualidade",
    unit: null,
    alert: null,
    parts: [],
    components: Object.fromEntries(comps.map((c) => [c[0], c[2]])),
  };
}

/** ODI: soma das seções respondidas ÷ (5 × seções respondidas) × 100. */
export function scoreOdi(scoring: InstrumentScoring, answers: InstrumentAnswers): ScoreResult {
  const vals = Array.from({ length: 10 }, (_, i) => num(answers[`s${i + 1}`])).filter(
    (n): n is number => n !== null,
  );
  if (!vals.length) return { score: null, max: 100, label: null, unit: "%", alert: null, parts: [] };
  const pct = Math.round((vals.reduce((a, b) => a + b, 0) / (5 * vals.length)) * 100);
  return { score: pct, max: 100, label: bandFor(scoring.bands, pct), unit: "%", alert: null, parts: [] };
}

export type StartBackRisk = "baixo" | "medio" | "alto";

/**
 * STarT Back: itens 1–8 (0/1) e item 9 (Muito/Extremamente = 1).
 * Total ≤ 3 → baixo; subescala psicossocial (itens 5–9) ≥ 4 → alto; senão médio.
 */
export function scoreStartBack(answers: InstrumentAnswers): ScoreResult {
  const v = (k: string) => ((num(answers[k]) ?? 0) >= 1 ? 1 : 0);
  const q9 = (num(answers["q9"]) ?? 0) >= 3 ? 1 : 0;
  const total = [1, 2, 3, 4, 5, 6, 7, 8].reduce((a, i) => a + v(`q${i}`), 0) + q9;
  const psico = [5, 6, 7, 8].reduce((a, i) => a + v(`q${i}`), 0) + q9;
  const risk: StartBackRisk = total <= 3 ? "baixo" : psico >= 4 ? "alto" : "medio";
  return {
    score: total,
    max: 9,
    label: risk === "baixo" ? "Baixo risco" : risk === "alto" ? "Alto risco" : "Médio risco",
    unit: null,
    alert: null,
    parts: [{ key: "psico", label: "Subescala psicossocial", score: psico, max: 5, band: null }],
  };
}

/** DN4 entrevista (7 itens): ≥ 3 sugere componente neuropático. Só se a dor irradia. */
export function scoreDn4(answers: InstrumentAnswers): ScoreResult {
  if ((num(answers["irradia"]) ?? 0) < 1) {
    return { score: null, max: 7, label: "Não aplicável (dor não irradia)", unit: null, alert: null, parts: [] };
  }
  const total = [1, 2, 3, 4, 5, 6, 7].reduce((a, i) => a + ((num(answers[`d${i}`]) ?? 0) >= 1 ? 1 : 0), 0);
  return {
    score: total,
    max: 7,
    label: total >= 3 ? "Sugere componente neuropático" : "Não sugere componente neuropático",
    unit: null,
    alert: null,
    parts: [],
  };
}

/**
 * Keele STarT MSK (0–12): baixo 0–4, médio 5–8, alto 9–12.
 * Item 1 (dor 0–10) vale 0–2; item 10 vale 0–2; itens 2–9 valem 0/1. REVISAR com a versão licenciada.
 */
export function scoreKeele(answers: InstrumentAnswers): ScoreResult {
  const dor = num(answers["q1"]) ?? 0;
  const i1 = dor >= 8 ? 2 : dor >= 5 ? 1 : 0;
  const mid = [2, 3, 4, 5, 6, 7, 8, 9].reduce((a, i) => a + ((num(answers[`q${i}`]) ?? 0) >= 1 ? 1 : 0), 0);
  const i10 = Math.min(2, Math.max(0, num(answers["q10"]) ?? 0));
  const total = i1 + mid + i10;
  const label = total >= 9 ? "Alto risco" : total >= 5 ? "Médio risco" : "Baixo risco";
  return { score: total, max: 12, label, unit: null, alert: null, parts: [] };
}

/** HIT-6 (36–78): só quando há cefaleia associada. */
export function scoreHit6(answers: InstrumentAnswers): ScoreResult {
  if ((num(answers["cefaleia"]) ?? 0) < 1) {
    return { score: null, max: 78, label: "Não aplicável (sem cefaleia)", unit: null, alert: null, parts: [] };
  }
  const total = [1, 2, 3, 4, 5, 6].reduce((a, i) => a + (num(answers[`h${i}`]) ?? 0), 0);
  const label = total >= 60 ? "Impacto grave" : total >= 56 ? "Impacto substancial" : total >= 50 ? "Algum impacto" : "Pouco ou nenhum impacto";
  return { score: total, max: 78, label, unit: null, alert: null, parts: [] };
}

/** Texto curto guardado na ficha do paciente. */
export function scoreSummary(name: string, result: ScoreResult) {
  if (result.parts.length) {
    const partes = result.parts
      .map((p) => `${p.label}: ${p.score}/${p.max}${p.band ? ` (${p.band})` : ""}`)
      .join(" · ");
    if (result.label && !result.label.includes(":")) return `${result.score}/${result.max} — ${result.label} · ${partes}`;
    return result.parts.map((p) => `${p.label}: ${p.score}/${p.max} (${p.band ?? "—"})`).join(" · ");
  }
  if (result.score === null) return `${name}: respondido`;
  const base = result.max ? `${result.score}/${result.max}` : `${result.score}`;
  const extra = result.unit ? ` ${result.unit}` : "";
  return result.label ? `${base}${extra} — ${result.label}` : `${base}${extra}`;
}

/** Itens obrigatórios ainda em branco. */
export function missingItems(items: InstrumentItem[], answers: InstrumentAnswers) {
  return items.filter((i) => {
    if (!itemVisible(i, answers)) return false;
    if (i.type === "text") return i.required && !String(answers[i.id] ?? "").trim();
    if (i.type === "multi") return false;
    return answers[i.id] === undefined || answers[i.id] === "";
  });
}

/** Regiões do WPI (ACR 2016), agrupadas nas 5 regiões da dor generalizada. */
export const WPI_REGIONS: Record<string, string[]> = {
  superior_esquerda: ["Mandíbula esquerda", "Ombro esquerdo", "Braço esquerdo", "Antebraço esquerdo"],
  superior_direita: ["Mandíbula direita", "Ombro direito", "Braço direito", "Antebraço direito"],
  inferior_esquerda: ["Quadril esquerdo", "Coxa esquerda", "Perna esquerda"],
  inferior_direita: ["Quadril direito", "Coxa direita", "Perna direita"],
  axial: ["Pescoço", "Parte superior das costas", "Parte inferior das costas", "Tórax", "Abdômen"],
};
/** Mandíbula, tórax e abdômen não contam para a definição de dor generalizada. */
const NOT_GENERALIZED = new Set(["Mandíbula esquerda", "Mandíbula direita", "Tórax", "Abdômen"]);

/**
 * ACR 2016: WPI (0–19) + SSS (0–12). Gravidade = WPI + SSS (0–31).
 * Critério: (WPI ≥ 7 e SSS ≥ 5) ou (WPI 4–6 e SSS ≥ 9), com dor generalizada (≥ 4 de 5 regiões) e duração ≥ 3 meses.
 */
export function scoreAcr2016(answers: InstrumentAnswers): ScoreResult {
  const marked = Array.isArray(answers["wpi"]) ? (answers["wpi"] as string[]) : [];
  const wpi = marked.length;
  const sss =
    (num(answers["fadiga"]) ?? 0) + (num(answers["sono"]) ?? 0) + (num(answers["cognicao"]) ?? 0) +
    (num(answers["cefaleia"]) ?? 0) + (num(answers["abdominal"]) ?? 0) + (num(answers["depressao"]) ?? 0);
  const regioes = Object.values(WPI_REGIONS).filter((r) => r.some((x) => marked.includes(x) && !NOT_GENERALIZED.has(x))).length;
  const generalizada = regioes >= 4;
  const duracao = (num(answers["duracao"]) ?? 0) >= 1;
  const criterioBase = (wpi >= 7 && sss >= 5) || (wpi >= 4 && wpi <= 6 && sss >= 9);
  const criterio = criterioBase && generalizada && duracao;
  return {
    score: wpi + sss,
    max: 31,
    label: criterio ? "Critério ACR 2016 preenchido" : "Critério ACR 2016 não preenchido",
    unit: null,
    alert: null,
    parts: [
      { key: "wpi", label: "WPI", score: wpi, max: 19, band: null },
      { key: "sss", label: "SSS", score: sss, max: 12, band: null },
      { key: "regioes", label: "Regiões com dor (generalizada ≥ 4)", score: regioes, max: 5, band: generalizada ? "generalizada" : null },
      { key: "criterio_acr", label: "Critério ACR", score: criterio ? 1 : 0, max: 1, band: criterio ? "sim" : "não" },
      { key: "duracao", label: "Duração ≥ 3 meses", score: duracao ? 1 : 0, max: 1, band: null },
    ],
  };
}

/** FIQR (0–100): função (9 itens)/3 + impacto geral (2 itens) + sintomas (10 itens)/2. Fadiga = sintomas item 2. */
export function scoreFiqr(answers: InstrumentAnswers): ScoreResult {
  const sum = (p: string, n: number) => Array.from({ length: n }, (_, i) => num(answers[`${p}${i + 1}`]) ?? 0).reduce((a, b) => a + b, 0);
  const funcao = Math.round((sum("f", 9) / 3) * 10) / 10;
  const geral = sum("g", 2);
  const sintomas = Math.round((sum("s", 10) / 2) * 10) / 10;
  const total = Math.round((funcao + geral + sintomas) * 10) / 10;
  const fadiga = num(answers["s2"]);
  const label = total >= 59 ? "Impacto grave" : total >= 39 ? "Impacto moderado" : "Impacto leve";
  return {
    score: total, max: 100, label, unit: null, alert: null,
    parts: [
      { key: "funcao", label: "Função", score: funcao, max: 30, band: null },
      { key: "geral", label: "Impacto geral", score: geral, max: 20, band: null },
      { key: "sintomas", label: "Sintomas", score: sintomas, max: 50, band: null },
      ...(fadiga === null ? [] : [{ key: "fadiga", label: "Fadiga", score: fadiga, max: 10, band: null }]),
    ],
  };
}

/** IPAQ curto: MET-min/semana (caminhada 3,3; moderada 4; vigorosa 8) e categoria baixa/moderada/alta. */
export function scoreIpaq(answers: InstrumentAnswers): ScoreResult {
  const d = (k: string) => Math.min(7, num(answers[k]) ?? 0);
  const m = (k: string) => Math.min(180, num(answers[k]) ?? 0); // truncagem de 180 min/dia do protocolo
  const vig = 8 * d("vig_dias") * m("vig_min");
  const mod = 4 * d("mod_dias") * m("mod_min");
  const cam = 3.3 * d("cam_dias") * m("cam_min");
  const total = Math.round(vig + mod + cam);
  const diasTot = d("vig_dias") + d("mod_dias") + d("cam_dias");
  const alta = (d("vig_dias") >= 3 && total >= 1500) || (diasTot >= 7 && total >= 3000);
  const moderada =
    (d("vig_dias") >= 3 && m("vig_min") >= 20) ||
    (d("mod_dias") + d("cam_dias") >= 5 && Math.max(m("mod_min"), m("cam_min")) >= 30) ||
    (diasTot >= 5 && total >= 600);
  const label = alta ? "Atividade alta" : moderada ? "Atividade moderada" : "Atividade baixa";
  return {
    score: total, max: null, label, unit: " MET-min/sem", alert: null,
    parts: [
      { key: "vigorosa", label: "Vigorosa", score: Math.round(vig), max: 0, band: null },
      { key: "moderada", label: "Moderada", score: Math.round(mod), max: 0, band: null },
      { key: "caminhada", label: "Caminhada", score: Math.round(cam), max: 0, band: null },
      { key: "sentado", label: "Sentado (min/dia)", score: num(answers["sentado_min"]) ?? 0, max: 0, band: null },
    ],
  };
}

/** PROMIS (formas curtas): soma bruta (com itens invertidos) → escore T pela tabela do manual. */
export function scorePromis(scoring: InstrumentScoring, answers: InstrumentAnswers): ScoreResult {
  const fields = scoring.fields ?? [];
  const rev = new Set(scoring.reverse ?? []);
  const vals = fields.map((f) => num(answers[f]));
  if (vals.some((v) => v === null)) return { score: null, max: null, label: "Incompleto", unit: " T", alert: null, parts: [] };
  const raw = fields.reduce((a, f, i) => a + (rev.has(f) ? 6 - vals[i]! : vals[i]!), 0);
  const t = scoring.table?.[String(raw)] ?? null;
  if (t === null) return { score: null, max: null, label: "Sem tabela", unit: " T", alert: null, parts: [] };
  const alerta = scoring.alert_total && t >= scoring.alert_total.min ? scoring.alert_total.label : null;
  return {
    score: t, max: null, label: bandFor(scoring.bands, t), unit: " T", alert: alerta,
    parts: [{ key: "bruto", label: "Escore bruto", score: raw, max: fields.length * 5, band: null }],
  };
}

/** MIDAS: soma dos dias perdidos (itens 1–5). Grau I 0–5, II 6–10, III 11–20, IV ≥ 21. */
export function scoreMidas(answers: InstrumentAnswers): ScoreResult {
  if ((num(answers["gate"]) ?? 1) < 1) return { score: null, max: null, label: "Não aplicável", unit: null, alert: null, parts: [] };
  const total = [1, 2, 3, 4, 5].reduce((a, i) => a + Math.min(90, num(answers[`m${i}`]) ?? 0), 0);
  const grau = total >= 21 ? "Grau IV — incapacidade grave" : total >= 11 ? "Grau III — incapacidade moderada" : total >= 6 ? "Grau II — incapacidade leve" : "Grau I — pouca ou nenhuma incapacidade";
  return {
    score: total, max: null, label: grau, unit: " dias", alert: null,
    parts: [
      { key: "dias_cefaleia", label: "Dias com cefaleia (A)", score: num(answers["a"]) ?? 0, max: 90, band: null },
      { key: "intensidade", label: "Intensidade (B)", score: num(answers["b"]) ?? 0, max: 10, band: null },
    ],
  };
}

/**
 * Troca de instrumentos por licença: antigo → novo. Avaliações antigas continuam
 * exibidas com o nome original e não são comparadas com o novo ("instrumento alterado").
 */
export const REPLACED_INSTRUMENTS: Record<string, string> = {
  "ODI (Oswestry)": "Roland-Morris (RMDQ)",
  "ISI (insônia)": "PROMIS Distúrbio do Sono",
  "Epworth (sonolência diurna)": "PROMIS Prejuízo Relacionado ao Sono",
  "HIT-6 (impacto da cefaleia)": "MIDAS (cefaleia cervicogênica)",
  "HIT-6 (fibromialgia)": "MIDAS (fibromialgia)",
  "NDI (Neck Disability Index)": "PROMIS Função Física",
  "PSQI (qualidade do sono de Pittsburgh)": "",
};
export const INSTRUMENT_CHANGED = "instrumento alterado";
/** Nomes antigos que antecedem um instrumento atual. */
export function predecessorsOf(name: string) {
  return Object.entries(REPLACED_INSTRUMENTS).filter(([, n]) => n === name).map(([o]) => o);
}
