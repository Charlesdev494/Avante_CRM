import { createFileRoute } from "@tanstack/react-router";
import { generateText } from "ai";
import { foraDoHorario, iaraSystemPrompt, proximoAtendimento } from "@/lib/iara";

type Turno = { role: "user" | "assistant"; content: string };
type Body = {
  telefone?: string;
  nome?: string;
  mensagem?: string;
  unidade?: string;
  contexto?: string;
  historico?: Turno[];
};

/**
 * Canal público da IARA para integração com WhatsApp/chatbot externo.
 * Exige o cabeçalho x-iara-token igual ao segredo IARA_WEBHOOK_TOKEN.
 */
export const Route = createFileRoute("/api/public/iara")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["IARA_WEBHOOK_TOKEN"];
        if (!secret) return new Response("Canal indisponível.", { status: 503 });
        if (request.headers.get("x-iara-token") !== secret) {
          return new Response("Não autorizado.", { status: 401 });
        }

        let body: Body;
        try {
          body = (await request.json()) as Body;
        } catch {
          return new Response("JSON inválido.", { status: 400 });
        }

        const mensagem = (body.mensagem ?? "").toString().trim().slice(0, 4000);
        if (!mensagem) return new Response("Mensagem ausente.", { status: 400 });

        const apiKey = process.env["LOVABLE_API_KEY"];
        if (!apiKey) return new Response("IA indisponível.", { status: 500 });

        const agora = new Date();
        const fora = foraDoHorario(agora);

        const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
        const gateway = createLovableAiGatewayProvider(apiKey);

        // O treinamento dado pelo médico entra sempre no contexto da IARA.
        let treinamento = "";
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const { data: linhas } = await supabaseAdmin
            .from("iara_training")
            .select("pergunta,resposta,sort_order")
            .order("sort_order");
          treinamento = (linhas ?? [])
            .filter((l) => typeof l.resposta === "string" && l.resposta.trim())
            .map((l) => `- ${l.pergunta}\n  ${String(l.resposta).trim()}`)
            .join("\n");
        } catch {
          // Sem treinamento carregado, a IARA segue com o contexto enviado.
        }

        const contextoFinal = [body.contexto ?? "", treinamento ? `Treinamento do Dr. Charles:\n${treinamento}` : ""]
          .filter(Boolean)
          .join("\n\n");

        const historico = (Array.isArray(body.historico) ? body.historico : [])
          .slice(-12)
          .filter((t) => t && (t.role === "user" || t.role === "assistant") && typeof t.content === "string")
          .map((t) => ({ role: t.role, content: t.content.slice(0, 2000) }));

        const { text } = await generateText({
          model: gateway("google/gemini-3.6-flash"),
          system: iaraSystemPrompt({
            foraDoHorario: fora,
            retorno: proximoAtendimento(agora),
            unidades: ["Campinas", "Divinópolis"],
            ...(contextoFinal ? { contexto: contextoFinal } : {}),
            ...(body.nome ? {} : {}),
          }),
          messages: [
            ...historico,
            { role: "user" as const, content: body.nome ? `[${body.nome}] ${mensagem}` : mensagem },
          ],
        });

        // Registra/atualiza o lead para a equipe retornar no horário comercial.
        let leadId: string | null = null;
        try {
          const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
          const telefone = (body.telefone ?? "").replace(/\D/g, "").slice(0, 20);
          if (telefone) {
            const { data: existente } = await supabaseAdmin
              .from("crm_leads")
              .select("id")
              .eq("whatsapp", telefone)
              .limit(1)
              .maybeSingle();
            if (existente?.id) {
              leadId = existente.id as string;
              await supabaseAdmin
                .from("crm_leads")
                .update({ notes: `Última mensagem via IARA: ${mensagem}` })
                .eq("id", leadId);
            } else {
              const { data: novo } = await supabaseAdmin
                .from("crm_leads")
                .insert({
                  full_name: body.nome?.trim() || `Contato ${telefone.slice(-4)}`,
                  whatsapp: telefone,
                  phone: telefone,
                  payer: "particular",
                  source: "outros",
                  attendant_label: "IARA (secretária virtual)",
                  status: "novo",
                  first_contact_at: agora.toISOString().slice(0, 10),
                  notes: `Primeira mensagem via IARA: ${mensagem}`,
                })
                .select("id")
                .single();
              leadId = (novo?.id as string) ?? null;
            }
          }
        } catch {
          // O atendimento não pode falhar por causa do registro do lead.
        }

        return Response.json({
          resposta: text,
          fora_do_horario: fora,
          retorno_humano: proximoAtendimento(agora),
          lead_id: leadId,
        });
      },
    },
  },
});
