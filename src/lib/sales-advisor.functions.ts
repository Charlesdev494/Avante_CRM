import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  packageName: z.string(),
  totalCents: z.number(),
  downPaymentCents: z.number(),
  installments: z.number(),
  installmentCents: z.number(),
  discountPercent: z.number(),
  objection: z.string(),
  patientNote: z.string(),
});

function brl(cents: number) {
  return (cents / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

/**
 * Gera sugestões comerciais (prazo, formas de pagamento e resposta a objeções)
 * para apoiar a secretária/enfermeira na venda dos pacotes de acompanhamento.
 */
export const generateSalesAdvice = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("IA indisponível: chave não configurada.");

    const { streamText } = await import("ai");
    const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
    const gateway = createLovableAiGatewayProvider(apiKey);

    const result = streamText({
      model: gateway("google/gemini-3.6-flash"),
      system:
        "Você apoia a equipe comercial (secretária e enfermeira) de uma clínica de tratamento da dor no Brasil. " +
        "Escreva em português do Brasil, tom acolhedor, ético e direto, sem pressão agressiva e sem promessa de resultado clínico. " +
        "Responda SEMPRE em três blocos curtos com estes títulos exatos: " +
        "'Condição sugerida' (prazo e formas de pagamento concretas com os valores informados), " +
        "'Como responder à objeção' (2 a 3 falas prontas, curtas, que a atendente pode usar), " +
        "'Próximo passo' (uma ação com prazo). " +
        "Máximo de 220 palavras no total. Use apenas os valores fornecidos; não invente descontos além do informado " +
        "e não faça afirmações médicas.",
      prompt: [
        `Pacote: ${data.packageName || "não informado"}`,
        `Valor total após desconto: ${brl(data.totalCents)} (desconto aplicado: ${data.discountPercent}%)`,
        `Entrada: ${brl(data.downPaymentCents)}`,
        `Parcelamento: ${data.installments}x de ${brl(data.installmentCents)}`,
        `Objeção do paciente: ${data.objection || "não informada"}`,
        `Contexto do paciente: ${data.patientNote || "não informado"}`,
      ].join("\n"),
    });

    return { advice: await result.text };
  });
