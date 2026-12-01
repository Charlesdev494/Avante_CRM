/**
 * Plano lombar: etapas datadas a partir da sessão 1, cálculo do alívio do
 * bloqueio, regras de resposta e alertas. Tudo determinístico — a IA não decide.
 */

export type LumbarCode = "P1" | "P1E" | "P2" | "P3" | "P4" | "P5" | "C1" | "C2" | "C3" | "C4" | "C5";
export type SpineRegion = "lombar" | "cervical";

export interface LumbarTemplate {
  code: LumbarCode;
  sessions: { no: number; label: string; hospital: boolean; offsetDays: number }[];
  /** Precisa de bloqueio diagnóstico antes da sessão 2. */
  diagnosticBlock: boolean;
  /** Tem OPME. */
  opme: boolean;
  neuroplasty: boolean;
  biologic: boolean;
  therapies: number;
  judgeLabel: string;
  region: SpineRegion;
  /** Tem radiofrequência: meses 6–12 com alerta de retorno da dor. */
  rf: boolean;
  /** Sessão que recebe checagem extra no D3 (neuroplastia / cateter de Racz). */
  d3Session: number | null;
}

const L = { region: "lombar" as const };
const C = { region: "cervical" as const };
export const LUMBAR_TEMPLATES: Record<LumbarCode, LumbarTemplate> = {
  P1: { ...L, code: "P1", sessions: [{ no: 1, label: "Peridural caudal + radicular (radioscopia)", hospital: false, offsetDays: 0 }], diagnosticBlock: false, opme: false, neuroplasty: false, biologic: false, therapies: 4, judgeLabel: "semana 4", rf: false, d3Session: null },
  P1E: { ...L, code: "P1E", sessions: [{ no: 1, label: "Peridural caudal guiada por US (consultório)", hospital: false, offsetDays: 0 }], diagnosticBlock: false, opme: false, neuroplasty: false, biologic: false, therapies: 4, judgeLabel: "semana 4", rf: false, d3Session: null },
  P2: { ...L, code: "P2", sessions: [{ no: 1, label: "Bloqueio diagnóstico (clínica)", hospital: false, offsetDays: 0 }, { no: 2, label: "Radiofrequência lombar (hospital)", hospital: true, offsetDays: 21 }], diagnosticBlock: true, opme: true, neuroplasty: false, biologic: false, therapies: 4, judgeLabel: "bloqueio no D1; RF se dor retornar", rf: true, d3Session: null },
  P3: { ...L, code: "P3", sessions: [{ no: 1, label: "Bloqueio diagnóstico (clínica)", hospital: false, offsetDays: 0 }, { no: 2, label: "Neuroplastia + RF 3 agulhas (hospital)", hospital: true, offsetDays: 21 }], diagnosticBlock: true, opme: true, neuroplasty: true, biologic: false, therapies: 6, judgeLabel: "mês 3", rf: true, d3Session: 2 },
  P4: { ...L, code: "P4", sessions: [{ no: 1, label: "Bloqueio diagnóstico (hospital)", hospital: false, offsetDays: 0 }, { no: 2, label: "Neuroplastia + RF 3 agulhas (hospital)", hospital: true, offsetDays: 21 }], diagnosticBlock: true, opme: true, neuroplasty: true, biologic: false, therapies: 6, judgeLabel: "mês 3", rf: true, d3Session: 2 },
  P5: { ...L, code: "P5", sessions: [{ no: 1, label: "PRP ou BMA — sessão 1", hospital: false, offsetDays: 0 }, { no: 2, label: "PRP ou BMA — sessão 2", hospital: false, offsetDays: 21 }], diagnosticBlock: false, opme: true, neuroplasty: false, biologic: true, therapies: 6, judgeLabel: "mês 3 (nunca antes)", rf: false, d3Session: null },
  C1: { ...C, code: "C1", sessions: [{ no: 1, label: "Bloqueio US de raiz ou facetas + planos fasciais (consultório)", hospital: false, offsetDays: 0 }], diagnosticBlock: false, opme: false, neuroplasty: false, biologic: false, therapies: 4, judgeLabel: "semana 4", rf: false, d3Session: null },
  C2: { ...C, code: "C2", sessions: [{ no: 1, label: "Peridural cervical + epidurograma + planos fasciais (hospital)", hospital: true, offsetDays: 0 }], diagnosticBlock: false, opme: false, neuroplasty: false, biologic: false, therapies: 6, judgeLabel: "semana 4", rf: false, d3Session: null },
  C3: { ...C, code: "C3", sessions: [{ no: 1, label: "Peridural cervical + radiofrequência 4 agulhas (hospital)", hospital: true, offsetDays: 0 }], diagnosticBlock: false, opme: true, neuroplasty: false, biologic: false, therapies: 6, judgeLabel: "mês 3", rf: true, d3Session: null },
  C4: { ...C, code: "C4", sessions: [{ no: 1, label: "Peridural cervical + cateter de Racz (hospital)", hospital: true, offsetDays: 0 }], diagnosticBlock: false, opme: true, neuroplasty: true, biologic: false, therapies: 6, judgeLabel: "mês 3", rf: false, d3Session: 1 },
  C5: { ...C, code: "C5", sessions: [{ no: 1, label: "Peridural cervical + cateter de Racz + RF 4 agulhas (hospital)", hospital: true, offsetDays: 0 }], diagnosticBlock: false, opme: true, neuroplasty: true, biologic: false, therapies: 6, judgeLabel: "mês 3", rf: true, d3Session: 1 },
};

/** Descobre o código pelo nome do pacote ("P1 Essencial — ...", "P3 — ..."). */
export function codeFromPackageName(name: string): LumbarCode | null {
  const c = /^C([1-5])\b/i.exec(name.trim());
  if (c) return `C${c[1]}` as LumbarCode;
  const m = /^P([1-5])(\s+Essencial)?\b/i.exec(name.trim());
  if (!m) return null;
  if (m[1] === "1" && m[2]) return "P1E";
  return `P${m[1]}` as LumbarCode;
}

export const COMPLICATION_QUESTIONS = [
  "Febre?",
  "Dor intensa e crescente no local do procedimento?",
  "Fraqueza ou dormência nova nas pernas?",
  "Alteração para urinar ou evacuar?",
  "Dor de cabeça que piora ao ficar em pé?",
];

export const COMPLICATION_QUESTIONS_CERVICAL = [
  "Fraqueza nova nos braços ou nas pernas?",
  "Dormência nova?",
  "Dor de cabeça que piora ao ficar em pé?",
  "Febre?",
  "Dor intensa e crescente no local?",
  "Dificuldade para engolir ou para respirar?",
];

const CERV_FULL = ["NRS dor cervical", "NDI (Neck Disability Index)", "PGIC (percepção global de mudança)", "PROMIS Distúrbio do Sono", "PHQ-9 (sintomas depressivos)", "GAD-7 (sintomas de ansiedade)", "Força funcional (núcleo + módulo cervical)"];
export const REVIEW_INSTRUMENTS_CERVICAL: Record<string, string[]> = {
  s2: ["NRS dor cervical", "PGIC (percepção global de mudança)"],
  s4: ["NRS dor cervical", "NDI (Neck Disability Index)", "PGIC (percepção global de mudança)"],
  m3: CERV_FULL,
  m6: CERV_FULL,
  m12: ["NRS dor cervical", "NDI (Neck Disability Index)", "PGIC (percepção global de mudança)"],
};

export const REVIEW_INSTRUMENTS: Record<string, string[]> = {
  s2: ["NRS dor lombar", "PGIC (percepção global de mudança)", "Adesão"],
  s4: ["NRS dor lombar", "Roland-Morris (RMDQ)", "PGIC (percepção global de mudança)"],
  m1: ["NRS dor lombar", "Roland-Morris (RMDQ)", "PGIC (percepção global de mudança)"],
  m3: ["NRS dor lombar", "Roland-Morris (RMDQ)", "PGIC (percepção global de mudança)", "PROMIS Distúrbio do Sono", "PHQ-9 (sintomas depressivos)", "GAD-7 (sintomas de ansiedade)", "Força funcional"],
  m6: ["NRS dor lombar", "Roland-Morris (RMDQ)", "PGIC (percepção global de mudança)", "PROMIS Distúrbio do Sono", "PHQ-9 (sintomas depressivos)", "GAD-7 (sintomas de ansiedade)", "Força funcional"],
  m12: ["NRS dor lombar", "Roland-Morris (RMDQ)", "PGIC (percepção global de mudança)", "Retorno ao trabalho/atividades"],
};

export interface PlannedStep {
  kind: "orientacao" | "sessao" | "checagem" | "terapia" | "reavaliacao" | "adesao";
  label: string;
  session_no: number | null;
  due_date: string;
  status: "pendente" | "aguardando";
  requires_opme: boolean;
  instruments: string[];
  sort: number;
}

function addDays(iso: string, d: number) {
  const dt = new Date(`${iso}T12:00:00`);
  dt.setDate(dt.getDate() + d);
  return dt.toISOString().slice(0, 10);
}

/** Gera todas as etapas do plano a partir da data da sessão 1. */
export function buildLumbarSteps(code: LumbarCode, session1: string): PlannedStep[] {
  const t = LUMBAR_TEMPLATES[code];
  const out: PlannedStep[] = [];
  let sort = 0;
  const push = (s: Omit<PlannedStep, "sort">) => out.push({ ...s, sort: (sort += 10) });

  for (const s of t.sessions) {
    const date = addDays(session1, s.offsetDays);
    const waits = t.diagnosticBlock && s.no === 2;
    push({ kind: "orientacao", label: `Orientações pré-procedimento (sessão ${s.no})`, session_no: s.no, due_date: addDays(date, -2), status: waits ? "aguardando" : "pendente", requires_opme: false, instruments: [] });
    push({ kind: "sessao", label: s.label, session_no: s.no, due_date: date, status: waits ? "aguardando" : "pendente", requires_opme: s.hospital && t.opme, instruments: [] });
    if (t.biologic) {
      push({ kind: "checagem", label: `Checagem D2–D3 (dor reacional é esperada) — sessão ${s.no}`, session_no: s.no, due_date: addDays(date, 2), status: "pendente", requires_opme: false, instruments: [] });
    } else {
      push({ kind: "checagem", label: `Checagem de complicações D1 — sessão ${s.no}`, session_no: s.no, due_date: addDays(date, 1), status: waits ? "aguardando" : "pendente", requires_opme: false, instruments: [] });
      if (t.d3Session === s.no) {
        push({ kind: "checagem", label: `Checagem de complicações D3 (${t.region === "cervical" ? "cateter de Racz" : "neuroplastia"})`, session_no: s.no, due_date: addDays(date, 3), status: waits ? "aguardando" : "pendente", requires_opme: false, instruments: [] });
      }
    }
  }

  const last = addDays(session1, t.sessions[t.sessions.length - 1]!.offsetDays);
  push({ kind: "terapia", label: `Iniciar terapias físicas (${t.therapies} sessões, 1–2/semana) entre D3 e D14`, session_no: null, due_date: addDays(last, 3), status: "pendente", requires_opme: false, instruments: [] });

  const reviews: [string, string, number][] = [
    ["s2", "Reavaliação semana 2", 14],
    ["s4", "Reavaliação semana 4", 28],
    ...(t.biologic ? ([["m1", "Reavaliação mês 1", 30]] as [string, string, number][]) : []),
    ["m3", "Reavaliação mês 3 (completa)", 90],
    ["m6", "Reavaliação mês 6 (completa)", 180],
    ["m12", "Reavaliação mês 12", 365],
  ];
  for (const [k, label, d] of reviews) {
    const inst = t.region === "cervical" ? REVIEW_INSTRUMENTS_CERVICAL : REVIEW_INSTRUMENTS;
    push({ kind: "reavaliacao", label, session_no: null, due_date: addDays(last, d), status: "pendente", requires_opme: false, instruments: inst[k] ?? [] });
  }
  for (let w = 1; w <= 12; w++) {
    push({ kind: "adesao", label: `Check-in de exercícios em casa — semana ${w}`, session_no: null, due_date: addDays(last, 7 * w), status: "pendente", requires_opme: false, instruments: [] });
  }
  return out.sort((a, b) => a.due_date.localeCompare(b.due_date) || a.sort - b.sort);
}

export type StepVisual = "feito" | "pendente" | "atrasado" | "aguardando" | "cancelado";

export function stepVisual(s: { status: string; due_date: string }, today = new Date().toISOString().slice(0, 10)): StepVisual {
  if (s.status === "feito") return "feito";
  if (s.status === "cancelado") return "cancelado";
  if (s.status === "aguardando") return "aguardando";
  return s.due_date < today ? "atrasado" : "pendente";
}

/** Alívio do bloqueio: (pré − pós) / pré × 100. */
export function blockRelief(pre: number, post: number): number | null {
  if (!(pre > 0)) return null;
  return Math.round(((pre - post) / pre) * 1000) / 10;
}

export function blockSuggestion(relief: number | null, threshold: number) {
  if (relief === null) return "Sem dor basal — revisar registro";
  return relief >= threshold
    ? "Bloqueio positivo — liberar sessão 2"
    : "Bloqueio negativo — revisão diagnóstica";
}

export interface ResponseInput {
  code: LumbarCode;
  nrsBase: number | null;
  nrsNow: number | null;
  nrsPrev: number | null;
  odiBase: number | null;
  odiNow: number | null;
  monthsSinceLast: number;
  pgicWorse: boolean;
  /** "promis" quando a função vem do PROMIS Função Física (maior = melhor). */
  funcKind?: "promis" | null;
}

export interface ResponseResult {
  status: "respondedor" | "nao_respondedor" | "indefinido";
  nrsDropPct: number | null;
  odiDrop: number | null;
  cards: { tone: "ok" | "soon" | "late"; text: string }[];
}

/** Regras do item 7 do documento. */
export function evaluateResponse(i: ResponseInput): ResponseResult {
  const cards: ResponseResult["cards"] = [];
  const nrsDropPct =
    i.nrsBase && i.nrsNow !== null ? Math.round(((i.nrsBase - i.nrsNow) / i.nrsBase) * 100) : null;
  const odiDrop = i.odiBase !== null && i.odiNow !== null ? i.odiBase - i.odiNow : null;
  const region = LUMBAR_TEMPLATES[i.code]?.region ?? "lombar";
  // Lombar (Roland-Morris 0–24): queda ≥ 5 pontos ou ≥ 30%. Cervical (NDI): queda ≥ 10 pontos.
  // PROMIS Função Física (maior = melhor) não entra aqui: resposta pela dor.
  const funcResp =
    odiDrop === null || i.funcKind === "promis"
      ? false
      : region === "lombar"
        ? odiDrop >= 5 || (i.odiBase! > 0 && odiDrop / i.odiBase! >= 0.3)
        : odiDrop >= 10;
  const resp = (nrsDropPct ?? 0) >= 30 || funcResp;
  let status: ResponseResult["status"] = nrsDropPct === null && odiDrop === null ? "indefinido" : resp ? "respondedor" : "nao_respondedor";

  if ((nrsDropPct ?? 0) >= 50) cards.push({ tone: "ok", text: "Resposta substancial — considerar redução de medicação (decisão médica)." });
  if (status === "nao_respondedor") {
    if (i.code === "P5" && i.monthsSinceLast < 3) {
      status = "indefinido";
    } else {
      cards.push({ tone: "late", text: "Não respondedor — voltar para revisão médica." });
    }
  }
  if (i.nrsPrev !== null && i.nrsNow !== null && i.nrsNow - i.nrsPrev >= 2) cards.push({ tone: "late", text: "Piora de 2 pontos ou mais na dor — alertar o médico." });
  if (i.pgicWorse) cards.push({ tone: "late", text: "PGIC \"pior\" — alertar o médico." });
  if (LUMBAR_TEMPLATES[i.code]?.rf && i.monthsSinceLast >= 6 && i.nrsBase && i.nrsNow !== null && i.nrsNow >= 0.7 * i.nrsBase) {
    cards.push({ tone: "late", text: "Retorno da dor — avaliar nova RF." });
  }
  return { status, nrsDropPct, odiDrop, cards };
}

/** Âncoras do hexágono lombar (piso → corte 50 → referência 100). Marcadas "revisar". */
export const LUMBAR_AXES = [
  { key: "dor", label: "Controle da dor", source: "NRS dor lombar", floor: 10, cut: 5, ref: 0 },
  { key: "funcao", label: "Atividades do dia a dia", source: "Roland-Morris (RMDQ)", floor: 24, cut: 12, ref: 0 },
  { key: "forca_tronco", label: "Força do tronco", source: null, floor: 0, cut: 0, ref: 0 },
  { key: "sono", label: "Sono", source: "PROMIS Distúrbio do Sono", floor: 80, cut: 60, ref: 40 },
  { key: "humor", label: "Humor", source: "PHQ-9 (sintomas depressivos)", floor: 27, cut: 10, ref: 0 },
  { key: "confianca", label: "Confiança no movimento", source: "STarT Back:psico", floor: 5, cut: 4, ref: 0 },
] as const;

/** Hexágono cervical. Âncoras marcadas "revisar". */
export const CERVICAL_AXES = [
  { key: "dor", label: "Controle da dor", source: "NRS dor cervical", floor: 10, cut: 5, ref: 0 },
  { key: "funcao", label: "Atividades do dia a dia", source: "NDI (Neck Disability Index)", floor: 80, cut: 40, ref: 0,
    alt: { source: "PROMIS Função Física", floor: 20, cut: 40, ref: 55 } },
  { key: "forca_pescoco", label: "Força do pescoço e ombros", source: null, floor: 0, cut: 0, ref: 0 },
  { key: "sono", label: "Sono", source: "PROMIS Distúrbio do Sono", floor: 80, cut: 60, ref: 40 },
  { key: "humor", label: "Humor", source: "PHQ-9 (sintomas depressivos)", floor: 27, cut: 10, ref: 0 },
  { key: "confianca", label: "Confiança no movimento", source: "Keele STarT MSK", floor: 12, cut: 8, ref: 0 },
] as const;

export const REGION_SERIES: Record<SpineRegion, { nrs: string; func: string; funcLabel: string; funcMax: number; alt: { func: string; funcLabel: string; funcMax: number } | null }> = {
  lombar: { nrs: "NRS dor lombar", func: "Roland-Morris (RMDQ)", funcLabel: "Roland-Morris (0–24)", funcMax: 24, alt: null },
  cervical: { nrs: "NRS dor cervical", func: "NDI (Neck Disability Index)", funcLabel: "NDI (0–100%)", funcMax: 100, alt: { func: "PROMIS Função Física", funcLabel: "PROMIS Função Física (T, maior = melhor)", funcMax: 80 } },
};

/** Interpolação linear piso→corte→referência, 0–100. */
export function anchorScore(v: number, floor: number, cut: number, ref: number): number {
  const lerp = (x: number, a: number, b: number, ya: number, yb: number) =>
    ya + ((x - a) / (b - a)) * (yb - ya);
  const dir = ref < floor ? -1 : 1;
  if (dir === -1) {
    if (v >= floor) return 0;
    if (v <= ref) return 100;
    return Math.round(v >= cut ? lerp(v, floor, cut, 0, 50) : lerp(v, cut, ref, 50, 100));
  }
  if (v <= floor) return 0;
  if (v >= ref) return 100;
  return Math.round(v <= cut ? lerp(v, floor, cut, 0, 50) : lerp(v, cut, ref, 50, 100));
}

/**
 * Agendamentos sugeridos das terapias: 2 por semana (intervalos de 3 e 4 dias),
 * começando no D7 após a última sessão (dentro da janela D3–D14).
 * A secretária confirma ou ajusta cada horário.
 */
export function suggestTherapyDates(lastSession: string, n: number, startOffset = 7): string[] {
  const out: string[] = [];
  let d = startOffset;
  for (let i = 0; i < n; i++) {
    out.push(addDays(lastSession, d));
    d += i % 2 === 0 ? 3 : 4;
  }
  return out;
}

export function lastSessionDate(code: LumbarCode, session1: string) {
  const t = LUMBAR_TEMPLATES[code];
  return addDays(session1, t.sessions[t.sessions.length - 1]!.offsetDays);
}

/**
 * Âncoras já definidas para os hexágonos ainda não construídos (fibromialgia e cefaleia).
 * Eixo "sono" usa PROMIS Distúrbio do Sono; "impacto" da cefaleia usa MIDAS.
 */
export const PENDING_HEX_ANCHORS = {
  sono_promis: { source: "PROMIS Distúrbio do Sono", floor: 80, cut: 60, ref: 40 },
  impacto_midas: { source: "MIDAS", floor: 40, cut: 21, ref: 0 },
} as const;
