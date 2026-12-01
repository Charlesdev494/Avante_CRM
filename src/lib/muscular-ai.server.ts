import { createOpenAI } from "@ai-sdk/openai";
import { streamText, Output, type ModelMessage } from "ai";
import type { z } from "zod";

const MODEL = "openai/gpt-6-astra";

/** Chamada estruturada (JSON validado) pelo Lovable AI Gateway, via Responses. */
export async function structuredCall<T>(opts: {
  apiKey: string;
  system: string;
  messages: ModelMessage[];
  schema: z.ZodType<T>;
  name: string;
}): Promise<T> {
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey: opts.apiKey,
    headers: { "Lovable-API-Key": opts.apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
  });
  const result = streamText({
    model: provider.responses(MODEL),
    system: opts.system,
    messages: opts.messages,
    output: Output.object({ schema: opts.schema, name: opts.name }),
    maxRetries: 0,
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: "medium",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  const out = await result.output;
  return opts.schema.parse(out);
}

/** Texto livre (Markdown) pelo Lovable AI Gateway, via Responses com streaming. */
export async function textCall(opts: { apiKey: string; system: string; prompt: string }): Promise<string> {
  const provider = createOpenAI({
    baseURL: "https://ai.gateway.lovable.dev/v1",
    apiKey: opts.apiKey,
    headers: { "Lovable-API-Key": opts.apiKey, "X-Lovable-AIG-SDK": "vercel-ai-sdk" },
  });
  const result = streamText({
    model: provider.responses(MODEL),
    system: opts.system,
    prompt: opts.prompt,
    maxRetries: 0,
    providerOptions: {
      openai: {
        forceReasoning: true,
        reasoningEffort: "low",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  return (await result.text).trim();
}
