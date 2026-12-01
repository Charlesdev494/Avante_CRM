import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { JOURNEY_ANSWER_DAYS, JOURNEY_CYCLE_DAYS, journeyQuestions } from "@/lib/journey";

function newToken() {
  const bytes = new Uint8Array(18);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 28);
}

function plusDays(days: number) {
  return new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 10);
}

const PatientInput = z.object({ patientId: z.string().uuid() });

/**
 * Inicia a jornada do paciente: gera o link pessoal (se ainda não existir),
 * marca a data de início e cria o primeiro check-in já disponível.
 */
export const startJourney = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PatientInput.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    const { data: patient, error } = await supabase
      .from("patients")
      .select("id, full_name, unit_id, journey_token, journey_started_at")
      .eq("id", data.patientId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!patient) throw new Error("Paciente não encontrado.");

    const token = patient.journey_token ?? newToken();
    const { error: uErr } = await supabase
      .from("patients")
      .update({
        journey_token: token,
        journey_started_at: patient.journey_started_at ?? new Date().toISOString(),
        journey_paused: false,
      })
      .eq("id", patient.id);
    if (uErr) throw new Error(uErr.message);

    const { data: ultimo } = await supabase
      .from("journey_checkins")
      .select("id, cycle_no, status, created_at, answered_at")
      .eq("patient_id", patient.id)
      .order("cycle_no", { ascending: false })
      .limit(1)
      .maybeSingle();

    // Quem decide a hora do próximo pulso é o sistema: 14 dias depois do anterior.
    const venceu =
      !ultimo ||
      Date.now() - new Date(ultimo.answered_at ?? ultimo.created_at).getTime() >=
        JOURNEY_CYCLE_DAYS * 86_400_000;

    if (venceu && (!ultimo || ultimo.status !== "pendente")) {
      const { error: cErr } = await supabase.from("journey_checkins").insert({
        patient_id: patient.id,
        unit_id: patient.unit_id,
        cycle_no: (ultimo?.cycle_no ?? 0) + 1,
        due_on: plusDays(JOURNEY_ANSWER_DAYS),
      });
      if (cErr) throw new Error(cErr.message);
    }

    return { token, patientName: patient.full_name };
  });

/** Pausa ou retoma os check-ins automáticos do paciente. */
export const setJourneyPaused = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PatientInput.extend({ paused: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("patients")
      .update({ journey_paused: data.paused })
      .eq("id", data.patientId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

/** Marca o paciente como hipervigilante (check-in sem perguntas de intensidade da dor). */
export const setHipervigilante = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => PatientInput.extend({ value: z.boolean() }).parse(input))
  .handler(async ({ data, context }) => {
    const { error } = await context.supabase
      .from("patients")
      .update({ hipervigilante: data.value })
      .eq("id", data.patientId);
    if (error) throw new Error(error.message);
    return { ok: true };
  });

const TokenInput = z.object({ token: z.string().min(6).max(64) });

/** Leitura pública do check-in da jornada (tela sem login). */
export const loadJourney = createServerFn({ method: "GET" })
  .inputValidator((input: unknown) => TokenInput.parse(input))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: patient } = await supabaseAdmin
      .from("patients")
      .select("id, full_name, hipervigilante, journey_paused")
      .eq("journey_token", data.token)
      .maybeSingle();

    if (!patient) return { state: "invalido" as const };
    if (patient.journey_paused) {
      return { state: "pausado" as const, patientName: patient.full_name };
    }

    const { data: checkin } = await supabaseAdmin
      .from("journey_checkins")
      .select("id, cycle_no, status, due_on")
      .eq("patient_id", patient.id)
      .eq("status", "pendente")
      .order("cycle_no", { ascending: true })
      .limit(1)
      .maybeSingle();

    if (!checkin) return { state: "em_dia" as const, patientName: patient.full_name };

    const { psfsBaseline } = await import("@/lib/journey.server");
    const activities = await psfsBaseline(supabaseAdmin, patient.id);

    return {
      state: "aberto" as const,
      patientName: patient.full_name,
      cycle: checkin.cycle_no,
      questions: journeyQuestions(activities, checkin.cycle_no),
    };
  });
