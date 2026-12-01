/**
 * Modelos de protocolo prontos para criar novos planos sem programação.
 * Cada modelo preenche a linha terapêutica, itens de custo e condições comerciais;
 * tudo continua editável na tela antes de salvar.
 */
export interface PlanTemplateComponent {
  label: string;
  qty: number;
  /** Valor unitário em reais. */
  unit: number;
}

export interface PlanTemplate {
  id: string;
  name: string;
  family: string;
  category: string;
  description: string;
  planName: string;
  summary: string;
  includes: string;
  sales_note: string;
  price: number;
  duration_weeks: number;
  credits: number;
  credit_cost: number;
  extra_cost: number;
  revisions: number;
  installments: number;
  components: PlanTemplateComponent[];
}

export const PLAN_TEMPLATES: PlanTemplate[] = [
  {
    id: "articulacoes",
    name: "Articulações grandes (joelho, quadril, ombro)",
    family: "Articulações Grandes",
    category: "articulacoes",
    description: "Bloco de infiltração guiada por ultrassom com créditos de terapia e revisões.",
    planName: "Protocolo articular",
    summary: "Dor articular crônica de joelho, quadril ou ombro.",
    includes: "Infiltrações guiadas, sessões de terapia e revisões médicas.",
    sales_note: "Reforçar ganho funcional e retorno às atividades.",
    price: 8900,
    duration_weeks: 8,
    credits: 8,
    credit_cost: 150,
    extra_cost: 0,
    revisions: 2,
    installments: 4,
    components: [
      { label: "Sala de procedimento", qty: 2, unit: 450 },
      { label: "Material de infiltração", qty: 2, unit: 600 },
      { label: "Ultrassom / insumos", qty: 2, unit: 180 },
    ],
  },
  {
    id: "cefaleias",
    name: "Cefaleias e enxaqueca",
    family: "Cefaleias",
    category: "cefaleia",
    description: "Toxina botulínica, bloqueios e acompanhamento em ciclos trimestrais.",
    planName: "Protocolo cefaleia",
    summary: "Enxaqueca crônica ou cefaleia refratária.",
    includes: "Aplicações de toxina, bloqueios e revisões de ajuste.",
    sales_note: "Comparar com o custo mensal de crises e afastamentos.",
    price: 12900,
    duration_weeks: 12,
    credits: 4,
    credit_cost: 150,
    extra_cost: 0,
    revisions: 2,
    installments: 4,
    components: [
      { label: "Toxina botulínica", qty: 1, unit: 2600 },
      { label: "Bloqueio anestésico", qty: 2, unit: 400 },
      { label: "Sala de procedimento", qty: 2, unit: 450 },
    ],
  },
  {
    id: "fibromialgia",
    name: "Fibromialgia e dor difusa",
    family: "Fibromialgia",
    category: "fibromialgia",
    description: "Ciclo de infusões, bloqueios e terapias com acompanhamento prolongado.",
    planName: "Protocolo fibromialgia",
    summary: "Dor difusa, fadiga e sono ruim.",
    includes: "Infusões, bloqueios guiados e créditos de terapia.",
    sales_note: "Falar de rotina, sono e energia — não apenas de dor.",
    price: 16600,
    duration_weeks: 16,
    credits: 12,
    credit_cost: 150,
    extra_cost: 0,
    revisions: 3,
    installments: 6,
    components: [
      { label: "Infusão (medicação + enfermagem)", qty: 4, unit: 700 },
      { label: "Bloqueio guiado por ultrassom", qty: 2, unit: 900 },
      { label: "Sala de procedimento", qty: 4, unit: 450 },
    ],
  },
  {
    id: "coluna",
    name: "Coluna (lombar e cervical)",
    family: "Coluna",
    category: "coluna",
    description: "Bloqueios e radiofrequência com reabilitação associada.",
    planName: "Protocolo coluna",
    summary: "Lombalgia ou cervicalgia crônica.",
    includes: "Bloqueios, radiofrequência e sessões de reabilitação.",
    sales_note: "Mostrar a escada de tratamento antes da cirurgia.",
    price: 14500,
    duration_weeks: 12,
    credits: 10,
    credit_cost: 150,
    extra_cost: 0,
    revisions: 2,
    installments: 6,
    components: [
      { label: "Radiofrequência", qty: 1, unit: 2800 },
      { label: "Bloqueio facetário", qty: 2, unit: 700 },
      { label: "Sala de procedimento", qty: 3, unit: 450 },
    ],
  },
  {
    id: "neuropatica",
    name: "Dor neuropática",
    family: "Dor Neuropática",
    category: "articulacoes",
    description: "Bloqueios seletivos e infusões para neuropatias e neuralgias.",
    planName: "Protocolo neuropático",
    summary: "Neuralgias, neuropatia periférica e dor pós-cirúrgica.",
    includes: "Bloqueios seletivos, infusões e revisões.",
    sales_note: "Explicar o tempo de resposta e a importância da sequência.",
    price: 11900,
    duration_weeks: 10,
    credits: 8,
    credit_cost: 150,
    extra_cost: 0,
    revisions: 2,
    installments: 4,
    components: [
      { label: "Bloqueio seletivo", qty: 3, unit: 800 },
      { label: "Infusão", qty: 2, unit: 700 },
      { label: "Sala de procedimento", qty: 3, unit: 450 },
    ],
  },
  {
    id: "branco",
    name: "Modelo em branco",
    family: "",
    category: "articulacoes",
    description: "Comece do zero e defina cada item do protocolo manualmente.",
    planName: "",
    summary: "",
    includes: "",
    sales_note: "",
    price: 0,
    duration_weeks: 8,
    credits: 0,
    credit_cost: 150,
    extra_cost: 0,
    revisions: 1,
    installments: 4,
    components: [],
  },
];

export function money(value: number) {
  return value.toFixed(2).replace(".", ",");
}
