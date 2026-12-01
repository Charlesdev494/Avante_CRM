import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  text: z.string().min(2).max(200),
  known: z.array(z.string().min(1)).min(1).max(100),
});

const SYSTEM =
  "Você é um classificador de queixas clínicas de uma clínica de tratamento da dor no Brasil. " +
  "Recebe o texto livre digitado pelo médico e uma lista fechada de diagnósticos conhecidos. " +
  "Sua tarefa é dizer a qual diagnóstico da lista o texto mais se aproxima. " +
  "Você NUNCA inventa diagnóstico novo, NUNCA explica e NUNCA escreve nada fora do formato. " +
  "Se nada da lista se aproximar razoavelmente, responda NENHUM.\n" +
  "Responda exatamente assim, em uma linha:\n" +
  "DIAGNOSTICO: <nome exatamente como está na lista> | NENHUM";

/**
 * Camada 2 do reconhecimento: só é chamada quando a comparação local não achou
 * nada. Nunca marca instrumentos sozinha — apenas devolve um palpite.
 */
export const guessDiagnosis = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) return { name: null as string | null, error: "IA não configurada." };

    try {
      const { streamText } = await import("ai");
      const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
      const gateway = createLovableAiGatewayProvider(apiKey);

      const result = streamText({
        model: gateway("google/gemini-3.6-flash"),
        system: SYSTEM,
        prompt:
          `Lista de diagnósticos conhecidos:\n${data.known.map((k) => `- ${k}`).join("\n")}\n\n` +
          `Texto digitado pelo médico: "${data.text}"`,
      });
      const text = (await result.text).trim();
      const match = /DIAGNOSTICO:\s*(.+)/i.exec(text);
      const raw = (match?.[1] ?? "").trim();
      if (!raw || /^nenhum$/i.test(raw)) return { name: null as string | null, error: null };

      const hit = data.known.find((k) => k.toLowerCase() === raw.toLowerCase());
      return { name: hit ?? null, error: null };
    } catch (err) {
      return {
        name: null as string | null,
        error: err instanceof Error ? err.message : "Falha ao consultar a IA.",
      };
    }
  });
