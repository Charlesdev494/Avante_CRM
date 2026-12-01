/**
 * Triagem clínica: perguntas do questionário público, estados dos itens
 * (questionário, teste funcional e bioimpedância) e mensagens de contato.
 */

export type ScreeningItemKind = "questionario" | "teste_funcional" | "bioimpedancia";

export type ScreeningItemState = "pendente" | "enviado" | "concluido";

export const SCREENING_ITEM_LABEL: Record<ScreeningItemKind, string> = {
  questionario: "Questionário",
  teste_funcional: "Teste funcional",
  bioimpedancia: "Bioimpedância",
};

export const SCREENING_STATE_LABEL: Record<ScreeningItemState, string> = {
  pendente: "Pendente",
  enviado: "Enviado",
  concluido: "Respondido / realizado",
};

export const SCREENING_STATE_TONE: Record<ScreeningItemState, string> = {
  pendente: "bg-status-late-soft text-status-late",
  enviado: "bg-status-soon-soft text-status-soon",
  concluido: "bg-status-ok-soft text-status-ok",
};

/** Dias sem resposta a partir dos quais a IARA envia lembrete. */
export const SCREENING_REMINDER_DAYS = 3;

/** Validade do link público do questionário. */
export const SCREENING_LINK_DAYS = 14;

/** Questionário padrão enviado quando o lead entra em triagem. */
export const SCREENING_DEFAULT_QUESTIONNAIRE = "EVA (escala visual analógica de dor)";

export type ScreeningQuestion =
  | { id: string; label: string; type: "scale"; min: number; max: number; help?: string }
  | { id: string; label: string; type: "text"; help?: string; required?: boolean }
  | { id: string; label: string; type: "choice"; options: string[]; help?: string };

/**
 * Formulário curto de triagem: o paciente responde em poucos minutos, antes da consulta.
 * As respostas ficam gravadas em questionnaire_responses e alimentam o perfil clínico.
 */
export const SCREENING_QUESTIONS: ScreeningQuestion[] = [
  {
    id: "dor_atual",
    label: "Qual é a sua dor neste momento?",
    type: "scale",
    min: 0,
    max: 10,
    help: "0 = sem dor, 10 = a pior dor que você já sentiu.",
  },
  {
    id: "dor_pior",
    label: "E qual foi a pior dor nos últimos sete dias?",
    type: "scale",
    min: 0,
    max: 10,
  },
  {
    id: "local",
    label: "Onde dói? Descreva os locais principais.",
    type: "text",
    required: true,
  },
  {
    id: "tempo",
    label: "Há quanto tempo você sente essa dor?",
    type: "choice",
    options: ["Menos de 1 mês", "1 a 3 meses", "3 a 12 meses", "Mais de 1 ano"],
  },
  {
    id: "caracteristica",
    label: "Como é a dor na maior parte do tempo?",
    type: "choice",
    options: ["Peso ou pressão", "Queimação ou choque", "Pontada", "Latejante", "Não sei descrever"],
  },
  {
    id: "limitacao",
    label: "O quanto a dor atrapalha suas atividades do dia a dia?",
    type: "scale",
    min: 0,
    max: 10,
    help: "0 = não atrapalha, 10 = impede tudo.",
  },
  {
    id: "sono",
    label: "O quanto a dor atrapalha o seu sono?",
    type: "scale",
    min: 0,
    max: 10,
  },
  {
    id: "humor",
    label: "Nas últimas duas semanas, com que frequência você se sentiu para baixo ou ansioso?",
    type: "choice",
    options: ["Nenhum dia", "Alguns dias", "Mais da metade dos dias", "Quase todos os dias"],
  },
  {
    id: "tratamentos",
    label: "Que tratamentos ou remédios você já usou para essa dor?",
    type: "text",
  },
  {
    id: "objetivo",
    label: "O que você mais deseja voltar a fazer?",
    type: "text",
  },
  {
    id: "observacoes",
    label: "Quer contar mais alguma coisa antes da consulta?",
    type: "text",
  },
];

export type ScreeningAnswers = Record<string, string | number>;

/** Pontuação simples de gravidade (0 a 10) usada para ordenar prioridades. */
export function screeningScore(answers: ScreeningAnswers): number {
  const nums = ["dor_atual", "dor_pior", "limitacao", "sono"]
    .map((k) => Number(answers[k]))
    .filter((n) => Number.isFinite(n));
  if (!nums.length) return 0;
  return Math.round((nums.reduce((a, b) => a + b, 0) / nums.length) * 10) / 10;
}

export function screeningUrl(origin: string, token: string) {
  return `${origin.replace(/\/$/, "")}/q/${token}`;
}

/** Mensagem pronta de WhatsApp com o link do questionário. */
export function screeningWhatsAppMessage(opts: {
  patientName: string;
  link: string;
  attendantName?: string;
}) {
  const primeiro = opts.patientName.trim().split(/\s+/)[0] ?? "";
  return [
    `Olá, ${primeiro}! Tudo bem?`,
    "",
    "Antes da sua consulta, precisamos entender melhor a sua dor. São poucas perguntas e leva cerca de três minutos:",
    opts.link,
    "",
    "As respostas ajudam o médico a chegar à consulta já sabendo o que mais te incomoda. Qualquer dúvida, é só responder por aqui.",
    opts.attendantName ? `\n${opts.attendantName}` : "",
  ]
    .filter((l) => l !== undefined)
    .join("\n")
    .trim();
}

/** Mensagem empática de lembrete para itens parados. */
export function reminderMessage(opts: {
  patientName: string;
  itemKind: ScreeningItemKind;
  itemName: string;
  days: number;
}) {
  const primeiro = opts.patientName.trim().split(/\s+/)[0] ?? "";
  const oQue =
    opts.itemKind === "questionario"
      ? `o questionário ${opts.itemName}`
      : opts.itemKind === "bioimpedancia"
        ? "a sua bioimpedância"
        : `o teste ${opts.itemName}`;
  return [
    `Olá, ${primeiro}! Passando para saber como você está.`,
    "",
    `Vi por aqui que ${oQue} ainda está pendente há ${opts.days} dias. Ficou alguma dúvida ou dificuldade para fazer?`,
    "",
    "Se preferir, posso te ajudar a agendar ou reenviar o link agora mesmo. Estamos com você nesse processo.",
  ].join("\n");
}

export function whatsappLink(phone: string | null | undefined, message: string) {
  const digits = (phone ?? "").replace(/\D/g, "");
  const numero = digits ? (digits.startsWith("55") ? digits : `55${digits}`) : "";
  return `https://wa.me/${numero}?text=${encodeURIComponent(message)}`;
}
