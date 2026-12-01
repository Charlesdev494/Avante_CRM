/** Hexágono do Sono — notas 0–100 com 3 âncoras. Só consome escores já salvos. */
import { nightMetrics, type SleepDiaryEntry } from "@/lib/sleep";

export interface SleepAnchor {
  axis: string;
  direction: "maior_melhor" | "menor_melhor" | "faixa_ideal";
  floor_value: number;
  cutoff: number;
  reference: number;
  reference_max: number | null;
  unit: string;
  needs_review: boolean;
  updated_at?: string;
}

export const DEFAULT_ANCHORS: SleepAnchor[] = [
  { axis: "insonia", direction: "menor_melhor", floor_value: 80, cutoff: 60, reference: 40, reference_max: null, unit: "T", needs_review: true },
  { axis: "alerta", direction: "menor_melhor", floor_value: 80, cutoff: 60, reference: 40, reference_max: null, unit: "T", needs_review: true },
  { axis: "via_aerea", direction: "menor_melhor", floor_value: 8, cutoff: 3, reference: 0, reference_max: null, unit: "pontos", needs_review: true },
  { axis: "via_aerea_iah", direction: "menor_melhor", floor_value: 45, cutoff: 15, reference: 5, reference_max: null, unit: "eventos/h", needs_review: true },
  { axis: "eficiencia", direction: "maior_melhor", floor_value: 65, cutoff: 85, reference: 95, reference_max: null, unit: "%", needs_review: true },
  { axis: "duracao", direction: "faixa_ideal", floor_value: 4, cutoff: 6, reference: 7, reference_max: 9, unit: "h", needs_review: true },
  { axis: "regularidade", direction: "menor_melhor", floor_value: 120, cutoff: 60, reference: 30, reference_max: null, unit: "min", needs_review: true },
];

export const SLEEP_AXES = [
  { chave: "insonia", tecnico: "Distúrbio do sono (PROMIS)", paciente: "Facilidade para dormir" },
  { chave: "alerta", tecnico: "Prejuízo diurno (PROMIS)", paciente: "Disposição durante o dia" },
  { chave: "via_aerea", tecnico: "Risco de apneia", paciente: "Respiração no sono" },
  { chave: "eficiencia", tecnico: "Eficiência do sono", paciente: "Aproveitamento da noite" },
  { chave: "duracao", tecnico: "Tempo total de sono", paciente: "Horas de sono" },
  { chave: "regularidade", tecnico: "Regularidade", paciente: "Rotina de horários" },
] as const;

const clamp = (n: number) => Math.round(Math.max(0, Math.min(100, n)));
const lerp = (v: number, a: number, b: number, na: number, nb: number) => na + ((v - a) * (nb - na)) / (b - a);

/** Interpolação linear piso→corte (0→50) e corte→referência (50→100). */
export function anchorScore(v: number, an: SleepAnchor): number {
  if (an.direction === "faixa_ideal") {
    const hi = an.reference_max ?? an.reference;
    if (v >= an.reference && v <= hi) return 100;
    if (v > hi) return clamp(lerp(v, hi, hi + 1, 100, 50)); // cai até 50 em +1 h
    if (v <= an.cutoff) return clamp(lerp(v, an.floor_value, an.cutoff, 0, 50));
    return clamp(lerp(v, an.cutoff, an.reference, 50, 100));
  }
  const better = an.direction === "maior_melhor" ? v >= an.cutoff : v <= an.cutoff;
  return better
    ? clamp(lerp(v, an.cutoff, an.reference, 50, 100))
    : clamp(lerp(v, an.floor_value, an.cutoff, 0, 50));
}

export interface SleepAxis {
  chave: string;
  rotulo: string;
  rotulo_paciente: string;
  nota: number | null;
  valor_bruto: number | null;
  unidade: string;
  fonte: string | null;
  faixa: string | null;
}

export interface SleepHexInput {
  isi: number | null;
  epworth: number | null;
  stopbang: number | null;
  eficiencia: number | null;
  tts_h: number | null;
  regularidade_min: number | null;
  psg_iah: number | null;
  cpap_adherent: boolean;
  psg_iah_residual: number | null;
}

export function sleepHexAxes(i: SleepHexInput, anchors: SleepAnchor[]): { axes: SleepAxis[]; fonte_respiracao: string; versao: string } {
  const A = (k: string) => anchors.find((a) => a.axis === k) ?? DEFAULT_ANCHORS.find((a) => a.axis === k)!;
  const useIahResidual = i.cpap_adherent && i.psg_iah_residual != null;
  const iah = useIahResidual ? i.psg_iah_residual : i.psg_iah;
  const viaIah = iah != null;
  const fonte_respiracao = viaIah
    ? useIahResidual ? "IAH residual em CPAP (polissonografia)" : "IAH da polissonografia"
    : "STOP-Bang (questionário)";
  const raw: Record<string, [number | null, SleepAnchor, string]> = {
    insonia: [i.isi, A("insonia"), "PROMIS Distúrbio do Sono"],
    alerta: [i.epworth, A("alerta"), "PROMIS Prejuízo Relacionado ao Sono"],
    via_aerea: viaIah ? [iah, A("via_aerea_iah"), fonte_respiracao] : [i.stopbang, A("via_aerea"), "STOP-Bang"],
    eficiencia: [i.eficiencia, A("eficiencia"), "Diário"],
    duracao: [i.tts_h, A("duracao"), "Diário"],
    regularidade: [i.regularidade_min, A("regularidade"), "Diário"],
  };
  const axes = SLEEP_AXES.map(({ chave, tecnico, paciente }) => {
    const [v, an, fonte] = raw[chave]!;
    const nota = v == null ? null : anchorScore(v, an);
    return {
      chave,
      rotulo: chave === "via_aerea" && viaIah ? "Apneia (IAH)" : tecnico,
      rotulo_paciente: paciente,
      nota,
      valor_bruto: v,
      unidade: an.unit,
      fonte: v == null ? null : fonte,
      faixa: nota == null ? null : nota < 50 ? "atenção" : nota < 75 ? "intermediária" : "boa",
    };
  });
  const last = anchors.reduce((m, a) => (a.updated_at && a.updated_at > m ? a.updated_at : m), "");
  return { axes, fonte_respiracao, versao: `${anchors.length}@${last.slice(0, 19)}` };
}

/** Dor ao acordar ≥ 1,5 ponto maior nas noites com eficiência < 85% (≥ 2 noites em cada grupo). */
export function badNightPainCorrelation(entries: SleepDiaryEntry[]): boolean | null {
  const bad: number[] = [];
  const good: number[] = [];
  for (const e of entries) {
    const ef = nightMetrics(e).eficiencia;
    if (ef == null || e.pain_wake == null) continue;
    (ef < 85 ? bad : good).push(e.pain_wake);
  }
  if (bad.length < 2 || good.length < 2) return null;
  const m = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;
  return m(bad) - m(good) >= 1.5;
}

export const SLEEP_HEX_PROMPT_EXTRA = `
Quando houver "hexagono_sono":
- Comece pelo que está bom: cite 1 eixo de "eixos_fortes" usando o rótulo do paciente.
- Depois, até 2 eixos de "eixos_atencao", explicando cada um em 1 frase simples, sem números técnicos.
- Se diario.correlacao_noite_ruim_dor = true, diga que nas noites em que dormiu pior a dor ao acordar tendeu a ser maior.
- Eixo "Respiração no sono" em atenção: diga que há sinais que merecem investigação e que o médico vai orientar o próximo passo. Nunca cite "apneia" como diagnóstico.
- Em R4: compare com a avaliação anterior (qual eixo mais melhorou, pela nota_anterior) e reconheça o esforço do paciente.
- Nunca mencione fórmulas, âncoras ou a palavra "nota" — fale em "resultado" e "área do hexágono".`;
