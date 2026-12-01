import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/auth";

const table = (name: string) => supabase.from(name as never);

/* ---------------- Registro de acesso a dados clínicos ---------------- */

export interface ClinicalAccessEntry {
  id: string;
  user_id: string | null;
  user_label: string | null;
  patient_id: string | null;
  patient_label: string | null;
  resource: string;
  context: string | null;
  created_at: string;
}

/**
 * Registra uma vez, por montagem de tela, que alguém abriu dados clínicos
 * de um paciente (perfil clínico consolidado ou ficha do paciente).
 */
export function useLogClinicalAccess(args: {
  patientId?: string | undefined;
  patientLabel?: string | null | undefined;
  resource: string;
  context?: string | undefined;
  enabled?: boolean | undefined;
}) {
  const { userId } = useSessionUser();
  const registrado = useRef<string | null>(null);
  const { patientId, patientLabel, resource, context, enabled = true } = args;

  useEffect(() => {
    if (!enabled || !userId || !patientId) return;
    const chave = `${userId}:${patientId}:${resource}`;
    if (registrado.current === chave) return;
    registrado.current = chave;

    void (async () => {
      const { data: perfil } = await supabase
        .from("profiles")
        .select("full_name")
        .eq("id", userId)
        .maybeSingle();

      await table("clinical_access_log").insert({
        user_id: userId,
        user_label: perfil?.full_name ?? null,
        patient_id: patientId,
        patient_label: patientLabel ?? null,
        resource,
        context: context ?? null,
      } as never);
    })();
  }, [enabled, userId, patientId, patientLabel, resource, context]);
}

export function useClinicalAccessLog(limit = 200) {
  return useQuery({
    queryKey: ["clinical-access-log", limit],
    queryFn: async (): Promise<ClinicalAccessEntry[]> => {
      const { data, error } = await table("clinical_access_log")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as unknown as ClinicalAccessEntry[];
    },
  });
}

/* ---------------- Consentimento LGPD ---------------- */

export const CONSENT_METHODS = [
  { value: "aceite_digital", label: "Aceite digital" },
  { value: "verbal_registrado", label: "Verbal registrado" },
  { value: "assinatura_fisica", label: "Assinatura física" },
  { value: "whatsapp", label: "Confirmação por WhatsApp" },
] as const;

export const CONSENT_PURPOSES = [
  "Atendimento e cuidado clínico",
  "Contato por WhatsApp, telefone e e-mail",
  "Questionários e testes funcionais",
  "Envio de proposta e cobrança",
  "Uso interno de indicadores (dados agregados)",
] as const;

export function consentMethodLabel(value: string) {
  return CONSENT_METHODS.find((m) => m.value === value)?.label ?? value;
}

export interface PatientConsent {
  id: string;
  patient_id: string;
  granted_on: string;
  method: string;
  purposes: string[];
  notes: string | null;
  document_ref: string | null;
  revoked_on: string | null;
  revoke_reason: string | null;
  created_at: string;
  updated_at: string;
}

export function usePatientConsents(patientId?: string) {
  return useQuery({
    queryKey: ["patient-consents", patientId ?? "todos"],
    queryFn: async (): Promise<PatientConsent[]> => {
      let q = table("patient_consents").select("*").order("granted_on", { ascending: false });
      if (patientId) q = q.eq("patient_id", patientId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as PatientConsent[];
    },
  });
}

export function useSaveConsent() {
  const qc = useQueryClient();
  const { userId } = useSessionUser();
  return useMutation({
    mutationFn: async (input: Partial<PatientConsent> & { patient_id: string }) => {
      const payload = { ...input, created_by: input.id ? undefined : userId };
      if (input.id) {
        const { error } = await table("patient_consents")
          .update(payload as never)
          .eq("id", input.id);
        if (error) throw error;
        return;
      }
      const { error } = await table("patient_consents").insert(payload as never);
      if (error) throw error;
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["patient-consents"] });
    },
  });
}

/** Situação do consentimento de um paciente: ativo, revogado ou ausente. */
export function consentStatus(consents: PatientConsent[]) {
  const ativo = consents.find((c) => !c.revoked_on);
  if (ativo) return { kind: "ativo" as const, consent: ativo };
  const revogado = consents[0];
  if (revogado) return { kind: "revogado" as const, consent: revogado };
  return { kind: "ausente" as const, consent: null };
}
