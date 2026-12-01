import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { SCREENING_LINK_DAYS, SCREENING_QUESTIONS } from "@/lib/screening";
import { ALWAYS_SENT, type Instrument } from "@/lib/instruments";

const CreateInput = z.object({
  leadId: z.string().uuid().optional(),
  patientId: z.string().uuid().optional(),
  questionnaireName: z.string().min(2).max(160),
  /** Instrumentos extras pedidos pelo médico; EVA e Mapa da dor entram sempre. */
  instruments: z.array(z.string().min(2).max(160)).max(20).optional(),
  /** Pacotes prontos (ex.: D0 lombar) não recebem EVA e Mapa da dor automáticos. */
  skipDefaults: z.boolean().optional(),
});

function newToken() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 28);
}

function isoPlusDays(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString();
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Gera o link público do questionário de triagem para um lead ou paciente.
 * Cria o paciente a partir do lead quando ainda não existe, registra o
 * questionário como "enviado" e grava a interação no histórico.
 */
export const createScreeningLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => CreateInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;

    let patientId = data.patientId ?? null;
    let patientName = "";
    let whatsapp: string | null = null;
    let unitId: string | null = null;
    let leadId = data.leadId ?? null;

    if (leadId) {
      const { data: lead, error } = await supabase
        .from("crm_leads")
        .select("id, full_name, whatsapp, phone, unit_id, patient_id, scheduled_date, owner_id, payer")
        .eq("id", leadId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!lead) throw new Error("Lead não encontrado.");
      patientName = lead.full_name;
      whatsapp = lead.whatsapp ?? lead.phone ?? null;
      unitId = lead.unit_id ?? null;
      patientId = patientId ?? lead.patient_id ?? null;

      if (!patientId) {
        const { data: created, error: cErr } = await supabase
          .from("patients")
          .insert({
            full_name: lead.full_name,
            whatsapp,
            phone: whatsapp,
            unit_id: unitId,
            consult_date: lead.scheduled_date ?? today(),
            stage: "pos_consulta",
            owner_id: lead.owner_id ?? userId,
            next_step: "Responder o questionário de triagem",
            next_step_due: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
            payment_type: lead.payer === "unimed" ? "convenio" : "particular",
            created_by: userId,
          })
          .select("id")
          .single();
        if (cErr) throw new Error(cErr.message);
        patientId = created.id;
        await supabase.from("crm_leads").update({ patient_id: patientId }).eq("id", leadId);
      }
    }

    if (!patientId) throw new Error("Informe o paciente ou o lead.");

    if (!patientName) {
      const { data: p, error } = await supabase
        .from("patients")
        .select("full_name, whatsapp, phone, unit_id")
        .eq("id", patientId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!p) throw new Error("Paciente não encontrado.");
      patientName = p.full_name;
      whatsapp = p.whatsapp ?? p.phone ?? null;
      unitId = p.unit_id ?? null;
    }

    // Monta a lista final: EVA e Mapa da dor entram sempre, sem repetir.
    const pedidos = [...(data.skipDefaults ? [] : ALWAYS_SENT), data.questionnaireName, ...(data.instruments ?? [])];
    const { data: defs } = await supabase
      .from("questionnaire_instruments")
      .select("name, active, licenca, substituto, panel");
    // Cefaleia com bandeira vermelha: nada da cefaleia sai antes da conduta médica.
    const { data: gate } = await supabase.from("patients").select("headache_gate").eq("id", patientId).maybeSingle();
    if (gate?.headache_gate === "aguardando_conduta" &&
        pedidos.some((n) => (defs ?? []).find((d) => d.name === n)?.panel === "cefaleia")) {
      throw new Error("Cefaleia com bandeira vermelha: aguardando o médico registrar a conduta.");
    }
    // Licença paga (ou desativado) nunca é enviado: troca pelo substituto ativo, se houver.
    const ok = (n: string) => (defs ?? []).some((d) => d.name === n && d.active && d.licenca !== "paga");
    const resolve = (n: string) => {
      if (ok(n)) return n;
      const sub = (defs ?? []).find((d) => d.name === n)?.substituto;
      return sub && ok(sub) ? sub : null;
    };
    const nomes: string[] = [];
    for (const n0 of pedidos) {
      const n = resolve(n0);
      if (n && !nomes.includes(n)) nomes.push(n);
    }
    if (!nomes.length) throw new Error("Nenhum instrumento disponível para envio (licença paga ou desativado).");

    // Reaproveita um link ainda válido com exatamente os mesmos instrumentos.
    const { data: abertos } = await supabase
      .from("screening_links")
      .select("token, items")
      .eq("patient_id", patientId)
      .is("answered_at", null)
      .gt("expires_at", new Date().toISOString())
      .order("created_at", { ascending: false })
      .limit(5);

    const mesmo = (abertos ?? []).find((l) => {
      const atuais = (Array.isArray(l.items) ? l.items : []) as { name?: string }[];
      const lista = atuais.map((i) => i.name ?? "");
      return lista.length === nomes.length && nomes.every((n) => lista.includes(n));
    });
    if (mesmo?.token) {
      return { token: mesmo.token, patientId, patientName, whatsapp, reused: true, names: nomes };
    }

    const items: { name: string; questionnaire_id: string | null }[] = [];
    for (const nome of nomes) {
      const { data: quest, error: qErr } = await supabase
        .from("questionnaires")
        .insert({
          patient_id: patientId,
          name: nome,
          is_custom: false,
          status: "enviado",
          needs_doctor_review: true,
          guidance: "Enviado ao paciente por link.",
          due_date: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
          created_by: userId,
        })
        .select("id")
        .single();
      if (qErr) throw new Error(qErr.message);
      items.push({ name: nome, questionnaire_id: quest.id });
    }

    const token = newToken();
    const { error: lErr } = await supabase.from("screening_links").insert({
      token,
      patient_id: patientId,
      lead_id: leadId,
      questionnaire_id: items[0]?.questionnaire_id ?? null,
      unit_id: unitId,
      questionnaire_name: nomes.join(" · "),
      patient_name: patientName,
      items,
      expires_at: isoPlusDays(SCREENING_LINK_DAYS),
      created_by: userId,
    });
    if (lErr) throw new Error(lErr.message);

    await supabase.from("follow_ups").insert({
      patient_id: patientId,
      lead_id: leadId,
      unit_id: unitId,
      channel: "whatsapp",
      author: "ia",
      summary: `Link com ${nomes.length} questionário(s) gerado para envio ao paciente: ${nomes.join(", ")}.`,
      created_by: userId,
    });

    return { token, patientId, patientName, whatsapp, reused: false, names: nomes };
  });

const TokenInput = z.object({ token: z.string().min(6).max(64) });

/** Leitura pública do link de triagem (usada pela tela sem login). */
export const loadScreening = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => TokenInput.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: link } = await supabaseAdmin
      .from("screening_links")
      .select("token, questionnaire_name, patient_name, expires_at, answered_at, items")
      .eq("token", data.token)
      .maybeSingle();

    if (!link) return { state: "invalido" as const };
    if (link.answered_at) return { state: "respondido" as const, patientName: link.patient_name };
    if (new Date(link.expires_at).getTime() < Date.now()) {
      return { state: "expirado" as const, patientName: link.patient_name };
    }
    const items = (Array.isArray(link.items) ? link.items : []) as {
      name?: string;
      answered_at?: string | null;
    }[];
    const nomes = items.map((i) => i.name ?? "").filter(Boolean);

    if (!nomes.length) {
      // Links antigos continuam abrindo o formulário curto de triagem.
      return {
        state: "aberto" as const,
        patientName: link.patient_name,
        questionnaireName: link.questionnaire_name,
        questions: SCREENING_QUESTIONS,
        instruments: [] as Instrument[],
        answered: [] as string[],
      };
    }

    const { data: defs } = await supabaseAdmin
      .from("questionnaire_instruments")
      .select("id, name, panel, intro, items, scoring, active, sort_order, licenca")
      .in("name", nomes)
      .neq("licenca", "paga");

    const ordenados = nomes
      .map((n) => (defs ?? []).find((d) => d.name === n))
      .filter(Boolean) as unknown as Instrument[];

    return {
      state: "aberto" as const,
      patientName: link.patient_name,
      questionnaireName: link.questionnaire_name,
      questions: SCREENING_QUESTIONS,
      instruments: ordenados,
      answered: items.filter((i) => i.answered_at).map((i) => i.name ?? ""),
    };
  });
