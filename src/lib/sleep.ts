/** Painel de sono: instrumentos aplicados e diário de sono acompanhado dia a dia. */

export const SLEEP_PANEL = "sono";
export const GENERAL_PANEL = "geral";

/** Nome exato do ISI mantido da lista geral, para não quebrar o histórico já registrado. */
export const SLEEP_ISI = "PROMIS Distúrbio do Sono";
/** Instrumentos antigos (licença paga), mantidos só para exibir o histórico. */
export const SLEEP_ISI_LEGACY = "ISI (insônia)";
export const SLEEP_EPWORTH_LEGACY = "Epworth (sonolência diurna)";
export const SLEEP_PSQI_LEGACY = "PSQI (qualidade do sono de Pittsburgh)";

export const SLEEP_DIARY_NAME = "Diário de sono (7 dias)";

export const SLEEP_DIARY_DAYS = 7;

export const SLEEP_CATALOG = [
  SLEEP_ISI,
  "PROMIS Prejuízo Relacionado ao Sono",
  "STOP-Bang (risco de apneia)",
  SLEEP_DIARY_NAME,
] as const;

export const SLEEP_PLAN_LABEL = "Plano sono completo";

export const SLEEP_PLAN_TESTS = [
  SLEEP_ISI,
  "PROMIS Prejuízo Relacionado ao Sono",
  "STOP-Bang (risco de apneia)",
  SLEEP_DIARY_NAME,
] as const;

export const SLEEP_TRIAGE_LABEL = "Sono — triagem inicial";

/** Padrão do Dia 0: só o essencial. Epworth e diário entram por escolha do médico. */
export const SLEEP_TRIAGE_TESTS = [SLEEP_ISI, "STOP-Bang (risco de apneia)"] as const;

/** Nas reavaliações D30/D90 só o ISI é repetido. */
export const SLEEP_CADENCE_TESTS = [SLEEP_ISI] as const;

export function hasSleepCadence(name: string) {
  return (SLEEP_CADENCE_TESTS as readonly string[]).includes(name);
}

/** Prazo sugerido para os instrumentos de sono. */
export const SLEEP_DEFAULT_DAYS = 7;

/** O diário não é resposta única: tem um registro por dia. */
export function isSleepDiary(name: string) {
  return /di[áa]rio de sono/i.test(name);
}

/** Janela do diário: 10 dias para caber 7 noites. */
export const SLEEP_DIARY_WINDOW_DAYS = 10;
/** Diário só vale com pelo menos 5 noites registradas. */
export const SLEEP_DIARY_MIN_NIGHTS = 5;
/** Reaplicação do PSQI como desfecho: 12 semanas. */
export const SLEEP_PSQI = "PSQI (qualidade do sono de Pittsburgh)";
export const SLEEP_PSQI_REPEAT_DAYS = 84;
export const SLEEP_EPWORTH = "PROMIS Prejuízo Relacionado ao Sono";
export const SLEEP_STOPBANG = "STOP-Bang (risco de apneia)";
/** ISI respondido há menos disso não é reenviado. */
export const SLEEP_ISI_REUSE_DAYS = 14;

/** Classes de medicação que pesam no escalonamento e nos alertas (editar aqui). */
export const SEDATIVE_CLASSES: { label: string; terms: string[] }[] = [
  { label: "opioide", terms: ["opioide", "opióide", "morfina", "tramadol", "codeína", "codeina", "oxicodona", "metadona", "tapentadol", "fentanil", "buprenorfina"] },
  { label: "gabapentinoide", terms: ["gabapentin", "pregabalin", "lyrica"] },
  { label: "benzodiazepínico", terms: ["benzodiazep", "clonazepam", "rivotril", "diazepam", "alprazolam", "lorazepam", "bromazepam", "midazolam"] },
  { label: "hipnótico Z", terms: ["zolpidem", "zopiclona", "eszopiclona", "zaleplon", "stilnox"] },
];

function norm(t: string) {
  return t.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
}

/** Classes sedativas encontradas no texto de medicações em uso. */
export function sedativeClasses(meds: string | null | undefined): string[] {
  if (!meds) return [];
  const t = norm(meds);
  return SEDATIVE_CLASSES.filter((c) => c.terms.some((x) => t.includes(norm(x)))).map(
    (c) => c.label,
  );
}

export interface SleepDiaryEntry {
  id: string;
  questionnaire_id: string;
  patient_id: string;
  entry_date: string;
  /** Hora que deitou. */
  bed_time: string | null;
  /** Hora que tentou dormir. */
  sleep_time: string | null;
  /** Hora que acordou definitivamente. */
  wake_time: string | null;
  out_of_bed_time: string | null;
  latency_min: number | null;
  waso_min: number | null;
  awakenings: number | null;
  naps_min: number | null;
  /** Qualidade da noite, 1 a 5. */
  quality: number | null;
  pain_bed: number | null;
  pain_wake: number | null;
  used_sleep_med: boolean | null;
  notes: string | null;
  created_at: string;
}

function minutesOf(t: string | null) {
  if (!t) return null;
  const parts = t.split(":").map(Number);
  const h = parts[0];
  const m = parts[1];
  if (h == null || m == null || Number.isNaN(h) || Number.isNaN(m)) return null;
  return h * 60 + m;
}

/** Intervalo em minutos entre dois horários, tratando a virada da meia-noite. */
function span(a: string | null, b: string | null) {
  const x = minutesOf(a);
  const y = minutesOf(b);
  if (x == null || y == null) return null;
  return y >= x ? y - x : 1440 - x + y;
}

/** Cálculos de uma noite: TNC, TTS (min) e eficiência (%). */
export function nightMetrics(e: SleepDiaryEntry) {
  const tnc = span(e.bed_time, e.out_of_bed_time ?? e.wake_time);
  const bruto = span(e.sleep_time, e.wake_time);
  const tts = bruto == null ? null : Math.max(0, bruto - (e.latency_min ?? 0) - (e.waso_min ?? 0));
  const eficiencia = tts != null && tnc ? Math.round((tts / tnc) * 1000) / 10 : null;
  return { tnc, tts, eficiencia };
}

/** Horas dormidas na noite (TTS). */
export function sleptHours(entry: SleepDiaryEntry) {
  const { tts } = nightMetrics(entry);
  return tts == null ? null : tts / 60;
}

function avg(list: number[]) {
  return list.length ? list.reduce((a, b) => a + b, 0) / list.length : null;
}
function nums<T>(list: T[], f: (x: T) => number | null | undefined) {
  return list.map(f).filter((v): v is number => typeof v === "number" && Number.isFinite(v));
}

export function diarySummary(entries: SleepDiaryEntry[]) {
  const m = entries.map(nightMetrics);
  const deitar = nums(entries, (e) => {
    const x = minutesOf(e.bed_time);
    // Horários depois da meia-noite contam como "tarde" (ex.: 01:00 = 25:00).
    return x == null ? null : x < 720 ? x + 1440 : x;
  });
  const media = avg(deitar);
  const dp =
    media != null && deitar.length > 1
      ? Math.sqrt(deitar.reduce((a, x) => a + (x - media) ** 2, 0) / (deitar.length - 1))
      : null;
  const tts = avg(nums(m, (x) => x.tts));
  return {
    nights: entries.length,
    valid: entries.length >= SLEEP_DIARY_MIN_NIGHTS,
    avgHours: tts == null ? null : tts / 60,
    avgTtsMin: tts,
    avgLatency: avg(nums(entries, (e) => e.latency_min)),
    avgWaso: avg(nums(entries, (e) => e.waso_min)),
    avgEfficiency: avg(nums(m, (x) => x.eficiencia)),
    avgAwakenings: avg(nums(entries, (e) => e.awakenings)),
    avgQuality: avg(nums(entries, (e) => e.quality)),
    avgPainBed: avg(nums(entries, (e) => e.pain_bed)),
    avgPainWake: avg(nums(entries, (e) => e.pain_wake)),
    bedTimeSdMin: dp,
  };
}

/** Alertas do diário: TTS médio abaixo de 4 h. */
export function diaryAlert(summary: ReturnType<typeof diarySummary>) {
  return summary.avgTtsMin != null && summary.avgTtsMin < 240
    ? "Tempo total de sono médio abaixo de 4 h."
    : null;
}
