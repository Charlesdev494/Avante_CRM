import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({
  saleId: z.string().uuid(),
  context: z.string().min(1),
});

const SYSTEM =
  "Você é o agente de conformidade comercial da AVANTE Dashboard, clínica de tratamento da dor no Brasil. " +
  "Sua função é conferir se a proposta que o médico enviou ao comercial está pronta para ser apresentada ao paciente. " +
  "Você NÃO aprova nem reprova nada: você sinaliza. A equipe segue com a proposta de qualquer forma.\n" +
  "Confira: valor preenchido, plano coerente com a queixa, leitura comercial (capacidade financeira, urgência, " +
  "preferência de atendimento) presente, e se há informação faltando para a atendente conduzir a conversa.\n" +
  "Responda EXATAMENTE neste formato, sem markdown:\n" +
  "SITUACAO: CONFORME | ATENCAO | INCOMPLETA\n" +
  "RESUMO: uma frase dizendo o que a atendente precisa saber.\n" +
  "FALTA: itens faltantes separados por ponto e vírgula, ou 'nada'.\n" +
  "ABERTURA: uma frase pronta para a atendente iniciar a conversa com o paciente.\n" +
  "Use português do Brasil correto, tom empático e direto. Não invente valores nem dados clínicos.";

const STATUS_MAP: Record<string, string> = {
  CONFORME: "conforme",
  ATENCAO: "atencao",
  INCOMPLETA: "incompleta",
};

/** Confere a proposta com a IA e grava o parecer na própria proposta. Nunca bloqueia o envio. */
export const reviewProposal = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) {
      return { status: "pendente", notes: "Conferência indisponível: chave de IA não configurada." };
    }

    let status = "pendente";
    let notes = "";

    try {
      const { streamText } = await import("ai");
      const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
      const gateway = createLovableAiGatewayProvider(apiKey);

      const result = streamText({
        model: gateway("google/gemini-3.6-flash"),
        system: SYSTEM,
        prompt: `Proposta a conferir:\n\n${data.context}`,
      });
      const text = await result.text;
      notes = text.trim();

      const match = /SITUACAO:\s*([A-ZÇÃ_]+)/i.exec(notes);
      const key = (match?.[1] ?? "").toUpperCase().replace("Ç", "C").replace("Ã", "A");
      status = STATUS_MAP[key] ?? "atencao";
    } catch (err) {
      status = "pendente";
      notes = `Não foi possível conferir agora: ${err instanceof Error ? err.message : "erro na IA"}. A proposta segue disponível para o comercial.`;
    }

    const { data: sale, error } = await context.supabase
      .from("package_sales")
      .update({
        ai_review_status: status,
        ai_review_notes: notes,
        ai_reviewed_at: new Date().toISOString(),
      })
      .eq("id", data.saleId)
      .select("patient_id, package_name")
      .maybeSingle();
    if (error) throw new Error(error.message);

    // A conferência da IA entra no histórico do paciente com autor "ia".
    if (sale?.patient_id) {
      await context.supabase.from("follow_ups").insert({
        patient_id: sale.patient_id,
        channel: "agente:proposta",
        summary: `Conferência da proposta ${sale.package_name ?? ""} (${status}).\n\n${notes}`.slice(0, 8000),
        author: "ia",
        created_by: context.userId,
      });
    }

    return { status, notes };
  });
