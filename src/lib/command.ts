import type { TaskPriority, TaskType } from "./domain";

/** Prioridades apresentadas ao médico na tela de comando. */
export const COMMAND_PRIORITIES: {
  value: TaskPriority;
  label: string;
  hint: string;
}[] = [
  { value: "baixa", label: "Rotina", hint: "Fluxo normal da equipe" },
  { value: "alta", label: "Importante", hint: "Prioridade sobre a rotina" },
  { value: "imediata", label: "Imediata", hint: "Resolver hoje" },
];

export interface CommandAction {
  key: string;
  label: string;
  type: TaskType;
  /** Prazo sugerido em dias corridos a partir de hoje. */
  days: number;
}

export interface CommandGroup {
  key: string;
  label: string;
  actions: CommandAction[];
}

export const COMMAND_GROUPS: CommandGroup[] = [
  {
    key: "questionarios",
    label: "Questionários",
    actions: [
      { key: "q_oswestry", label: "Aplicar Oswestry", type: "questionario", days: 3 },
      { key: "q_dor", label: "Aplicar escala de dor (EVA)", type: "questionario", days: 3 },
      { key: "q_qualidade", label: "Aplicar questionário de qualidade de vida", type: "questionario", days: 5 },
      { key: "q_sono", label: "Aplicar questionário de sono", type: "questionario", days: 5 },
    ],
  },
  {
    key: "testes",
    label: "Testes funcionais",
    actions: [
      { key: "t_marcha", label: "Registrar teste de marcha", type: "teste_funcional", days: 5 },
      { key: "t_forca", label: "Registrar teste de força", type: "teste_funcional", days: 5 },
      { key: "t_mobilidade", label: "Registrar teste de mobilidade", type: "teste_funcional", days: 5 },
      { key: "t_sentar", label: "Registrar teste sentar-levantar", type: "teste_funcional", days: 5 },
    ],
  },
  {
    key: "exames",
    label: "Exames",
    actions: [
      { key: "e_rm", label: "Agendar ressonância", type: "exame", days: 7 },
      { key: "e_rx", label: "Agendar raio-X", type: "exame", days: 5 },
      { key: "e_tc", label: "Agendar tomografia", type: "exame", days: 7 },
      { key: "e_lab", label: "Solicitar exames laboratoriais", type: "exame", days: 5 },
      { key: "e_eletro", label: "Agendar eletroneuromiografia", type: "exame", days: 10 },
    ],
  },
  {
    key: "encaminhamentos",
    label: "Encaminhamentos",
    actions: [
      { key: "en_fisio", label: "Encaminhar para fisioterapia", type: "encaminhamento", days: 5 },
      { key: "en_psico", label: "Encaminhar para psicologia", type: "encaminhamento", days: 7 },
      { key: "en_nutri", label: "Encaminhar para nutrição", type: "encaminhamento", days: 7 },
      { key: "en_espec", label: "Encaminhar para outro especialista", type: "encaminhamento", days: 7 },
    ],
  },
  {
    key: "documentos",
    label: "Documentos",
    actions: [
      { key: "d_relatorio", label: "Emitir relatório médico", type: "documento", days: 3 },
      { key: "d_atestado", label: "Emitir atestado", type: "documento", days: 2 },
      { key: "d_laudo", label: "Emitir laudo", type: "documento", days: 3 },
      { key: "d_autorizacao", label: "Solicitar autorização do convênio", type: "documento", days: 5 },
    ],
  },
  {
    key: "tratamento",
    label: "Tratamento e orçamento",
    actions: [
      { key: "tr_proposta", label: "Montar proposta de tratamento", type: "proposta", days: 3 },
      { key: "tr_orcamento", label: "Enviar orçamento ao paciente", type: "proposta", days: 3 },
      { key: "tr_procedimento", label: "Agendar procedimento intervencionista", type: "tratamento", days: 10 },
      { key: "tr_negociacao", label: "Negociar condições de pagamento", type: "proposta", days: 5 },
    ],
  },
  {
    key: "acompanhamento",
    label: "Acompanhamento",
    actions: [
      { key: "ac_contato", label: "Contato de acompanhamento", type: "contato", days: 7 },
      { key: "ac_retorno", label: "Agendar retorno com o médico", type: "agendamento", days: 15 },
      { key: "ac_resultados", label: "Reunir resultados para revisão médica", type: "acompanhamento", days: 10 },
      { key: "ac_adesao", label: "Checar adesão ao tratamento", type: "acompanhamento", days: 14 },
    ],
  },
];

/** Exames mais solicitados pelo médico na consulta. */
export const EXAM_CATALOG: string[] = [
  "Ressonância magnética",
  "Tomografia computadorizada",
  "Raio-X",
  "Ultrassonografia",
  "Eletroneuromiografia",
  "Exames laboratoriais",
  "Densitometria óssea",
  "Cintilografia óssea",
];

/** Prazo sugerido para agendamento dos exames. */
export const EXAM_DEFAULT_DAYS = 7;

export function dueInDays(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

