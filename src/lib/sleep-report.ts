/**
 * Relatórios de sono: tudo aqui é calculado por código. A IA só redige o texto
 * a partir do JSON montado por buildSleepPayload.
 */
import {
  SLEEP_EPWORTH,
  SLEEP_ISI,
  SLEEP_PSQI,
  SLEEP_STOPBANG,
  diaryAlert,
  diarySummary,
  nightMetrics,
  sedativeClasses,
  type SleepDiaryEntry,
} from "@/lib/sleep";
import {
  SLEEP_HEX_PROMPT_EXTRA,
  anchorScore,
  badNightPainCorrelation,
  sleepHexAxes,
  DEFAULT_ANCHORS,
  type SleepAnchor,
  type SleepAxis,
} from "@/lib/sleep-hexagon";

export type SleepReportKind = "R1" | "R2" | "R3" | "R4";

export const SLEEP_REPORT_TITLES: Record<SleepReportKind, string> = {
  R1: "Seu sono: primeira avaliação",
  R2: "Seu sono em 7 noites",
  R3: "Seu plano de cuidado do sono",
  R4: "Evolução do seu sono",
};

export const SLEEP_CONDUTAS = [
  { key: "plano_sono_completo", label: "Plano sono completo (diário de 7 noites e Epworth)" },
  { key: "polissonografia", label: "Polissonografia" },
  { key: "higiene_sono", label: "Orientações de higiene do sono" },
  { key: "tcc_i", label: "Terapia cognitivo-comportamental para insônia (TCC-I)" },
  { key: "revisao_medicacoes", label: "Revisão das medicações pelo médico" },
  { key: "reavaliacao_6_semanas", label: "Reavaliação em 6 semanas" },
  { key: "reavaliacao_12_semanas", label: "Reavaliação em 12 semanas" },
] as const;

export type Semaforo = "verde" | "amarelo" | "laranja" | "vermelho";

export interface SleepResponseLike {
  questionnaire_name: string;
  score: number | null;
  submitted_at: string;
  payload: unknown;
}

interface Resultado {
  label?: string | null;
  alert?: string | null;
  components?: Record<string, number>;
}
function res(r?: SleepResponseLike): Resultado {
  return ((r?.payload as { resultado?: Resultado } | null)?.resultado ?? {}) as Resultado;
}
function ans(r?: SleepResponseLike): Record<string, unknown> {
  return ((r?.payload as { answers?: Record<string, unknown> } | null)?.answers ?? {}) as Record<
    string,
    unknown
  >;
}
function byName(responses: SleepResponseLike[], name: string) {
  return responses
    .filter((r) => r.questionnaire_name === name && r.score != null)
    .sort((a, b) => b.submitted_at.localeCompare(a.submitted_at));
}

/** PROMIS (escore T): < 55 normal | 55–59,9 leve | 60–69,9 moderado | ≥ 70 grave. */
function corT(v: number): Semaforo {
  return v < 55 ? "verde" : v < 60 ? "amarelo" : v < 70 ? "laranja" : "vermelho";
}
const corIsi = corT;
function corSb(v: number, alto: boolean): Semaforo {
  return alto || v >= 5 ? "vermelho" : v >= 3 ? "laranja" : "verde";
}
const corEpw = corT;
function corPsqi(v: number): Semaforo {
  return v <= 5 ? "verde" : v <= 10 ? "amarelo" : "laranja";
}

export interface InstrumentBlock {
  total: number;
  max: number;
  faixa: string;
  cor: Semaforo;
  data: string;
}

/** Regras de escalonamento (sugestão; o médico confirma). */
export function sleepEscalation(
  responses: SleepResponseLike[],
  patient: {
    main_condition?: string | null;
    procedure_suggested?: string | null;
    current_medications?: string | null;
  },
) {
  const isi = byName(responses, SLEEP_ISI)[0];
  const sb = byName(responses, SLEEP_STOPBANG)[0];
  const isiScore = isi?.score ?? null;
  const isiAns = ans(isi);
  const sbScore = sb?.score ?? null;
  const sbAlto = res(sb).label === "Alto";
  const meds = sedativeClasses(patient.current_medications);
  const dx = `${patient.main_condition ?? ""}`.toLowerCase();
  const fibro = /fibromialg|sensibiliza/.test(dx);
  const sedacao = /seda/.test(`${patient.procedure_suggested ?? ""}`.toLowerCase());

  const plano: string[] = [];
  if (isiScore != null && isiScore >= 60) plano.push(`PROMIS Distúrbio do Sono T ${isiScore} (≥ 60)`);
  if (isiScore != null && isiScore >= 55 && isiScore < 60 && isiAns["queixa_sono"] === "Sim")
    plano.push(`PROMIS Distúrbio do Sono T ${isiScore} com queixa de sono`);
  if ((sbScore != null && sbScore >= 3) || sbAlto)
    plano.push(`STOP-Bang ${sbScore}${sbAlto ? " (alto)" : ""}`);
  if (meds.length) plano.push(`Em uso: ${meds.join(", ")}`);
  if (fibro) plano.push("Fibromialgia / sensibilização central");
  if (sedacao && sbScore != null && sbScore >= 3)
    plano.push("Procedimento com sedação e STOP-Bang ≥ 3");

  // PSQI removido (licença paga): não há mais sugestão de PSQI; o diário continua.
  const psqi: string[] = [];

  return { plano, psqi };
}

export interface SleepPayload {
  tipo: SleepReportKind;
  titulo: string;
  paciente: { primeiro_nome: string };
  isi: InstrumentBlock | null;
  stopbang: InstrumentBlock | null;
  epworth: InstrumentBlock | null;
  psqi: (InstrumentBlock & { componentes: Record<string, number> }) | null;
  diario: null | {
    noites: number;
    valido: boolean;
    latencia_min: number | null;
    waso_min: number | null;
    tts_h: number | null;
    eficiencia_pct: number | null;
    despertares: number | null;
    variacao_hora_deitar_min: number | null;
    dor_ao_deitar: number | null;
    dor_ao_acordar: number | null;
    noites_detalhe: { data: string; tts_h: number | null; eficiencia: number | null; dor_ao_acordar: number | null }[];
    correlacao_noite_ruim_dor: boolean | null;
  };
  /** Eixos completos (técnico + paciente, valor bruto, fonte). Só com diário válido. */
  hexagono_detalhe?: SleepAxis[] | null;
  hexagono_anterior?: SleepAxis[] | null;
  hexagono_sono?: { chave: string; rotulo_paciente: string; nota: number | null; nota_anterior: number | null }[] | null;
  eixos_fortes?: string[];
  eixos_atencao?: string[];
  fonte_respiracao?: string;
  versao_ancoras?: string;
  /** Triagem inicial: 2 barras 0–100 (ISI e STOP-Bang). */
  barras_triagem?: { rotulo: string; rotulo_paciente: string; nota: number }[] | null;
  gatilhos: string[];
  alertas: string[];
  conduta: string[];
  anterior: null | {
    isi?: { antes: number; agora: number; delta: number; resposta_relevante: boolean; remissao: boolean };
    psqi?: { antes: number; agora: number; delta: number };
    epworth?: { antes: number; agora: number; delta: number };
  };
}

const r1 = (v: number | null) => (v == null ? null : Math.round(v * 10) / 10);

export function buildSleepPayload(opts: {
  kind: SleepReportKind;
  firstName: string;
  responses: SleepResponseLike[];
  diary: SleepDiaryEntry[];
  patient: { main_condition?: string | null; procedure_suggested?: string | null; current_medications?: string | null };
  conduta: string[];
  anchors?: SleepAnchor[];
  psg?: { psg_iah: number | null; cpap_adherent: boolean; psg_iah_residual: number | null };
  previousHex?: SleepAxis[] | null;
}): { payload: SleepPayload; needsApproval: boolean; reasons: string[] } {
  const { responses, diary } = opts;
  const isiL = byName(responses, SLEEP_ISI);
  const sbL = byName(responses, SLEEP_STOPBANG);
  const epL = byName(responses, SLEEP_EPWORTH);
  const psL: SleepResponseLike[] = []; // PSQI removido (licença paga)
  const d = (r: SleepResponseLike) => r.submitted_at.slice(0, 10);

  const isi = isiL[0]
    ? { total: isiL[0].score!, max: 80, faixa: res(isiL[0]).label ?? "", cor: corIsi(isiL[0].score!), data: d(isiL[0]) }
    : null;
  const sbAlto = res(sbL[0]).label === "Alto";
  const stopbang = sbL[0]
    ? { total: sbL[0].score!, max: 8, faixa: res(sbL[0]).label ?? "", cor: corSb(sbL[0].score!, sbAlto), data: d(sbL[0]) }
    : null;
  const epworth = epL[0]
    ? { total: epL[0].score!, max: 80, faixa: res(epL[0]).label ?? "", cor: corEpw(epL[0].score!), data: d(epL[0]) }
    : null;
  const psqi = psL[0]
    ? {
        total: psL[0].score!,
        max: 21,
        faixa: res(psL[0]).label ?? "",
        cor: corPsqi(psL[0].score!),
        data: d(psL[0]),
        componentes: res(psL[0]).components ?? {},
      }
    : null;

  let diario: SleepPayload["diario"] = null;
  if (diary.length) {
    const s = diarySummary(diary);
    diario = {
      noites: s.nights,
      valido: s.valid,
      latencia_min: r1(s.avgLatency),
      waso_min: r1(s.avgWaso),
      tts_h: r1(s.avgHours),
      eficiencia_pct: r1(s.avgEfficiency),
      despertares: r1(s.avgAwakenings),
      variacao_hora_deitar_min: r1(s.bedTimeSdMin),
      dor_ao_deitar: r1(s.avgPainBed),
      dor_ao_acordar: r1(s.avgPainWake),
      noites_detalhe: [...diary]
        .sort((a, b) => a.entry_date.localeCompare(b.entry_date))
        .map((e) => {
          const m = nightMetrics(e);
          return { data: e.entry_date, tts_h: m.tts == null ? null : r1(m.tts / 60), eficiencia: m.eficiencia, dor_ao_acordar: e.pain_wake };
        }),
      correlacao_noite_ruim_dor: badNightPainCorrelation(diary),
    };
  }

  const alertas: string[] = [];
  for (const r of [isiL[0], sbL[0], epL[0], psL[0]]) {
    const a = res(r).alert;
    if (a) alertas.push(a);
  }
  const meds = sedativeClasses(opts.patient.current_medications);
  if (stopbang && stopbang.total >= 3 && meds.length)
    alertas.push(`STOP-Bang ≥ 3 com uso de ${meds.join(", ")}.`);
  if (diary.length) {
    const da = diaryAlert(diarySummary(diary));
    if (da) alertas.push(da);
  }

  let anterior: SleepPayload["anterior"] = null;
  if (opts.kind === "R4") {
    anterior = {};
    if (isiL[1] && isiL[0]) {
      const delta = isiL[0].score! - isiL[1].score!;
      anterior.isi = {
        antes: isiL[1].score!,
        agora: isiL[0].score!,
        delta,
        resposta_relevante: delta <= -5,
        remissao: isiL[0].score! < 55,
      };
    }
    if (psL[1] && psL[0]) anterior.psqi = { antes: psL[1].score!, agora: psL[0].score!, delta: psL[0].score! - psL[1].score! };
    if (epL[1] && epL[0]) anterior.epworth = { antes: epL[1].score!, agora: epL[0].score!, delta: epL[0].score! - epL[1].score! };
  }

  const gatilhos = sleepEscalation(responses, opts.patient).plano;

  // Hexágono do Sono: só com diário válido (plano completo). Triagem: 2 barras.
  const anchors = opts.anchors?.length ? opts.anchors : DEFAULT_ANCHORS;
  let hex: Partial<SleepPayload> = {};
  if (diario?.valido) {
    const h = sleepHexAxes(
      {
        isi: isi?.total ?? null,
        epworth: epworth?.total ?? null,
        stopbang: stopbang?.total ?? null,
        eficiencia: diario.eficiencia_pct,
        tts_h: diario.tts_h,
        regularidade_min: diario.variacao_hora_deitar_min,
        psg_iah: opts.psg?.psg_iah ?? null,
        cpap_adherent: opts.psg?.cpap_adherent ?? false,
        psg_iah_residual: opts.psg?.psg_iah_residual ?? null,
      },
      anchors,
    );
    const prev = opts.previousHex ?? null;
    const scored = h.axes.filter((a) => a.nota != null);
    hex = {
      hexagono_detalhe: h.axes,
      hexagono_anterior: prev,
      hexagono_sono: h.axes.map((a) => ({
        chave: a.chave,
        rotulo_paciente: a.rotulo_paciente,
        nota: a.nota,
        nota_anterior: prev?.find((x) => x.chave === a.chave)?.nota ?? null,
      })),
      eixos_fortes: [...scored].sort((a, b) => b.nota! - a.nota!).slice(0, 2).map((a) => a.rotulo_paciente),
      eixos_atencao: scored.filter((a) => a.nota! < 50).map((a) => a.rotulo_paciente),
      fonte_respiracao: h.fonte_respiracao,
      versao_ancoras: h.versao,
    };
  } else {
    const A = (k: string) => anchors.find((a) => a.axis === k) ?? DEFAULT_ANCHORS.find((a) => a.axis === k)!;
    const bars = [];
    if (isi) bars.push({ rotulo: "Distúrbio do sono (PROMIS)", rotulo_paciente: "Facilidade para dormir", nota: anchorScore(isi.total, A("insonia")) });
    if (stopbang) bars.push({ rotulo: "Risco de apneia", rotulo_paciente: "Respiração no sono", nota: anchorScore(stopbang.total, A("via_aerea")) });
    hex = { barras_triagem: bars.length ? bars : null };
  }

  // Regra de envio: normal/leve sem alerta sai liberado; o resto vai para aprovação.
  const reasons: string[] = [];
  if (alertas.length) reasons.push("Há alertas");
  if (isi && isi.total >= 60) reasons.push(`Distúrbio do sono ${isi.faixa.toLowerCase()}`);
  if (stopbang && stopbang.cor !== "verde") reasons.push(`STOP-Bang ${stopbang.faixa.toLowerCase()}`);
  if (epworth && epworth.total >= 60) reasons.push(`Prejuízo diurno: ${epworth.faixa.toLowerCase()}`);
  if (psqi && psqi.total > 5) reasons.push("PSQI: má qualidade do sono");
  if (diario && diario.eficiencia_pct != null && diario.eficiencia_pct < 85) reasons.push("Eficiência do sono alterada");
  if (opts.kind === "R3") reasons.push("Plano de cuidado definido pelo médico");

  return {
    payload: {
      tipo: opts.kind,
      titulo: SLEEP_REPORT_TITLES[opts.kind],
      paciente: { primeiro_nome: opts.firstName },
      isi,
      stopbang,
      epworth,
      psqi,
      diario,
      gatilhos,
      alertas,
      conduta: opts.conduta.map((k) => SLEEP_CONDUTAS.find((c) => c.key === k)?.label ?? k),
      anterior,
      ...hex,
    },
    needsApproval: reasons.length > 0,
    reasons,
  };
}

/** O que falta para gerar cada tipo. */
export function missingFor(kind: SleepReportKind, p: SleepPayload): string | null {
  if (kind === "R1" && !p.isi && !p.stopbang) return "Ainda não há PROMIS Distúrbio do Sono nem STOP-Bang respondidos.";
  if (kind === "R2" && (!p.diario?.valido || !p.epworth))
    return "O R2 precisa do PROMIS Prejuízo Relacionado ao Sono respondido e do diário com pelo menos 5 noites.";
  if (kind === "R3" && !p.conduta.length) return "Marque ao menos um item da conduta.";
  if (kind === "R4" && !p.anterior?.isi && !p.anterior?.psqi && !p.anterior?.epworth)
    return "O R4 precisa de pelo menos duas aplicações do mesmo instrumento PROMIS (avaliações com ISI/Epworth antigos não são comparadas — instrumento alterado).";
  return null;
}

export const SLEEP_PATIENT_PROMPT = `Você redige relatórios de sono para pacientes da AVANTE, clínica especializada em dor crônica. Receberá um JSON com escores já calculados.
Regras obrigatórias:
- Nunca recalcule, arredonde ou altere números. Use exatamente os do JSON. Não cite instrumentos ausentes (null).
- Português do Brasil, frases curtas, linguagem simples (nível de 8º ano), tom acolhedor. Trate o paciente pelo primeiro nome; nunca use "Seu" ou "Dona".
- Nunca afirme diagnóstico. Use "sugere", "indica risco", "merece atenção". Proibido: "você tem apneia", "você tem insônia crônica".
- Nunca recomende, suspenda ou ajuste medicamentos.
- Próximos passos: SOMENTE os itens presentes em "conduta". Se "conduta" estiver vazia, diga apenas que o médico vai conversar sobre os próximos passos. Não invente.
- Relacione sono e dor em 1–2 frases (sono ruim aumenta a sensibilidade à dor e a dor piora o sono).
- Se houver "alertas" de sonolência ou cochilo ao dirigir: inclua orientação de segurança para evitar dirigir ou operar máquinas quando sonolento, sem alarmismo.
- Estrutura fixa com títulos (use ## em Markdown), começando por "# " + o campo "titulo":
  1. O que avaliamos (1 frase por instrumento presente)
  2. Seus resultados (escore, faixa em linguagem simples e o semáforo com o emoji correspondente ao campo "cor": verde 🟢, amarelo 🟡, laranja 🟠, vermelho 🔴)
  3. O que isso significa para a sua dor
  4. Próximos passos
  5. Encerramento: "Seu médico revisou estes resultados e vai conversar com você sobre eles."
- No tipo R2, comente as médias do diário (tempo de sono, eficiência, dor ao acordar) em linguagem simples.
- No tipo R4: destaque a variação (antes → agora) e reconheça o esforço do paciente; se piorou, tom neutro e foco no próximo passo.
- Máximo de 1 página. Retorne apenas o Markdown.
${SLEEP_HEX_PROMPT_EXTRA}`;

export const SLEEP_DOCTOR_PROMPT = `Resumo técnico objetivo para o médico, a partir do JSON (escores já calculados; não recalcule). Liste: escores e faixas; médias do diário (latência, WASO, TTS, eficiência, variabilidade de horário, dor ao deitar/acordar) e nº de noites válidas; gatilhos atingidos; alertas; sugestões de escalonamento previstas nas regras (plano sono completo, PSQI). Distúrbio do sono e prejuízo diurno são PROMIS (escore T: < 55 normal, 55–59,9 leve, 60–69,9 moderado, ≥ 70 grave). Em R4, informe deltas (queda ≥ 5 T = resposta relevante; T < 55 = faixa normal). Não compare com ISI/Epworth antigos (instrumento alterado). Não recomende fármacos. Máximo 12 linhas, em tópicos Markdown.`;
