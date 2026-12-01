import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  texto: z.string().min(1).max(4000),
  canal: z.enum(["whatsapp", "email", "telefone"]).default("whatsapp"),
  tom: z.enum(["acolhedor", "objetivo", "formal"]).default("acolhedor"),
  contexto: z.string().max(1000).optional(),
});

const Saida = z.object({
  corrigido: z.string().describe("A mensagem final, pronta para enviar ao paciente."),
  correcoes: z
    .array(
      z.object({
        original: z.string().describe("Trecho exatamente como foi escrito."),
        correto: z.string().describe("Como deveria ser escrito."),
        motivo: z.string().describe("Explicação curta e simples da regra."),
      }),
    )
    .describe("Lista de erros encontrados; vazia quando o texto já estava correto."),
  dica: z.string().describe("Uma dica de aprendizado, em uma frase, para não repetir o erro."),
});

export type RevisaoMensagem = z.infer<typeof Saida>;

/**
 * Corretor de ortografia e estilo das mensagens da secretaria.
 * Corrige português, ajusta o tom e explica cada erro para gerar aprendizado.
 */
export const reviewMessage = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data }): Promise<RevisaoMensagem> => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("Corretor indisponível: chave de IA não configurada.");

    const { generateText } = await import("ai");
    const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
    const gateway = createLovableAiGatewayProvider(apiKey);

    const { text } = await generateText({
      model: gateway("google/gemini-3.7-flash"),
      system: [
        "Você é o corretor de mensagens de uma clínica de tratamento da dor no Brasil.",
        "Sua função é revisar o que a secretária escreveu antes de a mensagem chegar ao paciente.",
        "Corrija ortografia, acentuação, concordância, pontuação, uso de maiúsculas e clareza.",
        "Mantenha o sentido original: nunca invente informação, valor, data, horário ou orientação clínica.",
        "Se faltar um dado, deixe um espaço entre colchetes, por exemplo [data] ou [horário].",
        "Escreva em português do Brasil, frases curtas, cordial, sem gírias e com no máximo um emoji.",
        "Trate o paciente por 'você' e assine como a clínica quando fizer sentido.",
        "Explique cada correção de forma simples, como quem ensina, sem termos técnicos difíceis.",
        "",
        "Responda SOMENTE com um JSON válido, sem texto antes ou depois, sem blocos de código, neste formato exato:",
        '{"corrigido":"mensagem final pronta para enviar","correcoes":[{"original":"trecho como foi escrito","correto":"como deveria ser","motivo":"explicação curta"}],"dica":"uma frase de aprendizado"}',
      ].join(" "),
      prompt: [
        `Canal: ${data.canal}`,
        `Tom desejado: ${data.tom}`,
        data.contexto ? `Contexto: ${data.contexto}` : "",
        "",
        "Mensagem escrita pela secretária:",
        data.texto,
      ]
        .filter(Boolean)
        .join("\n"),
    });

    const bruto = text.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
    const inicio = bruto.indexOf("{");
    const fim = bruto.lastIndexOf("}");
    const json = inicio >= 0 && fim > inicio ? bruto.slice(inicio, fim + 1) : bruto;

    try {
      return Saida.parse(JSON.parse(json));
    } catch {
      // Se o modelo fugir do formato, ainda entregamos o texto revisado.
      return {
        corrigido: bruto || data.texto,
        correcoes: [],
        dica: "Revise sempre acentos, pontuação e nomes próprios antes de enviar.",
      };
    }
  });

