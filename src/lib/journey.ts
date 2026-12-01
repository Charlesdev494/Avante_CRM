/**
 * Pulso da jornada: check-in curto a cada 14 dias, respondido pelo próprio paciente
 * por um link pessoal. Só PSFS, PGIC (da segunda aplicação em diante) e uma pergunta
 * de sono. Sem nenhuma pergunta de dor e sem autoavaliação de força — força continua
 * sendo avaliada presencialmente, na cadência que já existe.
 */

/** Intervalo entre um pulso e o próximo. */
export const JOURNEY_CYCLE_DAYS = 14;

/** Prazo que o paciente tem para responder cada pulso. */
export const JOURNEY_ANSWER_DAYS = 5;

/** Quantidade máxima de atividades do PSFS acompanhadas no pulso. */
export const JOURNEY_PSFS_MAX = 3;

export type JourneyQuestion =
  | { id: string; label: string; help?: string; type: "scale"; min: number; max: number; hint?: [string, string] }
  | { id: string; label: string; help?: string; type: "choice"; options: string[] }
  | { id: string; label: string; help?: string; type: "text"; required?: boolean };

export const JOURNEY_PGIC_OPTIONS = [
  "Muito pior",
  "Pior",
  "Um pouco pior",
  "Sem mudança",
  "Um pouco melhor",
  "Melhor",
  "Muito melhor",
];

export function psfsKey(position: number) {
  return `psfs_${position}`;
}

/**
 * Monta o pulso do paciente. As atividades do PSFS são sempre as mesmas escolhidas
 * na linha de base — o paciente não troca de atividade, senão perde a comparação.
 * O PGIC só entra a partir do segundo pulso.
 */
export function journeyQuestions(activities: string[], cycle: number): JourneyQuestion[] {
  const psfs: JourneyQuestion[] = activities
    .slice(0, JOURNEY_PSFS_MAX)
    .map((activity, i) => ({
      id: psfsKey(i + 1),
      label: activity,
      help: "Como está hoje esta atividade que você escolheu no início.",
      type: "scale" as const,
      min: 0,
      max: 10,
      hint: ["Não consigo fazer", "Faço como antes"],
    }));

  const pgic: JourneyQuestion[] =
    cycle >= 2
      ? [
          {
            id: "pgic",
            label: "Desde o início do tratamento, como você está?",
            type: "choice",
            options: JOURNEY_PGIC_OPTIONS,
          },
        ]
      : [];

  const sono: JourneyQuestion[] = [
    {
      id: "sono",
      label: "Como tem sido o seu sono nas últimas duas semanas?",
      type: "scale",
      min: 0,
      max: 10,
      hint: ["Muito ruim", "Muito bom"],
    },
  ];

  return [...psfs, ...pgic, ...sono];
}

export type JourneyAnswers = Record<string, string | number>;

export const JOURNEY_SCORE_LABELS: Record<string, string> = {
  psfs_media: "PSFS (média das atividades)",
  pgic: "PGIC (percepção de mudança)",
  sono: "Sono",
};

export function pgicValue(answer: unknown) {
  const i = JOURNEY_PGIC_OPTIONS.indexOf(String(answer));
  return i < 0 ? null : i + 1;
}

/** Notas numéricas que viram histórico comparável entre os pulsos. */
export function journeyScores(answers: JourneyAnswers, activities: string[] = []) {
  const notas: { key: string; label: string; value: number }[] = [];

  const psfs: number[] = [];
  activities.slice(0, JOURNEY_PSFS_MAX).forEach((activity, i) => {
    const v = answers[psfsKey(i + 1)];
    if (typeof v === "number") {
      psfs.push(v);
      notas.push({ key: psfsKey(i + 1), label: `PSFS · ${activity}`, value: v });
    }
  });
  if (psfs.length) {
    notas.push({
      key: "psfs_media",
      label: JOURNEY_SCORE_LABELS["psfs_media"]!,
      value: Number((psfs.reduce((a, b) => a + b, 0) / psfs.length).toFixed(1)),
    });
  }

  const pgic = pgicValue(answers["pgic"]);
  if (pgic !== null) {
    notas.push({ key: "pgic", label: JOURNEY_SCORE_LABELS["pgic"]!, value: pgic });
  }

  if (typeof answers["sono"] === "number") {
    notas.push({ key: "sono", label: JOURNEY_SCORE_LABELS["sono"]!, value: Number(answers["sono"]) });
  }

  return notas;
}

/** Sinais que pedem contato da equipe antes do próximo pulso. */
export function journeyAlerts(answers: JourneyAnswers, activities: string[] = []): string[] {
  const alerts: string[] = [];

  const psfs = activities
    .slice(0, JOURNEY_PSFS_MAX)
    .map((_, i) => answers[psfsKey(i + 1)])
    .filter((v): v is number => typeof v === "number");
  if (psfs.length && psfs.reduce((a, b) => a + b, 0) / psfs.length <= 3) {
    alerts.push("PSFS baixo: dificuldade importante nas atividades escolhidas.");
  }

  const pgic = pgicValue(answers["pgic"]);
  if (pgic !== null && pgic <= 3) alerts.push("PGIC indica piora desde o início do tratamento.");

  const sono = answers["sono"];
  if (typeof sono === "number" && sono <= 3) alerts.push("Sono muito ruim.");

  return alerts;
}

/** Mensagem pronta de WhatsApp para enviar o link do pulso. */
export function journeyMessage(patientName: string, url: string) {
  const primeiro = patientName.trim().split(/\s+/)[0] ?? "";
  return (
    `Oi, ${primeiro}! Aqui é da equipe do Dr. Charles.\n\n` +
    `Chegou o seu acompanhamento de duas semanas. São pouquíssimas perguntas e leva menos de um minuto:\n${url}\n\n` +
    `Suas respostas ajudam a gente a ajustar o seu tratamento. Qualquer dúvida, é só responder por aqui.`
  );
}
