/**
 * O que cada instrumento avalia, em uma linha, exibido ao lado do nome nos painéis.
 * A chave é a sigla/termo reconhecido dentro do nome cadastrado.
 */
const PURPOSES: { match: RegExp; text: string }[] = [
  { match: /\bEVA\b|visual anal/i, text: "intensidade da dor agora, de 0 a 10" },
  { match: /mapa da dor/i, text: "onde dói e que tipo de dor é" },
  { match: /\bSF-?36\b/i, text: "qualidade de vida geral, físico e mental" },
  { match: /\bPCS\b/i, text: "o quanto o paciente rumina e amplia a dor" },
  { match: /\bTSK\b|cinesiofobia/i, text: "medo de se movimentar por causa da dor" },
  { match: /\bDN4\b/i, text: "se a dor tem origem no nervo" },
  { match: /\bHADS\b/i, text: "sinais de ansiedade e depressão juntos" },
  { match: /\bFIQR\b/i, text: "impacto da fibromialgia no dia a dia" },
  { match: /\bPPS\b/i, text: "estado funcional em cuidados paliativos" },
  { match: /karnofsky/i, text: "autonomia para as atividades do dia" },
  { match: /nantes/i, text: "critérios de dor do nervo pudendo" },
  { match: /\bPHQ-?9\b/i, text: "sintomas de depressão nas 2 últimas semanas" },
  { match: /\bGAD-?7\b/i, text: "sintomas de ansiedade nas 2 últimas semanas" },
  { match: /\bPEG\b/i, text: "dor, prazer de viver e atividade em 3 perguntas" },
  { match: /\bFABQ\b/i, text: "crenças de medo no trabalho e no movimento" },
  { match: /WHOQOL/i, text: "qualidade de vida em 4 domínios" },
  { match: /\bPPDI\b/i, text: "incapacidade por dor em crianças e adolescentes" },

  // Sono
  { match: /distúrbio do sono/i, text: "qualidade e perturbações do sono (escore T)" },
  { match: /prejuízo relacionado ao sono/i, text: "sonolência e prejuízo durante o dia (escore T)" },
  { match: /promis função física/i, text: "capacidade física para atividades do dia a dia (escore T)" },
  { match: /roland/i, text: "incapacidade pela dor lombar (0–24)" },
  { match: /midas/i, text: "dias perdidos por dor de cabeça (graus I–IV)" },
  { match: /\bISI\b/i, text: "gravidade da insônia" },
  { match: /epworth/i, text: "sonolência durante o dia" },
  { match: /stop-?bang/i, text: "risco de apneia do sono" },
  { match: /\bPSQI\b/i, text: "qualidade do sono no último mês" },
  { match: /di[áa]rio de sono/i, text: "horários e despertares noite a noite" },

  // Função / vida diária
  { match: /oswestry/i, text: "incapacidade causada pela dor lombar" },
  { match: /roland-?morris/i, text: "limitação diária pela dor lombar" },
  { match: /\bSPADI\b/i, text: "dor e função do ombro" },
  { match: /\bNDI\b/i, text: "incapacidade causada pela dor cervical" },
  { match: /\bHOOS\b/i, text: "dor e função do quadril" },
  { match: /\bKOOS/i, text: "dor e função do joelho" },
  { match: /PROMIS Mobility/i, text: "mobilidade para andar e se deslocar" },
  { match: /\bPROMIS\b/i, text: "capacidade física em tarefas do dia" },
  { match: /\bPSFS\b/i, text: "notas nas atividades escolhidas pelo paciente" },
  { match: /\bPGIC\b/i, text: "percepção de melhora desde o início" },
];

export function instrumentPurpose(name: string): string | null {
  return PURPOSES.find((p) => p.match.test(name))?.text ?? null;
}
