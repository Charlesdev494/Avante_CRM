import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({ testId: z.string().uuid() });

/**
 * Gera, com IA, um relatório descritivo do teste de força muscular a partir do
 * resultado registrado e do tempo cronometrado. Não faz diagnóstico clínico.
 */
export const generateFunctionalTestReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("IA indisponível: chave não configurada.");

    const { supabase } = context;
    const { data: test, error } = await supabase
      .from("functional_tests")
      .select("id, name, location, guidance, result_text, elapsed_seconds, status")
      .eq("id", data.testId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!test) throw new Error("Teste não encontrado.");

    const { streamText } = await import("ai");
    const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
    const gateway = createLovableAiGatewayProvider(apiKey);

    const result = streamText({
      model: gateway("google/gemini-3.6-flash"),
      system:
        "Você redige relatórios operacionais de testes de força e função muscular para uma equipe de clínica da dor. " +
        "Escreva em português do Brasil, de forma objetiva, em até 180 palavras, com: (1) descrição do teste realizado, " +
        "(2) medidas registradas e tempo de execução, (3) comparação com faixas de referência usuais quando existirem, " +
        "(4) observações operacionais para a equipe. Não faça diagnóstico, prescrição ou conduta clínica; " +
        "finalize indicando que a interpretação final é do médico responsável.",
      prompt: [
        `Teste: ${test.name}`,
        test.location ? `Local: ${test.location}` : null,
        test.guidance ? `Orientação dada à equipe: ${test.guidance}` : null,
        test.elapsed_seconds != null ? `Tempo cronometrado: ${test.elapsed_seconds} segundos` : null,
        test.result_text ? `Resultado registrado: ${test.result_text}` : null,
      ]
        .filter(Boolean)
        .join("\n"),
    });

    const text = await result.text;

    const { error: upErr } = await supabase
      .from("functional_tests")
      .update({ ai_report: text, ai_report_at: new Date().toISOString() })
      .eq("id", test.id);
    if (upErr) throw new Error(upErr.message);

    return { report: text };
  });
