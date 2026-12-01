import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  SLEEP_DOCTOR_PROMPT,
  SLEEP_PATIENT_PROMPT,
  buildSleepPayload,
  missingFor,
  type SleepResponseLike,
} from "@/lib/sleep-report";
import { isSleepDiary, type SleepDiaryEntry } from "@/lib/sleep";

const SLEEP_NAMES = [
  "PROMIS Distúrbio do Sono",
  "PROMIS Prejuízo Relacionado ao Sono",
  "STOP-Bang (risco de apneia)",
  "Epworth (sonolência diurna)",
  "PSQI (qualidade do sono de Pittsburgh)",
];

/**
 * Monta o JSON (por código), pede à IA o texto ao paciente e o resumo técnico,
 * e aplica a regra de envio: normal/leve sem alerta = liberado; resto = aguardando aprovação.
 */
export const generateSleepReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z
      .object({
        patientId: z.string().uuid(),
        kind: z.enum(["R1", "R2", "R3", "R4"]),
        conduta: z.array(z.string().max(60)).max(20).default([]),
      })
      .parse(i),
  )
  .handler(async ({ data, context }) => {
    const apiKey = process.env["LOVABLE_API_KEY"];
    if (!apiKey) throw new Error("IA indisponível: chave não configurada.");
    const { supabase, userId } = context;

    const { data: patient, error: pErr } = await supabase
      .from("patients")
      .select("full_name, main_condition, procedure_suggested, current_medications, psg_iah, cpap_adherent, psg_iah_residual")
      .eq("id", data.patientId)
      .maybeSingle();
    if (pErr) throw new Error(pErr.message);
    if (!patient) throw new Error("Paciente não encontrado.");

    const { data: responses } = await supabase
      .from("questionnaire_responses")
      .select("questionnaire_name, score, submitted_at, payload")
      .eq("patient_id", data.patientId)
      .in("questionnaire_name", SLEEP_NAMES);

    // Diário: o pedido mais recente que tenha noites registradas.
    const { data: qs } = await supabase
      .from("questionnaires")
      .select("id, name, created_at")
      .eq("patient_id", data.patientId)
      .order("created_at", { ascending: false });
    let diary: SleepDiaryEntry[] = [];
    for (const q of (qs ?? []).filter((x) => isSleepDiary(x.name))) {
      const { data: e } = await supabase.from("sleep_diary_entries").select("*").eq("questionnaire_id", q.id);
      if (e?.length) {
        diary = e as unknown as SleepDiaryEntry[];
        break;
      }
    }

    const { data: anchorRows } = await supabase.from("sleep_axis_anchors" as never).select("*");
    const { data: prevRep } = await supabase
      .from("sleep_reports" as never)
      .select("payload")
      .eq("patient_id", data.patientId)
      .in("kind", ["R2", "R4"])
      .order("created_at", { ascending: false })
      .limit(1);
    const previousHex =
      ((prevRep?.[0] as unknown as { payload?: { hexagono_detalhe?: unknown } } | undefined)?.payload?.hexagono_detalhe ?? null) as
        import("@/lib/sleep-hexagon").SleepAxis[] | null;
    const p = patient as unknown as {
      psg_iah: number | null;
      cpap_adherent: boolean;
      psg_iah_residual: number | null;
      full_name: string;
      main_condition: string | null;
      procedure_suggested: string | null;
      current_medications: string | null;
    };
    const { payload, needsApproval, reasons } = buildSleepPayload({
      kind: data.kind,
      firstName: p.full_name.trim().split(/\s+/)[0] ?? "",
      responses: (responses ?? []) as unknown as SleepResponseLike[],
      diary: data.kind === "R2" || data.kind === "R3" ? diary : data.kind === "R1" ? [] : diary,
      patient: p,
      conduta: data.conduta,
      anchors: (anchorRows ?? []) as unknown as import("@/lib/sleep-hexagon").SleepAnchor[],
      psg: { psg_iah: p.psg_iah, cpap_adherent: p.cpap_adherent, psg_iah_residual: p.psg_iah_residual },
      previousHex: data.kind === "R4" || data.kind === "R2" ? previousHex : null,
    });
    const falta = missingFor(data.kind, payload);
    if (falta) return { id: null, needsApproval: false, reasons: [] as string[], error: falta };

    const { textCall } = await import("@/lib/muscular-ai.server");
    const json = JSON.stringify(payload);
    const [patientMd, doctorSummary] = await Promise.all([
      textCall({ apiKey, system: SLEEP_PATIENT_PROMPT, prompt: json }),
      data.kind === "R3"
        ? Promise.resolve(null)
        : textCall({ apiKey, system: SLEEP_DOCTOR_PROMPT, prompt: json }),
    ]);

    const { data: row, error } = await supabase
      .from("sleep_reports" as never)
      .insert({
        patient_id: data.patientId,
        kind: data.kind,
        payload,
        conduta: data.conduta,
        patient_md: patientMd,
        doctor_summary: doctorSummary,
        needs_approval: needsApproval,
        approval_reasons: reasons,
        status: needsApproval ? "aguardando_aprovacao" : "liberado",
        created_by: userId,
      } as never)
      .select("id")
      .maybeSingle();
    if (error) throw new Error(error.message);

    if (needsApproval) {
      await supabase.from("tasks").insert({
        patient_id: data.patientId,
        title: `Aprovar relatório de sono (${data.kind})`,
        details: `Motivos: ${reasons.join("; ")}. O relatório não é enviado ao paciente sem sua aprovação.`,
        type: "questionario",
        priority: payload.alertas.length ? "alta" : "media",
        status: "pendente",
        due_date: new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10),
        created_by: userId,
      } as never);
    }
    return { id: (row as unknown as { id: string } | null)?.id ?? null, needsApproval, reasons, error: null as string | null };
  });

/** Aprovação (somente médico/admin), com o texto final editado. Fica registrado quem e quando. */
export const approveSleepReport = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) =>
    z.object({ id: z.string().uuid(), text: z.string().min(20).max(20000) }).parse(i),
  )
  .handler(async ({ data, context }) => {
    const { supabase, userId } = context;
    const [{ data: isDoc }, { data: isAdmin }] = await Promise.all([
      supabase.rpc("has_role", { _user_id: userId, _role: "medico" }),
      supabase.rpc("has_role", { _user_id: userId, _role: "admin" }),
    ]);
    if (!isDoc && !isAdmin) throw new Error("Somente o médico pode aprovar.");
    const { data: prof } = await supabase.from("profiles").select("full_name").eq("id", userId).maybeSingle();
    const { error } = await supabase
      .from("sleep_reports" as never)
      .update({
        edited_md: data.text,
        status: "aprovado",
        approved_by: userId,
        approved_label: prof?.full_name ?? null,
        approved_at: new Date().toISOString(),
      } as never)
      .eq("id", data.id);
    if (error) throw new Error(error.message);
    return { ok: true };
  });
