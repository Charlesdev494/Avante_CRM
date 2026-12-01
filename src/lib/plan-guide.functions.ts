import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({ context: z.string().min(1).max(12000) });

const SYSTEM =
  "Você escreve, em nome da clínica do Dr. Charles Oliveira (tratamento da dor), um guia para o PACIENTE " +
  "explicando o plano de acompanhamento que ele recebeu. Português do Brasil correto, tom acolhedor, claro, " +
  "sem jargão (quando usar termo técnico, explique em parênteses). Nunca cite custos internos, margens ou comissões.\n" +
  "Use SOMENTE as informações fornecidas. Não invente diagnóstico, medicamento, número de sessões, datas ou promessa de cura.\n" +
  "Estruture exatamente com estes títulos, cada um em linha própria começando com '## ':\n" +
  "## Por que este plano para você\n" +
  "## O que está incluído\n" +
  "## Como será a sua jornada\n" +
  "## O que esperar de cada etapa\n" +
  "## Como você pode ajudar no resultado\n" +
  "## Investimento e forma de pagamento\n" +
  "## Próximos passos\n" +
  "Use listas com '- ' quando fizer sentido. Entre 350 e 600 palavras. Sem outros símbolos de markdown.";

export const generatePlanGuide = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("IA indisponível no momento.");
    const { generateText } = await import("ai");
    const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
    const gateway = createLovableAiGatewayProvider(apiKey);
    const { text } = await generateText({
      model: gateway("google/gemini-3.6-flash"),
      system: SYSTEM,
      prompt: `Dados da proposta:\n\n${data.context}`,
    });
    return { text: text.trim() };
  });
