export type PackageSaleStatus =
  | "rascunho"
  | "aprovada_medico"
  | "enviada"
  | "fechada"
  | "perdida"
  | "proposta"
  | "negociacao"
  | "aceito"
  | "adiado"
  | "recusado";

export const SALE_STATUSES: { value: PackageSaleStatus; label: string; chip: string }[] = [
  { value: "rascunho", label: "Rascunho da IA", chip: "bg-muted text-muted-foreground" },
  {
    value: "aprovada_medico",
    label: "Aprovada pelo médico",
    chip: "bg-status-ok-soft text-status-ok",
  },
  { value: "enviada", label: "Enviada ao paciente", chip: "bg-status-soon-soft text-status-soon" },
  { value: "fechada", label: "Fechada", chip: "bg-status-ok-soft text-status-ok" },
  { value: "perdida", label: "Perdida", chip: "bg-status-late-soft text-status-late" },
  { value: "proposta", label: "Proposta enviada", chip: "bg-muted text-muted-foreground" },
  { value: "negociacao", label: "Em negociação", chip: "bg-status-soon-soft text-status-soon" },
  { value: "aceito", label: "Fechado", chip: "bg-status-ok-soft text-status-ok" },
  { value: "adiado", label: "Adiado", chip: "bg-status-wait-soft text-status-wait" },
  { value: "recusado", label: "Não fechou", chip: "bg-status-late-soft text-status-late" },
];

/** Motivos de perda aceitos ao registrar o resultado da negociação. */
export const LOSS_REASONS = [
  "preço",
  "prazo",
  "dúvida clínica",
  "desistência",
  "outro",
] as const;

export function saleStatusMeta(status: PackageSaleStatus) {
  return SALE_STATUSES.find((s) => s.value === status) ?? SALE_STATUSES[0]!;
}

/** Converte centavos em moeda brasileira. */
export function formatPrice(cents: number | null | undefined) {
  if (cents == null) return "Valor a definir";
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/** Converte texto digitado ("1.900,00") em centavos. */
export function parsePrice(value: string): number | null {
  const clean = value.replace(/[^\d,.-]/g, "").replace(/\./g, "").replace(",", ".");
  if (!clean) return null;
  const num = Number(clean);
  return Number.isFinite(num) ? Math.round(num * 100) : null;
}

/** Linhas de acompanhamento vendidas pela clínica. */
export const PACKAGE_CATEGORIES: { value: string; label: string; description: string }[] = [
  {
    value: "articulacoes",
    label: "Articulações — Avante Movimento",
    description: "Bloqueios guiados por ultrassom e terapias físicas.",
  },
  {
    value: "cefaleia",
    label: "Cefaleia",
    description: "Acompanhamento de dores de cabeça e enxaqueca.",
  },
  {
    value: "fibromialgia",
    label: "Fibromialgia",
    description: "Acompanhamento de dor difusa e condicionamento.",
  },
  {
    value: "coluna",
    label: "Dor de coluna lombar",
    description: "Acompanhamento de dor cervical, torácica e lombar.",
  },
  {
    value: "cervical",
    label: "Dor cervical",
    description: "Bloqueios cervicais guiados por ultrassom e terapias físicas.",
  },
  {
    value: "hospitalar_rx",
    label: "Procedimentos hospitalares guiados por raio-x",
    description: "Procedimentos realizados em ambiente hospitalar com fluoroscopia.",
  },
];

export function categoryLabel(value: string) {
  return PACKAGE_CATEGORIES.find((c) => c.value === value)?.label ?? value;
}

/** Rótulo da conferência automática da proposta feita pela IA. */
export function aiReviewMeta(status: string) {
  switch (status) {
    case "conforme":
      return { label: "IA conferiu: pronta para apresentar", chip: "bg-status-ok/15 text-status-ok" };
    case "atencao":
      return { label: "IA conferiu: atenção antes de apresentar", chip: "bg-status-soon/15 text-status-soon" };
    case "incompleta":
      return { label: "IA conferiu: falta informação", chip: "bg-status-late/15 text-status-late" };
    default:
      return { label: "Aguardando conferência da IA", chip: "bg-muted text-muted-foreground" };
  }
}

/** Cor de cada linha de tratamento, para separar visualmente os grupos. */
export function groupTone(category: string) {
  switch (category) {
    case "articulacoes":
      return { box: "border-l-group-joint bg-group-joint-soft", text: "text-group-joint" };
    case "cefaleia":
      return { box: "border-l-group-head bg-group-head-soft", text: "text-group-head" };
    case "fibromialgia":
      return { box: "border-l-group-fibro bg-group-fibro-soft", text: "text-group-fibro" };
    case "coluna":
      return { box: "border-l-group-spine bg-group-spine-soft", text: "text-group-spine" };
    case "cervical":
      return { box: "border-l-group-neck bg-group-neck-soft", text: "text-group-neck" };
    default:
      return { box: "border-l-border bg-muted/40", text: "text-primary" };
  }
}
