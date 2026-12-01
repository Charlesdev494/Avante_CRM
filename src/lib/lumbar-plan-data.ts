import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function useLumbarPlan(patientId: string) {
  return useQuery({
    queryKey: ["lumbar_plan", patientId],
    queryFn: async () => {
      const { data: plans, error } = await supabase
        .from("lumbar_plans")
        .select("*")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      const { data: allSteps } = await supabase
        .from("lumbar_plan_steps")
        .select("plan_id, due_date, done_at")
        .eq("patient_id", patientId)
        .eq("kind", "sessao")
        .eq("status", "feito");
      const codeOf = new Map((plans ?? []).map((p) => [p.id, p.package_code]));
      /** Sessões feitas de todos os degraus, para marcar a escada nos gráficos. */
      const ladder = (allSteps ?? []).map((s) => ({ date: s.due_date, code: codeOf.get(s.plan_id) ?? "" }));
      const plan = (plans ?? []).find((p) => p.status === "ativo") ?? null;
      const history = (plans ?? []).filter((p) => p.status !== "ativo");
      if (!plan) return { plan: null, steps: [], opme: [], blocks: [], therapies: [], ladder, history };
      const [steps, opme, blocks, therapies] = await Promise.all([
        supabase.from("lumbar_plan_steps").select("*").eq("plan_id", plan.id).order("due_date").order("sort"),
        supabase.from("opme_requests").select("*").eq("plan_id", plan.id).order("created_at"),
        supabase.from("block_results").select("*").eq("plan_id", plan.id).order("created_at", { ascending: false }),
        supabase.from("therapy_sessions").select("*").eq("plan_id", plan.id).order("session_date"),
      ]);
      return {
        plan,
        steps: steps.data ?? [],
        opme: opme.data ?? [],
        blocks: blocks.data ?? [],
        therapies: therapies.data ?? [],
        ladder,
        history,
      };
    },
  });
}

export function useRefreshLumbar(patientId: string) {
  const qc = useQueryClient();
  return () => qc.invalidateQueries({ queryKey: ["lumbar_plan", patientId] });
}

export const OPME_STATUS: Record<string, string> = {
  a_solicitar: "A solicitar",
  solicitado: "Solicitado",
  autorizado: "Autorizado",
  negado: "Negado",
  entregue: "Entregue",
  utilizado: "Utilizado",
  cancelado: "Cancelado",
};

/** Alerta de terapias: 2 faltas seguidas ou > 10 dias sem sessão realizada. Remarcadas não contam. */
export function therapyAlert(
  sessions: { session_date: string; status: string }[],
  today = new Date().toISOString().slice(0, 10),
): string | null {
  const past = sessions
    .filter((s) => s.status === "presente" || s.status === "faltou")
    .sort((a, b) => a.session_date.localeCompare(b.session_date));
  const last2 = past.slice(-2);
  if (last2.length === 2 && last2.every((s) => s.status === "faltou")) return "Faltou 2 sessões seguidas.";
  const done = past.filter((s) => s.status === "presente");
  const ref = done.length ? done[done.length - 1]!.session_date : null;
  if (ref) {
    const dias = Math.floor((Date.parse(today) - Date.parse(ref)) / 86_400_000);
    if (dias > 10) return `${dias} dias sem sessão de terapia.`;
  }
  return null;
}

export const THERAPY_STATUS: Record<string, string> = {
  agendada: "A confirmar",
  presente: "Presente",
  faltou: "Faltou",
  remarcado: "Remarcado",
};
