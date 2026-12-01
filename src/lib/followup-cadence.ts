export interface CadenceStep {
  day: number;
  label: string;
  goal: string;
  tone: string;
  talkAboutPrice: boolean;
  script: string[];
  /** Mensagem pronta para a secretária enviar pelo WhatsApp. */
  message: string;
}

export const CADENCE: CadenceStep[] = [
  {
    day: 1,
    label: "Dia 1 — resumo da consulta",
    goal: "Enviar o resumo da consulta pedido pelo médico, tirar dúvidas e ajudar a agendar exames. Não falar de valores.",
    tone: "Acolhedor, sem venda",
    talkAboutPrice: false,
    script: [
      "Oi {nome}, aqui é da clínica. Passando para saber como o(a) senhor(a) está depois da consulta com o Dr(a). {medico}.",
      "Ficou alguma dúvida sobre o que foi conversado na consulta?",
      "Tem algum exame ou questionário que eu possa ajudar a agendar ou explicar como fazer?",
      "Qualquer dúvida é só me chamar por aqui, combinado?",
    ],
    message:
      "Olá {nome}, tudo bem? Aqui é da {clinica}. O(A) Dr(a). {medico} pediu para lhe enviar um resumo da consulta:\n\n{resumo}\n\nFicou alguma dúvida sobre o que conversamos? Se precisar de ajuda para agendar algum exame ou preencher os questionários, é só me chamar por aqui. Estou à disposição.",
  },
  {
    day: 3,
    label: "Dia 3 — dúvidas sobre o orçamento",
    goal: "Perguntar se ficou alguma dúvida sobre o orçamento enviado e apresentar as condições de pagamento.",
    tone: "Consultiva e empática",
    talkAboutPrice: true,
    script: [
      "Oi {nome}, tudo bem? Consegui separar aqui o plano que o(a) Dr(a). {medico} sugeriu para o seu caso.",
      "O objetivo dele é {objetivo}. Faz sentido para o que o(a) senhor(a) está sentindo hoje?",
      "Sobre o investimento: temos formas de pagamento que cabem no seu orçamento — posso te mostrar as opções?",
      "Qual parte ainda está te deixando em dúvida para começarmos?",
    ],
    message:
      "Olá {nome}, tudo bem? Passando para saber se ficou alguma dúvida sobre o orçamento que lhe enviamos ({plano}).\n\nPosso explicar cada etapa do plano e também as formas de pagamento, inclusive parcelamento. O que ainda está gerando dúvida para o(a) senhor(a)?",
  },
  {
    day: 5,
    label: "Dia 5 — agendamento",
    goal: "Oferecer o agendamento do início do tratamento e resolver a objeção que ainda impede a decisão.",
    tone: "Empática, focada em resolver o obstáculo",
    talkAboutPrice: true,
    script: [
      "Oi {nome}, estou te acompanhando desde a consulta e quero te ajudar a decidir com tranquilidade.",
      "Percebi que ainda não seguimos com o tratamento — o que está pesando mais: o valor, a agenda ou a decisão em família?",
      "Se for o valor, consigo parcelar ou começar por uma etapa menor do plano.",
      "Se for a agenda, consigo reservar um horário que caiba na sua rotina desta semana.",
    ],
    message:
      "Olá {nome}, tudo bem? Já consigo reservar um horário para iniciarmos {proximo_passo}.\n\nPodemos agendar? Tenho opções nesta semana e na próxima — me diga qual período é melhor para o(a) senhor(a) (manhã ou tarde) que eu seguro o horário.",
  },
  {
    day: 7,
    label: "Dia 7 — fechamento",
    goal: "Conduzir ao fechamento com data marcada ou registrar o motivo da não adesão.",
    tone: "Direta e respeitosa",
    talkAboutPrice: true,
    script: [
      "Oi {nome}, hoje faz uma semana da sua consulta. Quanto antes começarmos, mais rápido o(a) senhor(a) sente alívio.",
      "Consigo reservar {proximo_passo} para esta semana e travar a condição que combinamos.",
      "Prefere começar {opcao_a} ou {opcao_b}?",
      "Se preferir deixar para mais adiante, tudo bem — me diz o motivo para eu registrar e te procurar no momento certo.",
    ],
    message:
      "Olá {nome}, hoje faz uma semana da sua consulta. Quanto antes começarmos, mais rápido vêm os primeiros resultados.\n\nConsigo reservar {proximo_passo} ainda para esta semana, mantendo a condição que combinamos. Prefere começar nos próximos dias ou na semana que vem? Se preferir deixar para mais adiante, me conte o motivo para eu registrar e procurá-lo(a) no momento certo.",
  },
];

export function fillScript(
  line: string,
  vars: Record<string, string | null | undefined>,
): string {
  return line.replace(/\{(\w+)\}/g, (_, key: string) => vars[key] || "…");
}

export function daysSince(dateISO: string): number {
  const start = new Date(`${dateISO}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.round((today.getTime() - start.getTime()) / 86400000);
}
