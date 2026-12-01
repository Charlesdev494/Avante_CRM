import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useSessionUser } from "@/lib/auth";

export interface ScreeningLink {
  id: string;
  token: string;
  patient_id: string | null;
  lead_id: string | null;
  questionnaire_id: string | null;
  questionnaire_name: string;
  patient_name: string;
  expires_at: string;
  answered_at: string | null;
  created_at: string;
}

export interface QuestionnaireResponse {
  id: string;
  questionnaire_id: string | null;
  patient_id: string;
  questionnaire_name: string;
  payload: Record<string, string | number>;
  score: number | null;
  source: string;
  submitted_at: string;
}

export interface DigestSettings {
  id?: string;
  user_id: string;
  email: string;
  enabled: boolean;
  scope: "meus_pacientes" | "geral" | "executivo";
}

export function useScreeningLinks(patientId?: string) {
  return useQuery({
    queryKey: ["screening_links", patientId ?? "all"],
    queryFn: async (): Promise<ScreeningLink[]> => {
      let q = supabase.from("screening_links").select("*").order("created_at", { ascending: false });
      if (patientId) q = q.eq("patient_id", patientId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as ScreeningLink[];
    },
  });
}

export function useQuestionnaireResponses(patientId?: string) {
  return useQuery({
    queryKey: ["questionnaire_responses", patientId ?? "all"],
    queryFn: async (): Promise<QuestionnaireResponse[]> => {
      let q = supabase
        .from("questionnaire_responses")
        .select("*")
        .order("submitted_at", { ascending: false });
      if (patientId) q = q.eq("patient_id", patientId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as QuestionnaireResponse[];
    },
  });
}

/** Preferência de resumo semanal por e-mail da pessoa conectada. */
export function useDigestSettings() {
  const { userId } = useSessionUser();
  return useQuery({
    queryKey: ["weekly_digest_settings", userId],
    enabled: !!userId,
    queryFn: async (): Promise<DigestSettings | null> => {
      const { data, error } = await supabase
        .from("weekly_digest_settings")
        .select("*")
        .eq("user_id", userId!)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as DigestSettings | null;
    },
  });
}

export function useSaveDigestSettings() {
  const queryClient = useQueryClient();
  const { userId } = useSessionUser();
  return useMutation({
    mutationFn: async (input: Omit<DigestSettings, "user_id" | "id">) => {
      if (!userId) throw new Error("Sessão expirada.");
      const { error } = await supabase
        .from("weekly_digest_settings")
        .upsert({ ...input, user_id: userId }, { onConflict: "user_id" });
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["weekly_digest_settings"] });
    },
  });
}
