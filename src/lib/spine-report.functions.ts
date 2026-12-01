import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  SPINE_DOCTOR_PROMPT,
  SPINE_PATIENT_PROMPT,
  SPINE_REPORT_LABEL,
  buildSpinePayload,
  missingForSpine,
  type RespLike,
} from "@/lib/spine-report";
import type { OpioidMed } from "@/lib/lumbar";

/** Gera L1/L2/L3/RM do Plano de coluna e aplica a regra de envio (liberado x aguardando aprovação). */
export const generateSpineReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ planId: z.string().uuid(), kind: z.enum(["L1", "L2", "L3", "RM"]) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("IA indisponível: chave não configurada.");
    const { supabase, userId } = context;

    const { data: plan, error } = await supabase.from("lumbar_plans").select("*").eq("id", data.planId).maybeSingle();
    if (error) throw new Error(error.message);
    if (!plan) throw new Error("Plano não encontrado.");

    const [pat, resp, allPlans, steps, ther, blocks, opme, prev] = await Promise.all([
      supabase.from("patients").select("full_name, critical_alert, opioid_meds").eq("id", plan.patient_id).maybeSingle(),
      supabase.from("questionnaire_responses").select("questionnaire_name, submitted_at, payload").eq("patient_id", plan.patient_id),
      supabase.from("lumbar_plans").select("id, package_code").eq("patient_id", plan.patient_id),
      supabase.from("lumbar_plan_steps").select("plan_id, kind, due_date, status, notes").eq("patient_id", plan.patient_id),
      supabase.from("therapy_sessions").select("status").eq("plan_id", plan.id),
      supabase.from("block_results").select("*").eq("plan_id", plan.id).order("created_at", { ascending: false }).limit(1),
      supabase.from("opme_requests").select("status, items").eq("plan_id", plan.id),
      supabase.from("spine_reports").select("payload").eq("patient_id", plan.patient_id).in("kind", ["L1", "L3"]).order("created_at", { ascending: false }).limit(1),
    ]);
    const p = pat.data;
    if (!p) throw new Error("Paciente não encontrado.");
    const codeOf = new Map((allPlans.data ?? []).map((x) => [x.id, x.package_code]));
    const stepsAll = steps.data ?? [];
    const sessionsDone = stepsAll
      .filter((s) => s.kind === "sessao" && s.status === "feito")
      .map((s) => ({ date: s.due_date, code: codeOf.get(s.plan_id) ?? "" }))
      .sort((a, b) => a.date.localeCompare(b.date));
    const adherenceDays = stepsAll
      .filter((s) => s.plan_id === plan.id && s.kind === "adesao" && s.status === "feito" && s.notes && /^\d$/.test(s.notes.trim()))
      .map((s) => Number(s.notes));
    const b = blocks.data?.[0];
    const prevHex = ((prev.data?.[0]?.payload as { hexagono?: { chave: string; nota: number | null }[] } | undefined)?.hexagono ?? null);

    const { payload, needsApproval, reasons } = buildSpinePayload({
      kind: data.kind,
      firstName: p.full_name.trim().split(/\s+/)[0] ?? "",
      plan,
      responses: (resp.data ?? []) as RespLike[],
      sessionsDone,
      therapiesDone: (ther.data ?? []).filter((t) => t.status === "presente").length,
      adherenceDays,
      block: b ? { nrs_pre: Number(b.nrs_pre), nrs_post: Number(b.nrs_post), relief_pct: b.relief_pct === null ? null : Number(b.relief_pct), threshold: b.threshold, decision: b.decision } : null,
      opme: opme.data ?? [],
      meds: (Array.isArray(p.opioid_meds) ? p.opioid_meds : []) as unknown as OpioidMed[],
      medsBaseline: null,
      criticalAlert: p.critical_alert,
      previousHex: data.kind === "L3" ? prevHex : null,
    });
    const falta = missingForSpine(data.kind, payload);
    if (falta) return { id: null, needsApproval: false, reasons: [] as string[], error: falta };

    const { textCall } = await import("@/lib/muscular-ai.server");
    const json = JSON.stringify(payload);
    const [patientMd, doctorSummary] = await Promise.all([
      data.kind === "RM" ? Promise.resolve(null) : textCall({ apiKey, system: SPINE_PATIENT_PROMPT, prompt: json }),
      textCall({ apiKey, system: SPINE_DOCTOR_PROMPT, prompt: json }),
    ]);

    const { data: row, error: iErr } = await supabase
      .from("spine_reports")
      .insert({
        patient_id: plan.patient_id,
        plan_id: plan.id,
        region: payload.regiao,
        kind: data.kind,
        payload: JSON.parse(json),
        patient_md: patientMd,
        doctor_summary: doctorSummary,
        needs_approval: needsApproval,
        approval_reasons: reasons,
        status: needsApproval ? "aguardando_aprovacao" : "liberado",
        created_by: userId,
      })
      .select("id")
      .maybeSingle();
    if (iErr) throw new Error(iErr.message);

    if (needsApproval && data.kind !== "RM") {
      await supabase.from("tasks").insert({
        patient_id: plan.patient_id,
        title: `Aprovar relatório de coluna (${SPINE_REPORT_LABEL[data.kind]})`,
        details: `Motivos: ${reasons.join("; ")}. O relatório não é enviado ao paciente sem sua aprovação.`,
        type: "acompanhamento",
        priority: payload.alertas.length ? "alta" : "media",
        status: "pendente",
        due_date: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
        needs_doctor_review: true,
        created_by: userId,
      });
    }
    return { id: row?.id ?? null, needsApproval, reasons, error: null as string | null };
  });

/** Aprovação pelo médico, com o texto final. Registra quem e quando. */
export const approveSpineReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ id: z.string().uuid(), text: z.string().min(20).max(20000) }).parse(i))
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: isDoc }, { data: isAdmin }] = await Promise.all([
      supabase.rpc("has_role", { _user_id: userId, _role: "medico" }),
      supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    ]);
    if (!isDoc && !isAdmin) throw new Error("Somente o médico pode aprovar.");
    const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle();
    const { error } = await supabase
      .from("spine_reports")
      .update({ edited_md: data.text, status: "aprovado", approved_by: userId, approved_label: prof?.full_name ?? null, approved_at: new Date().toISOString() })
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
