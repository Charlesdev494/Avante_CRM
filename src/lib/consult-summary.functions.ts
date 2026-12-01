import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  patientName: z.string(),
  doctorName: z.string(),
  consultDate: z.string(),
  history: z.string(),
  reasoning: z.string().default(""),
  decisions: z.string(),
  nextStep: z.string(),
  clinicName: z.string(),
  tone: z.enum(["acolhedor", "objetivo", "motivacional"]),
  askReview: z.boolean(),
  reviewLink: z.string(),
});


/**
 * Gera uma mensagem empática de resumo da consulta para enviar ao paciente
 * pelo WhatsApp, opcionalmente com convite para avaliação no Google Meu Negócio.
 */
export const generateConsultMessage = createServerFn({ method: "POST" })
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
        "Você escreve mensagens de WhatsApp para pacientes de uma clínica de tratamento da dor no Brasil, " +
        "a partir do raciocínio clínico escrito pelo próprio médico. " +
        `Tom ${data.tone}, português do Brasil correto, claro e humano, frases curtas. ` +
        "Explique tecnicamente, mas de forma compreensível: pode usar o nome da condição e dos exames/tratamentos indicados pelo médico, " +
        "sempre acompanhados de uma explicação simples em seguida (ex.: 'condropatia, que é um desgaste da cartilagem'). " +
        "Regras: use APENAS as informações fornecidas pelo médico; nunca invente diagnóstico, medicação, dose, exame, valor, prognóstico ou promessa de cura; " +
        "não crie interpretação clínica nova. " +
        `Escreva na primeira pessoa, na voz do próprio médico (${data.doctorName || "o médico"}): use 'eu', 'examinei', 'minha conduta'. ` +
        "Nunca escreva na voz da clínica nem se refira ao médico em terceira pessoa. " +
        `Assine ao final apenas com o nome do médico (${data.doctorName || "o médico"}), sem citar o nome da clínica em nenhum ponto do texto. ` +
        "Estrutura obrigatória, nesta ordem:\n" +
        "1) Saudação com o primeiro nome e uma frase acolhendo o que o paciente trouxe.\n" +
        "2) 'O que encontramos na sua consulta:' — explique em 2 a 4 frases o achado principal e a origem provável da dor, com o nome técnico traduzido em linguagem simples.\n" +
        "3) 'Por que pensamos assim:' — explique em 2 a 3 frases o raciocínio do médico, ligando os sintomas e o exame físico à conclusão.\n" +
        "4) 'O que vamos fazer e por quê:' — de 2 a 5 tópicos começando por '- ', cada um dizendo a ação e o objetivo dela.\n" +
        "5) Próximo passo: repita exatamente a data (prazo) e o nome do responsável informados no campo 'Próximo passo'. " +
        "Se faltar data ou responsável ali, use o prazo e o responsável da primeira ação listada nas decisões. Nunca invente datas nem nomes.\n" +
        `6) Fechamento acolhedor, reforçando que a dor tem caminho de tratamento e que você está à disposição, assinado com o nome do médico (${data.doctorName || "o médico"}).\n` +
        "Entre 200 e 320 palavras. No máximo 2 emojis. Nada de alarmismo. " +
        (data.askReview
          ? "Depois da assinatura, acrescente um convite curto, gentil e sem pressão para o paciente deixar uma avaliação no Google sobre o atendimento" +
            (data.reviewLink ? `, incluindo exatamente este link: ${data.reviewLink}` : "") +
            ". Deixe claro que é opcional."
          : "Não peça avaliação nem mencione o Google."),
      prompt: [
        `Paciente: ${data.patientName}`,
        `Médico que escreve e assina a mensagem: ${data.doctorName || "não informado"}`,
        `Data da consulta: ${data.consultDate || "não informada"}`,
        `História e observações da consulta (coladas pelo médico):\n${data.history || "não informada"}`,
        `Raciocínio clínico do médico (por que chegou a esta conclusão e o que pretende fazer):\n${data.reasoning || "não informado — baseie-se apenas na história acima"}`,
        `Decisões e ações já registradas no sistema:\n${data.decisions || "nenhuma"}`,
        `Próximo passo: ${data.nextStep || "não informado"}`,
      ].join("\n\n"),

    });

    return { message: (await result.text).trim() };
  });
