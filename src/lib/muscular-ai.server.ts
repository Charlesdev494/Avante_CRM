import { streamText, Output, type ModelMessage } from "ai";
import type { z } from "zod";

import { aiModelId, createOpenAIProvider } from "@/lib/ai-gateway.server";

/** Chamada estruturada (JSON validado) direto na OpenAI, via Responses. */
export async function structuredCall<T>(opts: {
  apiKey: string;
  system: string;
  messages: ModelMessage[];
  schema: z.ZodType<T>;
  name: string;
}): Promise<T> {
  const provider = createOpenAIProvider(opts.apiKey);
  const result = streamText({
    model: provider.responses(aiModelId("avancado")),
    system: opts.system,
    messages: opts.messages,
    output: Output.object({ schema: opts.schema, name: opts.name }),
    maxRetries: 0,
    providerOptions: {
      openai: {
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

/** Texto livre (Markdown) direto na OpenAI, via Responses com streaming. */
export async function textCall(opts: {
  apiKey: string;
  system: string;
  prompt: string;
}): Promise<string> {
  const provider = createOpenAIProvider(opts.apiKey);
  const result = streamText({
    model: provider.responses(aiModelId("avancado")),
    system: opts.system,
    prompt: opts.prompt,
    maxRetries: 0,
    providerOptions: {
      openai: {
        reasoningEffort: "low",
        reasoningSummary: "auto",
        store: false,
        include: ["reasoning.encrypted_content"],
      },
    },
  });
  return (await result.text).trim();
}
