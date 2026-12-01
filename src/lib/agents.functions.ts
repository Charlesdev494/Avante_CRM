import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { TONE_RULES } from "@/lib/agent-culture";

const Input = z.object({
  /** Identificador do agente: vendas | followup | clinico | gestao */
  agent: z.enum(["vendas", "followup", "clinico", "gestao"]),
  /** Contexto já montado pela tela (números, textos, resultados). */
  context: z.string().min(1),
  /** Pergunta ou foco específico dado pelo usuário. */
  focus: z.string().default(""),
  /** Unidade em foco: respostas de cultura da unidade vencem as gerais. */
  unitId: z.string().nullish(),
});

const BASE =
  "Você é um agente da AVANTE Dashboard, aplicação de gestão de uma clínica de tratamento da dor no Brasil. " +
  "Escreva em português do Brasil correto e claro, tom empático, profissional e direto. " +
  "Use apenas os dados fornecidos: nunca invente números, valores, datas ou resultados. " +
  "Quando faltar informação, diga exatamente o que falta. Não faça diagnóstico nem promessa de resultado clínico.";

const PROMPTS: Record<string, string> = {
  vendas:
    BASE +
    " Você é o agente de vendas e objeções. Analise a negociação e responda em três blocos com estes títulos exatos: " +
    "'Leitura da negociação' (o que está travando, em 2 a 3 linhas), " +
    "'Falas prontas' (3 frases curtas que a atendente pode enviar hoje, cada uma numerada, sem pressão agressiva), " +
    "'Próximo passo' (uma ação com prazo). Máximo de 250 palavras.",
  followup:
    BASE +
    " Você é o agente de follow-up. A clínica contata o paciente nos dias 1, 3, 5 e 7 após a consulta. " +
    "No dia 1 é proibido falar de valores: apenas acolhimento e ajuda com exames ou dúvidas. " +
    "Nos dias 3, 5 e 7 a postura é de consultor empático que ajuda na decisão. " +
    "Responda em dois blocos: 'Quem contatar hoje' (lista curta, cada linha com nome, dia da cadência e motivo) e " +
    "'Mensagens sugeridas' (uma mensagem de WhatsApp pronta por paciente, no máximo 4 linhas cada, sem emojis em excesso). " +
    "Máximo de 350 palavras.",
  clinico:
    BASE +
    " Você é o agente clínico de laudos. Consolide questionários, testes funcionais e bioimpedância em um relatório único. " +
    "Responda em quatro blocos: 'Panorama funcional' (o que os números mostram), 'Pontos de atenção', " +
    "'O que ainda falta coletar' e 'Explicação para o paciente' (linguagem simples, acolhedora, 4 a 6 linhas). " +
    "Descreva os achados sem diagnosticar e sem prescrever. Máximo de 400 palavras.",
  gestao:
    BASE +
    " Você é o agente de gestão e CAC. Compare os números do período com as metas. " +
    "Responda em três blocos: 'O que está dentro da meta', 'O que está fora e por quê' (aponte a etapa exata do funil que está " +
    "derrubando o resultado) e 'Três ações para este mês' (numeradas, específicas, com responsável sugerido). " +
    "Sempre cite os números que embasam cada afirmação. Máximo de 350 palavras.",
};

/** Executa um dos agentes da clínica sobre o contexto enviado pela tela. */
export const runAgent = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("IA indisponível: chave não configurada.");

    // Cultura da clínica respondida pelo médico: define o tom de voz de todos os agentes.
    const { data: culture } = await context.supabase
      .from("agent_culture")
      .select("question_key, question, answer, unit_id");
    type CultureRow = {
      question_key: string;
      question: string;
      answer: string;
      unit_id: string | null;
    };
    const rows = ((culture ?? []) as CultureRow[]).filter((c) => c.answer?.trim());
    // A resposta da unidade escolhida substitui a resposta geral da mesma pergunta.
    const byKey = new Map<string, CultureRow>();
    for (const r of rows) {
      if (r.unit_id && r.unit_id !== data.unitId) continue;
      const current = byKey.get(r.question_key);
      if (!current || (r.unit_id && !current.unit_id)) byKey.set(r.question_key, r);
    }
    const cultureText = [...byKey.values()]
      .map((c) => `${c.question}\n${c.answer.trim()}`)
      .join("\n\n");

    const { streamText } = await import("ai");
    const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
    const gateway = createLovableAiGatewayProvider(apiKey);

    const result = streamText({
      model: gateway("google/gemini-3.6-flash"),
      system: [
        PROMPTS[data.agent] ?? BASE,
        TONE_RULES,
        cultureText ? `Cultura da clínica, respondida pelo médico responsável:\n${cultureText}` : "",
      ]
        .filter(Boolean)
        .join("\n\n"),
      prompt: [
        data.focus ? `Foco pedido pela equipe: ${data.focus}` : "",
        "Dados disponíveis:",
        data.context,
      ]
        .filter(Boolean)
        .join("\n\n"),
    });

    return { text: await result.text };
  });
