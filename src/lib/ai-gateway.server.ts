import { createOpenAI } from "@ai-sdk/openai";

/**
 * Ponte única com a OpenAI.
 *
 * O CRM nasceu chamando o gateway de IA da Lovable, que só existe dentro da
 * Lovable. Com o deploy na Vercel, a conversa passa a ser direta com a OpenAI,
 * usando a chave do próprio projeto (OPENAI_API_KEY).
 *
 * O sufixo .server.ts impede o Vite de mandar este arquivo para o navegador —
 * a chave nunca sai do servidor. Arquivos *.functions.ts vão para o bundle do
 * cliente, então devem importar este módulo dinamicamente, dentro do handler.
 *
 * Dois níveis de modelo:
 * - "rapido": chats, sugestões e rascunhos curtos (antes: Gemini Flash).
 * - "avancado": relatórios clínicos e leitura de laudos (antes: GPT via gateway).
 * Os dois podem ser trocados por variável de ambiente, sem mexer no código.
 */
export type AiTier = "rapido" | "avancado";

const MODELO_PADRAO = "gpt-5.5";

/** Lido na hora da chamada: em serverless o env só existe durante a requisição. */
export function getAiApiKey(): string | undefined {
  return process.env["OPENAI_API_KEY"] || undefined;
}

export function aiModelId(tier: AiTier = "rapido"): string {
  const avancado = process.env["OPENAI_MODEL"] || MODELO_PADRAO;
  if (tier === "avancado") return avancado;
  return process.env["OPENAI_MODEL_RAPIDO"] || avancado;
}

/** Devolve uma função que entrega o modelo do nível pedido. */
export function createAiProvider(apiKey: string) {
  const openai = createOpenAI({ apiKey });
  return (tier: AiTier = "rapido") => openai(aiModelId(tier));
}

/** Provider cru, para quem precisa da API Responses com opções próprias. */
export function createOpenAIProvider(apiKey: string) {
  return createOpenAI({ apiKey });
}
