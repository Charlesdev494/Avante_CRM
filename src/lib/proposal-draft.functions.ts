import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

const Input = z.object({ patientId: z.string().uuid() });

const SYSTEM =
  "Você é o assistente clínico-comercial da AVANTE Dashboard, clínica de tratamento da dor no Brasil. " +
  "A partir do perfil do paciente e do catálogo de planos da clínica, sugira um RASCUNHO de proposta de " +
  "procedimentos e acompanhamento. Este rascunho NÃO é uma decisão: o médico ainda vai revisar e aprovar.\n" +
  "Regras: use apenas as informações recebidas; não invente diagnóstico, exame, medicação nem valor fora do catálogo; " +
  "escreva em português do Brasil correto, claro e empático.\n" +
  "Responda EXATAMENTE neste formato, sem markdown:\n" +
  "PLANO: nome exato de um plano do catálogo, ou 'A definir'\n" +
  "VALOR: valor em reais só com números (ex.: 4800), ou 0 se não houver\n" +
  "PROPOSTA: 5 a 10 linhas explicando o que foi observado, quais procedimentos sugerir e por quê, " +
  "o que compõe o acompanhamento e qual o próximo passo.";

/**
 * Gera um rascunho de proposta com a IA e grava em propostas com status "rascunho".
 * Nunca aprova nada: a aprovação é uma ação explícita do médico na tela.
 */
export const generateProposalDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("IA indisponível: chave não configurada.");

    const supabase = context.supabase;

    const [patientRes, roleRes] = await Promise.all([
      supabase.from("patients").select("*").eq("id", data.patientId).maybeSingle(),
      supabase.rpc("is_clinical_reader" as never),
    ]);
    if (!roleRes.data) throw new Error("Somente a equipe clínica pode gerar o rascunho.");
    const patient = patientRes.data as Record<string, unknown> | null;
    if (!patient) throw new Error("Paciente não encontrado.");

    const [{ data: questionnaires }, { data: tests }, { data: responses }, { data: packages }] =
      await Promise.all([
        supabase.from("questionnaires").select("name, status").eq("patient_id", data.patientId),
        supabase
          .from("functional_tests")
          .select("name, status, result_text, ai_report")
          .eq("patient_id", data.patientId),
        supabase
          .from("questionnaire_responses")
          .select("payload, score, created_at")
          .eq("patient_id", data.patientId)
          .order("created_at", { ascending: false })
          .limit(1),
        supabase
          .from("treatment_packages")
          .select("name, summary, blocks_description, price_cents, installments, includes")
          .eq("active", true)
          .order("sort_order", { ascending: true }),
      ]);

    const catalogo = (packages ?? [])
      .map((p) => {
        const row = p as Record<string, unknown>;
        const preco = typeof row["price_cents"] === "number" ? (row["price_cents"] as number) / 100 : null;
        return `- ${String(row["name"])} — ${preco ? `R$ ${preco.toFixed(2)}` : "valor a definir"} · ${
          row["summary"] ?? row["blocks_description"] ?? "sem descrição"
        }`;
      })
      .join("\n");

    const perfil = [
      `Paciente: ${String(patient["name"] ?? "")}`,
      patient["main_goal"] ? `Objetivo do paciente: ${String(patient["main_goal"])}` : "",
      patient["operational_summary"] ? `Resumo operacional: ${String(patient["operational_summary"])}` : "",
      patient["next_step"] ? `Próximo passo já definido: ${String(patient["next_step"])}` : "",
      `Questionários: ${(questionnaires ?? [])
        .map((q) => `${String((q as Record<string, unknown>)["name"])} (${String((q as Record<string, unknown>)["status"])})`)
        .join("; ") || "nenhum"}`,
      `Testes funcionais: ${(tests ?? [])
        .map((t) => {
          const row = t as Record<string, unknown>;
          return `${String(row["name"])} (${String(row["status"])})${row["result_text"] ? `: ${String(row["result_text"])}` : ""}${
            row["ai_report"] ? ` | leitura: ${String(row["ai_report"]).slice(0, 400)}` : ""
          }`;
        })
        .join("\n") || "nenhum"}`,
      responses?.[0]
        ? `Triagem respondida pelo paciente: ${JSON.stringify((responses[0] as { payload: unknown }).payload)}`
        : "Triagem: sem resposta registrada.",
      `\nCatálogo de planos da clínica:\n${catalogo || "catálogo vazio"}`,
    ]
      .filter(Boolean)
      .join("\n");

    const { streamText } = await import("ai");
    const { createLovableAiGatewayProvider } = await import("@/lib/ai-gateway.server");
    const gateway = createLovableAiGatewayProvider(apiKey);

    const result = streamText({
      model: gateway("google/gemini-3.6-flash"),
      system: SYSTEM,
      prompt: perfil,
    });
    const text = (await result.text).trim();

    const planoMatch = /PLANO:\s*(.+)/i.exec(text);
    const valorMatch = /VALOR:\s*([\d.,]+)/i.exec(text);
    const propostaMatch = /PROPOSTA:\s*([\s\S]+)/i.exec(text);

    const plano = (planoMatch?.[1] ?? "").trim() || "Proposta em rascunho";
    const valorNum = Number((valorMatch?.[1] ?? "0").replace(/\./g, "").replace(",", "."));
    const priceCents = Number.isFinite(valorNum) && valorNum > 0 ? Math.round(valorNum * 100) : null;
    const proposta = (propostaMatch?.[1] ?? text).trim();

    const { data: inserted, error } = await supabase
      .from("package_sales")
      .insert({
        patient_id: data.patientId,
        package_name: plano,
        price_cents: priceCents,
        status: "rascunho",
        doctor_approved: false,
        ai_draft: proposta,
        created_by: context.userId,
      } as never)
      .select("id")
      .single();
    if (error) throw new Error(error.message);

    return { id: (inserted as { id: string }).id, packageName: plano, priceCents, draft: proposta };
  });
