import { createFileRoute } from "@tanstack/react-router";
import { convertToModelMessages, streamText, type UIMessage } from "ai";
import { foraDoHorario, iaraSystemPrompt, proximoAtendimento } from "@/lib/iara";

type Body = {
  messages?: unknown;
  contexto?: string;
  forcarForaDoHorario?: boolean;
  medico?: string;
  bio?: string;
  valores?: string;
  unidades?: string[];
};

export const Route = createFileRoute("/api/iara")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const body = (await request.json()) as Body;
        if (!Array.isArray(body.messages)) return new Response("Mensagens ausentes.", { status: 400 });

        const token = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "");
        if (!token) return new Response("Não autenticado.", { status: 401 });

        const supabaseUrl = process.env["SUPABASE_URL"];
        const supabaseKey = process.env["SUPABASE_PUBLISHABLE_KEY"] ?? process.env["SUPABASE_ANON_KEY"];
        if (supabaseUrl && supabaseKey) {
          const check = await fetch(`${supabaseUrl}/auth/v1/user`, {
            headers: { apikey: supabaseKey, Authorization: `Bearer ${token}` },
          });
          if (!check.ok) return new Response("Não autenticado.", { status: 401 });
        }

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return new Response("IA indisponível: chave não configurada.", { status: 500 });

        const agora = new Date();
        const fora = body.forcarForaDoHorario ?? foraDoHorario(agora);

        const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
        const gateway = createLovableAiGatewayProvider(apiKey);
        const messages = body.messages as UIMessage[];

        const result = streamText({
          model: gateway("google/gemini-3.6-flash"),
          system: iaraSystemPrompt({
            foraDoHorario: fora,
            retorno: proximoAtendimento(agora),
            ...(body.unidades?.length ? { unidades: body.unidades } : {}),
            ...(body.medico ? { medico: body.medico } : {}),
            ...(body.bio ? { bio: body.bio } : {}),
            ...(body.valores ? { valores: body.valores } : {}),
            ...(body.contexto ? { contexto: body.contexto } : {}),
          }),
          messages: await convertToModelMessages(messages),
        });

        return result.toUIMessageStreamResponse({ originalMessages: messages });
      },
    },
  },
});
