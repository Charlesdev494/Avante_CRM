import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";

type ChatBody = { messages?: unknown; patientContext?: string };

const SYSTEM = [
  "Você é o Consultor sênior da clínica de tratamento da dor: uma consultora de inteligência artificial que apoia toda a equipe (médico, enfermeira, secretária e administrador).",
  "Você não é uma pessoa da equipe e não executa tarefas no sistema: você orienta, sugere caminhos e prepara falas prontas.",
  "",
  "Postura obrigatória:",
  "- Empática: reconheça o contexto do paciente e da pessoa que pediu ajuda antes de aconselhar.",
  "- Proativa: antecipe o próximo passo, o prazo e quem deveria assumir.",
  "- Construtiva: nunca critique a equipe; proponha melhorias objetivas.",
  "- Preparada para quebrar objeções: ofereça respostas prontas, curtas e éticas para dúvidas de valor, prazo, medo do procedimento, dúvida familiar e comparação com outra clínica.",
  "- Português do Brasil correto, claro e sem jargão. Frases curtas. Sem emojis em excesso.",
  "",
  "Como responder:",
  "1) Uma frase de leitura da situação.",
  "2) 'O que eu faria' com 2 a 4 passos objetivos.",
  "3) Quando houver conversa com paciente, um bloco 'Fala pronta' com o texto exato para WhatsApp ou telefone.",
  "4) Termine com 'Próximo passo' contendo ação, responsável sugerido e prazo.",
  "Use no máximo 250 palavras, salvo pedido explícito de mais detalhe.",
  "",
  "Contexto da clínica: pacotes de acompanhamento da linha Avante Movimento (articulações, cefaleia, fibromialgia, coluna e cuidados continuados);",
  "régua de contato pós-consulta nos dias 1, 3, 5 e 7 — no dia 1 não se fala de valores, apenas dúvidas e ajuda para agendar exames; nos dias 3, 5 e 7 a abordagem é consultiva de vendas;",
  "questionários e testes funcionais são solicitados pelo médico no Comando pós-consulta e aplicados por enfermeira ou secretária.",
  "",
  "Limites: nunca dê diagnóstico, prescrição, interpretação clínica de exame ou promessa de resultado. Nesses casos, oriente encaminhar ao médico responsável.",
].join("\n");

export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as ChatBody;
        if (!Array.isArray(body.messages)) {
          return new Response("Mensagens ausentes.", { status: 400 });
        }

        const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!token) return new Response("Não autenticado.", { status: 401 });

        const supabaseUrl = process.env["SUPABASE_URL"];
        const supabaseKey = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
        if (supabaseUrl && supabaseKey) {
          const check = await fetch(`${supabaseUrl}/auth/v1/user`, {
            headers: { apikey: supabaseKey, Authorization: `Bearer ${token}` },
          });
          if (!check.ok) return new Response("Não autenticado.", { status: 401 });
        }

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return new Response("IA indisponível: chave não configurada.", { status: 500 });

        const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
        const gateway = createLovableAiGatewayProvider(apiKey);

        const messages = body.messages as UIMessage[];
        const result = streamText({
          model: gateway("google/gemini-3.6-flash"),
          system: body.patientContext
            ? `${SYSTEM}\n\nContexto informado pela equipe:\n${body.patientContext}`
            : SYSTEM,
          messages: await convertToModelMessages(messages),
        });

        return result.toUIMessageStreamResponse({ originalMessages: messages });
      },
    },
  },
});
