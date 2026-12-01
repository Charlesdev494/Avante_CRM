import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Par = z.object({ pergunta: z.string(), resposta: z.string() });

const PerguntasInput = z.object({
  respondidas: z.array(Par).max(200).default([]),
  foco: z.string().max(300).optional(),
});

const PerguntasSaida = z.object({
  perguntas: z
    .array(
      z.object({
        tema: z.string(),
        pergunta: z.string(),
        porque: z.string(),
      }),
    )
    .min(1),
});

export type PerguntaIara = z.infer<typeof PerguntasSaida>["perguntas"][number];

const ModelosInput = z.object({
  respondidas: z.array(Par).min(1).max(200),
});

const ModelosSaida = z.object({
  modelos: z
    .array(
      z.object({
        title: z.string(),
        channel: z.string(),
        body: z.string(),
      }),
    )
    .min(1),
});

export type ModeloGerado = z.infer<typeof ModelosSaida>["modelos"][number];

function extrairJson(texto: string) {
  const bruto = texto.trim().replace(/^```(?:json)?/i, "").replace(/```$/, "").trim();
  const i = bruto.indexOf("{");
  const f = bruto.lastIndexOf("}");
  return i >= 0 && f > i ? bruto.slice(i, f + 1) : bruto;
}

async function gerar(system: string, prompt: string) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  if (!apiKey) throw new Error("IA indisponível: chave não configurada.");
  const { generateText } = await import("ai");
  const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
  const gateway = createLovableAiGatewayProvider(apiKey);
  const { text } = await generateText({
    model: gateway("google/gemini-3.7-flash"),
    system,
    prompt,
  });
  return extrairJson(text);
}

const BASE = [
  "Você é IARA, secretária virtual de uma clínica brasileira de tratamento da dor, do Dr. Charles Oliveira.",
  "Você está sendo treinada pelo próprio médico, em entrevista por escrito.",
  "Português do Brasil, linguagem simples e cordial. Nunca invente valores, prazos, condutas clínicas ou promessas.",
].join(" ");

const TEMAS = [
  "identidade e tom da clínica",
  "unidades, endereços e horários",
  "valores de consulta e formas de pagamento",
  "convênio Unimed e dias de agenda em Divinópolis",
  "como funciona a primeira consulta e o que levar",
  "principais dúvidas e objeções dos pacientes (preço, distância, medo do procedimento, demora)",
  "planos de acompanhamento e pós-procedimento",
  "regras de agendamento, remarcação e falta",
  "o que a IARA nunca pode responder e quando chamar uma pessoa",
  "urgências e situações delicadas",
].join("; ");

/** Próximas perguntas da entrevista de treinamento da IARA. */
export const nextIaraQuestions = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PerguntasInput.parse(input))
  .handler(async ({ data }): Promise<PerguntaIara[]> => {
    const historico = data.respondidas.length
      ? data.respondidas.map((p, i) => `${i + 1}. P: ${p.pergunta}\n   R: ${p.resposta}`).join("\n")
      : "(ainda não há respostas)";

    const json = await gerar(
      [
        BASE,
        "Sua tarefa agora é propor as PRÓXIMAS perguntas da entrevista, uma de cada vez, na ordem em que fazem mais sentido.",
        `Temas que precisam ser cobertos ao longo do treinamento: ${TEMAS}.`,
        "Nunca repita uma pergunta já respondida e nunca peça algo que já foi informado.",
        "Cada pergunta deve ser curta, direta e prática, do jeito que se pergunta a um médico ocupado.",
        'Responda SOMENTE com JSON válido: {"perguntas":[{"tema":"...","pergunta":"...","porque":"para que serve essa informação, em uma frase"}]}',
        "Devolva no máximo 3 perguntas.",
      ].join(" "),
      [
        data.foco ? `O médico quer focar em: ${data.foco}` : "",
        "Perguntas já respondidas:",
        historico,
      ]
        .filter(Boolean)
        .join("\n"),
    );

    try {
      return PerguntasSaida.parse(JSON.parse(json)).perguntas.slice(0, 3);
    } catch {
      return [
        {
          tema: "geral",
          pergunta: "Como você quer que a IARA se apresente na primeira mensagem ao paciente?",
          porque: "Define o tom de todo o atendimento fora do horário.",
        },
      ];
    }
  });

/** Converte o treinamento da IARA em modelos de mensagem para a equipe humana. */
export const iaraTemplatesFromTraining = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => ModelosInput.parse(input))
  .handler(async ({ data }): Promise<ModeloGerado[]> => {
    const historico = data.respondidas
      .map((p, i) => `${i + 1}. P: ${p.pergunta}\n   R: ${p.resposta}`)
      .join("\n");

    const json = await gerar(
      [
        BASE,
        "Sua tarefa agora é transformar o que você aprendeu com o médico em modelos de mensagem de WhatsApp para a secretária humana usar.",
        "Use apenas informações presentes nas respostas do médico. Onde faltar um dado, deixe um espaço entre colchetes, como [data], [horário] ou [valor].",
        "Cada modelo: frases curtas, cordial, no máximo um emoji, sem promessa de cura ou resultado, sem orientação clínica.",
        'Responda SOMENTE com JSON válido: {"modelos":[{"title":"nome curto do modelo","channel":"whatsapp","body":"texto da mensagem"}]}',
        "Devolva entre 3 e 6 modelos, sem repetir assuntos.",
      ].join(" "),
      ["Treinamento dado pelo médico:", historico].join("\n"),
    );

    try {
      return ModelosSaida.parse(JSON.parse(json)).modelos.slice(0, 6);
    } catch {
      throw new Error("Não consegui gerar os modelos agora. Tente novamente em instantes.");
    }
  });
