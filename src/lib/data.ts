import { useEffect, useState } from "react";
import { useQuery, useQueryClient, useMutation } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type {
  PatientSource,
  PatientStage,
  PaymentType,
  TaskPriority,
  TaskStatus,
  TaskType,
} from "./domain";
import { QUESTIONNAIRE_BUCKET, type QuestionnaireStatus } from "./questionnaires";
import type { SleepDiaryEntry } from "./sleep";
import type { PsfsActivity } from "./function-panel";
import type { DiagnosisMap } from "./diagnosis";
import type { WearableConnection, WearableNight } from "./wearables";
import { FUNCTIONAL_TEST_BUCKET, type FunctionalTestStatus } from "./functional-tests";
import type { PackageSaleStatus } from "./packages";
import type { FollowupSettings } from "./followup-rules";
import { useMyRoles } from "./auth";
import { CLINICAL_ROLES } from "./roles";


export interface Patient {
  id: string;
  full_name: string;
  phone: string | null;
  email: string | null;
  consult_date: string;
  doctor_name: string | null;
  main_condition: string | null;
  consult_transcript?: string | null;
  consult_reasoning?: string | null;
  stage: PatientStage;
  notes: string | null;
  whatsapp: string | null;
  alt_phone: string | null;
  birth_date: string | null;
  city: string | null;
  source: PatientSource | null;
  payment_type: PaymentType | null;
  external_record_id: string | null;
  main_goal: string | null;
  operational_summary: string | null;
  owner_id: string | null;
  next_step: string | null;
  next_step_due: string | null;
  procedure_suggested: boolean | null;
  unit_id: string | null;
  occupation: string | null;
  financial_capacity: string | null;
  close_propensity: boolean | null;
  pain_urgent: boolean | null;
  care_preference: string | null;
  decision_notes: string | null;
  decisions_at: string | null;
  /** Liberação manual do plano premium (dispositivo vestível). */
  premium_wearable?: boolean | null;
  created_at: string;
}

export interface ContactCheckin {
  id: string;
  patient_id: string;
  day_offset: number;
  done_at: string;
  outcome: string | null;
  notes: string | null;
  created_at: string;
}

export interface Task {
  id: string;
  patient_id: string;
  title: string;
  details: string | null;
  type: TaskType;
  priority: TaskPriority;
  status: TaskStatus;
  assignee_id: string | null;
  assignee_label: string | null;
  due_date: string | null;
  waiting_on: string | null;
  next_step: string | null;
  expected_result: string | null;
  depends_on_task_id: string | null;
  observation: string | null;
  needs_doctor_review: boolean;
  created_by: string | null;
  created_at: string;
}

/** Autor de uma interação: escrita pela equipe ou gerada por um agente de IA. */
export type InteractionAuthor = "humano" | "ia";

export interface FollowUp {
  id: string;
  patient_id: string | null;
  lead_id: string | null;
  channel: string;
  summary: string;
  author: InteractionAuthor;
  kind: string;
  sale_id: string | null;
  step_day: number | null;
  outcome: string | null;
  outcome_at: string | null;
  outcome_notes: string | null;
  created_at: string;
}

const table = (name: string) => supabase.from(name as never);

export function usePatients() {
  return useQuery({
    queryKey: ["patients"],
    queryFn: async (): Promise<Patient[]> => {
      const { data, error } = await table("patients")
        .select("*")
        .order("consult_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Patient[];
    },
  });
}

export function usePatient(id: string) {
  return useQuery({
    queryKey: ["patients", id],
    queryFn: async (): Promise<Patient | null> => {
      const { data, error } = await table("patients").select("*").eq("id", id).maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as Patient | null;
    },
  });
}

export function useTasks(patientId?: string) {
  return useQuery({
    queryKey: ["tasks", patientId ?? "all"],
    queryFn: async (): Promise<Task[]> => {
      let q = table("tasks").select("*").order("due_date", { ascending: true, nullsFirst: false });
      if (patientId) q = q.eq("patient_id", patientId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as Task[];
    },
  });
}

export function useFollowUps(patientId: string) {
  return useQuery({
    queryKey: ["follow_ups", patientId],
    queryFn: async (): Promise<FollowUp[]> => {
      const { data, error } = await table("follow_ups")
        .select("*")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as FollowUp[];
    },
  });
}

/** Histórico de interações de um lead do CRM (equipe e agentes de IA). */
export function useLeadFollowUps(leadId?: string) {
  return useQuery({
    enabled: !!leadId,
    queryKey: ["follow_ups", "lead", leadId ?? ""],
    queryFn: async (): Promise<FollowUp[]> => {
      const { data, error } = await table("follow_ups")
        .select("*")
        .eq("lead_id", leadId as string)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as FollowUp[];
    },
  });
}

/** Assinatura em tempo real das tabelas da central. */
export function useRealtimeSync() {
  const queryClient = useQueryClient();
  useEffect(() => {
    const channel = supabase
      .channel("central-comando")
      .on("postgres_changes", { event: "*", schema: "public", table: "tasks" }, () => {
        queryClient.invalidateQueries({ queryKey: ["tasks"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "patients" }, () => {
        queryClient.invalidateQueries({ queryKey: ["patients"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "follow_ups" }, () => {
        queryClient.invalidateQueries({ queryKey: ["follow_ups"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "questionnaires" }, () => {
        queryClient.invalidateQueries({ queryKey: ["questionnaires"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "functional_tests" }, () => {
        queryClient.invalidateQueries({ queryKey: ["functional_tests"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "package_sales" }, () => {
        queryClient.invalidateQueries({ queryKey: ["package_sales"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "payments" }, () => {
        queryClient.invalidateQueries({ queryKey: ["payments"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "contact_checkins" }, () => {
        queryClient.invalidateQueries({ queryKey: ["contact_checkins"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "funnel_entries" }, () => {
        queryClient.invalidateQueries({ queryKey: ["funnel_entries"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "cost_items" }, () => {
        queryClient.invalidateQueries({ queryKey: ["cost_items"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "stock_items" }, () => {
        queryClient.invalidateQueries({ queryKey: ["stock_items"] });
      })

      .on("postgres_changes", { event: "*", schema: "public", table: "financial_settings" }, () => {
        queryClient.invalidateQueries({ queryKey: ["financial_settings"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "crm_leads" }, () => {
        queryClient.invalidateQueries({ queryKey: ["crm_leads"] });
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "agent_runs" }, () => {
        queryClient.invalidateQueries({ queryKey: ["agent_runs"] });
      })
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [queryClient]);
}

export function useSaveTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Task> & { patient_id: string }) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("tasks").update(rest as never).eq("id", id);
        if (error) throw error;
      } else {
        const { data: userData } = await supabase.auth.getUser();
        const { error } = await table("tasks").insert({
          ...rest,
          created_by: userData.user?.id ?? null,
        } as never);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });
}

export interface PlanTaskInput {
  title: string;
  type: TaskType;
  priority: TaskPriority;
  assignee_id: string | null;
  assignee_label: string | null;
  due_date: string | null;
  details: string | null;
  expected_result: string | null;
  observation: string | null;
  needs_doctor_review: boolean;
  depends_on_key: string | null;
  key: string;
}

/** Cria em lote o plano de ações gerado na tela de comando pós-consulta. */
export function useCreateActionPlan() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { patientId: string; items: PlanTaskInput[] }) => {
      const { data: userData } = await supabase.auth.getUser();
      const createdBy = userData.user?.id ?? null;
      const idByKey = new Map<string, string>();

      // Cria primeiro as ações sem dependência para poder vincular as demais.
      const ordered = [
        ...payload.items.filter((i) => !i.depends_on_key),
        ...payload.items.filter((i) => i.depends_on_key),
      ];

      for (const item of ordered) {
        const { key, depends_on_key, ...rest } = item;
        const { data, error } = await table("tasks")
          .insert({
            ...rest,
            patient_id: payload.patientId,
            status: "pendente",
            created_by: createdBy,
            depends_on_task_id: depends_on_key ? (idByKey.get(depends_on_key) ?? null) : null,
          } as never)
          .select("id")
          .single();
        if (error) throw error;
        idByKey.set(key, (data as unknown as { id: string }).id);
      }

      const { error: fErr } = await table("follow_ups").insert({
        patient_id: payload.patientId,
        channel: "sistema",
        summary: `Plano de ações gerado pelo comando pós-consulta: ${payload.items
          .map((i) => i.title)
          .join(", ")}.`,
        created_by: createdBy,
      } as never);
      if (fErr) throw fErr;

      return idByKey.size;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["follow_ups"] });
    },
  });
}

export function useDeleteTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("tasks").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["tasks"] }),
  });
}

export function useSavePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Patient>) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("patients").update(rest as never).eq("id", id);
        if (error) throw error;
        return id;
      }
      const { data: userData } = await supabase.auth.getUser();
      const { data, error } = await table("patients")
        .insert({ ...rest, created_by: userData.user?.id ?? null } as never)
        .select("id")
        .single();
      if (error) throw error;
      return (data as unknown as { id: string }).id;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["patients"] }),
  });
}

export function useDeletePatient() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("patients").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["patients"] });
      queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

/**
 * Registra uma interação no histórico.
 * Por padrão o autor é "humano"; os agentes gravam com autor "ia".
 */
export function useAddFollowUp() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      patient_id?: string | null;
      lead_id?: string | null;
      channel: string;
      summary: string;
      author?: InteractionAuthor;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await table("follow_ups").insert({
        patient_id: payload.patient_id ?? null,
        lead_id: payload.lead_id ?? null,
        channel: payload.channel,
        summary: payload.summary,
        author: payload.author ?? "humano",
        created_by: userData.user?.id ?? null,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["follow_ups"] }),
  });
}

/* ---------- Questionários ---------- */

export interface Questionnaire {
  id: string;
  patient_id: string;
  name: string;
  panel: string;
  is_custom: boolean;
  assignee_id: string | null;
  assignee_label: string | null;
  due_date: string | null;
  external_system: string | null;
  guidance: string | null;
  expected_result: string | null;
  result_link: string | null;
  result_file_path: string | null;
  status: QuestionnaireStatus;
  needs_doctor_review: boolean;
  review_task_id: string | null;
  created_at: string;
  /** Frequência de reaplicação no painel de função (baseline, 4 semanas, etc.). */
  frequency?: string | null;
  /** Nota do PGIC (1 a 7), usada apenas nas reavaliações. */
  pgic_score?: number | null;
}

export function useQuestionnaires(patientId?: string) {
  return useQuery({
    queryKey: ["questionnaires", patientId ?? "all"],
    queryFn: async (): Promise<Questionnaire[]> => {
      let query = table("questionnaires").select("*").order("created_at", { ascending: false });
      if (patientId) query = query.eq("patient_id", patientId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as Questionnaire[];
    },
  });
}

export type QuestionnaireInput = Omit<
  Questionnaire,
  "id" | "created_at" | "review_task_id" | "patient_id"
>;

/** Cria em lote os questionários selecionados na tela de comando pós-consulta. */
export function useCreateQuestionnaires() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { patientId: string; items: QuestionnaireInput[] }) => {
      if (payload.items.length === 0) return 0;
      const { data: userData } = await supabase.auth.getUser();
      const createdBy = userData.user?.id ?? null;
      const { error } = await table("questionnaires").insert(
        payload.items.map((i) => ({
          ...i,
          patient_id: payload.patientId,
          created_by: createdBy,
        })) as never,
      );
      if (error) throw error;

      const { error: fErr } = await table("follow_ups").insert({
        patient_id: payload.patientId,
        channel: "sistema",
        summary: `Questionários solicitados: ${payload.items.map((i) => i.name).join(", ")}.`,
        created_by: createdBy,
      } as never);
      if (fErr) throw fErr;
      return payload.items.length;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["questionnaires"] });
      void queryClient.invalidateQueries({ queryKey: ["follow_ups"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useSaveQuestionnaire() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Questionnaire> & { id: string }) => {
      const { id, ...rest } = payload;
      const { error } = await table("questionnaires").update(rest as never).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["questionnaires"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["follow_ups"] });
    },
  });
}

/** Envia o arquivo de resultado e devolve o caminho salvo no armazenamento. */
export async function uploadQuestionnaireResult(questionnaireId: string, file: File) {
  const path = `${questionnaireId}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, "_")}`;
  const { error } = await supabase.storage.from(QUESTIONNAIRE_BUCKET).upload(path, file, {
    upsert: true,
  });
  if (error) throw error;
  return path;
}

/** Gera um link temporário para abrir o resultado anexado. */
export async function getQuestionnaireResultUrl(path: string) {
  const { data, error } = await supabase.storage
    .from(QUESTIONNAIRE_BUCKET)
    .createSignedUrl(path, 60 * 10);
  if (error) throw error;
  return data.signedUrl;
}

/* ---------- Testes funcionais e avaliação muscular ---------- */

export interface FunctionalTest {
  id: string;
  patient_id: string;
  name: string;
  is_custom: boolean;
  assignee_id: string | null;
  assignee_label: string | null;
  location: string | null;
  due_date: string | null;
  guidance: string | null;
  result_text: string | null;
  result_file_path: string | null;
  status: FunctionalTestStatus;
  needs_doctor_review: boolean;
  review_task_id: string | null;
  created_at: string;
  /** Tempo cronometrado da execução do teste, em segundos. */
  elapsed_seconds?: number | null;
  /** Relatório gerado por IA sobre o teste de força muscular. */
  ai_report?: string | null;
  ai_report_at?: string | null;
}

export function useFunctionalTests(patientId?: string) {
  return useQuery({
    queryKey: ["functional_tests", patientId ?? "all"],
    queryFn: async (): Promise<FunctionalTest[]> => {
      let query = table("functional_tests").select("*").order("created_at", { ascending: false });
      if (patientId) query = query.eq("patient_id", patientId);
      const { data, error } = await query;
      if (error) throw error;
      return (data ?? []) as unknown as FunctionalTest[];
    },
  });
}

export type FunctionalTestInput = Omit<
  FunctionalTest,
  "id" | "created_at" | "review_task_id" | "patient_id"
>;

/** Cria em lote os testes funcionais selecionados na tela de comando pós-consulta. */
export function useCreateFunctionalTests() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { patientId: string; items: FunctionalTestInput[] }) => {
      if (payload.items.length === 0) return 0;
      const { data: userData } = await supabase.auth.getUser();
      const createdBy = userData.user?.id ?? null;
      const { error } = await table("functional_tests").insert(
        payload.items.map((i) => ({
          ...i,
          patient_id: payload.patientId,
          created_by: createdBy,
        })) as never,
      );
      if (error) throw error;

      const { error: fErr } = await table("follow_ups").insert({
        patient_id: payload.patientId,
        channel: "sistema",
        summary: `Testes funcionais solicitados: ${payload.items.map((i) => i.name).join(", ")}.`,
        created_by: createdBy,
      } as never);
      if (fErr) throw fErr;
      return payload.items.length;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["functional_tests"] });
      void queryClient.invalidateQueries({ queryKey: ["follow_ups"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    },
  });
}

export function useSaveFunctionalTest() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<FunctionalTest> & { id: string }) => {
      const { id, ...rest } = payload;
      const { error } = await table("functional_tests").update(rest as never).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["functional_tests"] });
      void queryClient.invalidateQueries({ queryKey: ["tasks"] });
      void queryClient.invalidateQueries({ queryKey: ["follow_ups"] });
    },
  });
}

/** Envia o documento do teste funcional e devolve o caminho salvo no armazenamento. */
export async function uploadFunctionalTestFile(testId: string, file: File) {
  const path = `${testId}/${Date.now()}-${file.name.replace(/[^\w.\-]/g, "_")}`;
  const { error } = await supabase.storage.from(FUNCTIONAL_TEST_BUCKET).upload(path, file, {
    upsert: true,
  });
  if (error) throw error;
  return path;
}

/** Gera um link temporário para abrir o documento anexado ao teste. */
export async function getFunctionalTestFileUrl(path: string) {
  const { data, error } = await supabase.storage
    .from(FUNCTIONAL_TEST_BUCKET)
    .createSignedUrl(path, 60 * 10);
  if (error) throw error;
  return data.signedUrl;
}



/* ---------- Equipe, permissões, auditoria e configurações ---------- */



export interface TeamMember {
  id: string;
  full_name: string;
  job_title: string;
  phone: string | null;
  roles: string[];
}

export interface AuditLog {
  id: string;
  user_id: string | null;
  user_label: string | null;
  action: string;
  entity: string;
  entity_id: string | null;
  patient_id: string | null;
  old_data: Record<string, unknown> | null;
  new_data: Record<string, unknown> | null;
  created_at: string;
}

export interface TaskTypeConfig {
  id: string;
  type: TaskType;
  label: string;
  default_days: number;
  active: boolean;
}

export interface MessageTemplate {
  id: string;
  title: string;
  channel: string;
  body: string;
  unit_id?: string | null;
}

/** Perfil da clínica por unidade: base das respostas da IARA de cada médico. */
export interface ClinicProfile {
  id: string;
  unit_id: string | null;
  doctor_name: string;
  doctor_bio: string;
  clinic_values: string;
  address: string | null;
  phone: string | null;
  hours_note: string | null;
  payer_note: string | null;
  price_note: string | null;
}

export function useClinicProfiles() {
  return useQuery({
    queryKey: ["clinic_profiles"],
    queryFn: async (): Promise<ClinicProfile[]> => {
      const { data, error } = await table("clinic_profiles").select("*");
      if (error) throw error;
      return (data ?? []) as unknown as ClinicProfile[];
    },
  });
}

export function useSaveClinicProfile() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<ClinicProfile>) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("clinic_profiles").update(rest as never).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await table("clinic_profiles").insert(rest as never);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["clinic_profiles"] }),
  });
}

export function useTeam() {
  return useQuery({
    queryKey: ["team"],
    queryFn: async (): Promise<TeamMember[]> => {
      const [{ data: profiles, error: pErr }, { data: roles, error: rErr }] = await Promise.all([
        table("profiles").select("*").order("full_name"),
        table("user_roles").select("user_id, role"),
      ]);
      if (pErr) throw pErr;
      if (rErr) throw rErr;
      const byUser = new Map<string, string[]>();
      for (const r of (roles ?? []) as unknown as { user_id: string; role: string }[]) {
        byUser.set(r.user_id, [...(byUser.get(r.user_id) ?? []), r.role]);
      }
      return ((profiles ?? []) as unknown as Omit<TeamMember, "roles">[]).map((p) => ({
        ...p,
        roles: byUser.get(p.id) ?? [],
      }));
    },
  });
}

export function useToggleRole() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      role,
      enabled,
    }: {
      userId: string;
      role: string;
      enabled: boolean;
    }) => {
      if (enabled) {
        const { error } = await table("user_roles").insert({ user_id: userId, role } as never);
        if (error) throw error;
      } else {
        const { error } = await table("user_roles")
          .delete()
          .eq("user_id", userId)
          .eq("role", role as never);
        if (error) throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["team"] });
      queryClient.invalidateQueries({ queryKey: ["my-roles"] });
    },
  });
}

export function useAuditLogs(limit = 200) {
  return useQuery({
    queryKey: ["audit_logs", limit],
    queryFn: async (): Promise<AuditLog[]> => {
      const { data, error } = await table("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as unknown as AuditLog[];
    },
  });
}

export function useTaskTypeConfigs() {
  return useQuery({
    queryKey: ["task_type_configs"],
    queryFn: async (): Promise<TaskTypeConfig[]> => {
      const { data, error } = await table("task_type_configs").select("*").order("label");
      if (error) throw error;
      return (data ?? []) as unknown as TaskTypeConfig[];
    },
  });
}

export function useSaveTaskTypeConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<TaskTypeConfig> & { id: string }) => {
      const { id, ...rest } = payload;
      const { error } = await table("task_type_configs").update(rest as never).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["task_type_configs"] }),
  });
}

export function useMessageTemplates() {
  return useQuery({
    queryKey: ["message_templates"],
    queryFn: async (): Promise<MessageTemplate[]> => {
      const { data, error } = await table("message_templates").select("*").order("title");
      if (error) throw error;
      return (data ?? []) as unknown as MessageTemplate[];
    },
  });
}

export function useSaveMessageTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<MessageTemplate>) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("message_templates").update(rest as never).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await table("message_templates").insert(rest as never);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["message_templates"] }),
  });
}

export function useDeleteMessageTemplate() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("message_templates").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["message_templates"] }),
  });
}

// ---------------------------------------------------------------- Comercial

export interface TreatmentPackage {
  id: string;
  family: string;
  category: string;
  name: string;
  summary: string | null;
  blocks_description: string | null;
  blocks_count: number;
  therapy_sessions: number;
  price_cents: number | null;
  notes: string | null;
  sort_order: number;
  active: boolean;
  duration_weeks: number | null;
  credits: number;
  credit_cost_cents: number;
  components: { label: string; qty: number; unit_cost_cents: number }[];
  extra_cost_cents: number;
  target_margin: number;
  commission_rate: number;
  card_share: number;
  installments: number;
  includes: string | null;
  sales_note: string | null;
  revisions: number;
  revision_cost_cents?: number;
  doctor_commission_rate?: number;
  therapy_commission_rate?: number;
  unit_id?: string | null;
  operational_hours?: number;
  /** Pacote premium: libera o dispositivo vestível ao ser fechado. */
  is_premium?: boolean | null;
}


export interface PackageSale {
  id: string;
  patient_id: string;
  package_id: string | null;
  package_name: string;
  seller_id: string | null;
  seller_label: string | null;
  status: PackageSaleStatus;
  price_cents: number | null;
  objection: string | null;
  notes: string | null;
  follow_up_date: string | null;
  closed_at: string | null;
  created_at: string;
  /** Conferência automática da IA: pendente | conforme | atencao | incompleta */
  ai_review_status: string;
  ai_review_notes: string | null;
  ai_reviewed_at: string | null;
  sent_to_commercial_at: string | null;
  /** Rascunho de proposta gerado pela IA (nunca aprova sozinho). */
  patient_guide?: string | null;
  patient_guide_at?: string | null;
  ai_draft?: string | null;
  doctor_approved?: boolean | null;
  sent_to_patient_at?: string | null;
  payment_terms?: string | null;
  closed_value_cents?: number | null;
  loss_reason?: string | null;
  loss_notes?: string | null;
}

export function useTreatmentPackages() {
  return useQuery({
    queryKey: ["treatment_packages"],
    queryFn: async (): Promise<TreatmentPackage[]> => {
      const { data, error } = await table("treatment_packages")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as TreatmentPackage[];
    },
  });
}

export function useSaveTreatmentPackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<TreatmentPackage>) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("treatment_packages").update(rest as never).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await table("treatment_packages").insert(rest as never);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["treatment_packages"] }),
  });
}

export function useDeleteTreatmentPackage() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("treatment_packages").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["treatment_packages"] }),
  });
}




export function usePackageSales(patientId?: string) {
  const { roles, isLoading } = useMyRoles();
  const clinical = roles.some((r) => CLINICAL_ROLES.includes(r));

  return useQuery({
    queryKey: ["package_sales", patientId ?? "all", clinical ? "full" : "comercial"],
    enabled: !isLoading,
    queryFn: async (): Promise<PackageSale[]> => {
      if (!clinical) {
        // Perfil comercial: só propostas já aprovadas pelo médico, sem parecer clínico.
        const { data, error } = await supabase.rpc("commercial_package_sales" as never);
        if (error) throw error;
        const rows = (data ?? []) as unknown as PackageSale[];
        return patientId ? rows.filter((r) => r.patient_id === patientId) : rows;
      }
      let q = table("package_sales").select("*").order("created_at", { ascending: false });
      if (patientId) q = q.eq("patient_id", patientId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as PackageSale[];
    },
  });
}

/** Histórico de mudanças de etapa dos leads (alimenta o painel executivo). */
export interface CrmLeadStageEvent {
  id: string;
  lead_id: string;
  unit_id: string | null;
  from_status: CrmLeadStatus | null;
  to_status: CrmLeadStatus;
  created_at: string;
}

export function useCrmLeadStageEvents() {
  return useQuery({
    queryKey: ["crm_lead_stage_events"],
    queryFn: async (): Promise<CrmLeadStageEvent[]> => {
      const { data, error } = await table("crm_lead_stage_events")
        .select("*")
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as CrmLeadStageEvent[];
    },
  });
}

export function useSavePackageSale() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (
      payload: Partial<PackageSale> & { patient_id: string; package_name: string },
    ): Promise<string | null> => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("package_sales").update(rest as never).eq("id", id);
        if (error) throw error;
        return id;
      }
      const { data: userData } = await supabase.auth.getUser();
      const { data: inserted, error } = await table("package_sales")
        .insert({
          ...rest,
          created_by: userData.user?.id ?? null,
          seller_id: rest.seller_id ?? userData.user?.id ?? null,
        } as never)
        .select("id")
        .single();
      if (error) throw error;
      return (inserted as { id: string } | null)?.id ?? null;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["package_sales"] }),
  });
}


// ---------------------------------------------------------------- Pagamentos

export type PaymentStatus = "pendente" | "pago" | "cancelado";

export interface Payment {
  id: string;
  patient_id: string;
  sale_id: string | null;
  description: string;
  amount_cents: number;
  installment_no: number;
  installments_total: number;
  due_date: string | null;
  method: string | null;
  status: PaymentStatus;
  paid_at: string | null;
  receipt: string | null;
  notes: string | null;
  created_at: string;
}

export function usePayments(patientId?: string) {
  return useQuery({
    queryKey: ["payments", patientId ?? "all"],
    queryFn: async (): Promise<Payment[]> => {
      let q = table("payments")
        .select("*")
        .order("due_date", { ascending: true, nullsFirst: false });
      if (patientId) q = q.eq("patient_id", patientId);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as Payment[];
    },
  });
}

export function useSavePayment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<Payment> & { patient_id: string }) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("payments").update(rest as never).eq("id", id);
        if (error) throw error;
        return;
      }
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await table("payments").insert({
        ...rest,
        created_by: userData.user?.id ?? null,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["payments"] }),
  });
}

/** Cria o carnê de parcelas de uma proposta fechada. */
export function useCreateInstallments() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: {
      patient_id: string;
      sale_id?: string | null;
      description: string;
      total_cents: number;
      installments: number;
      first_due: string;
      method?: string | null;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const base = Math.floor(input.total_cents / input.installments);
      const rest = input.total_cents - base * input.installments;
      const first = new Date(`${input.first_due}T12:00:00`);
      const rows = Array.from({ length: input.installments }, (_, i) => {
        const due = new Date(first);
        due.setMonth(due.getMonth() + i);
        return {
          patient_id: input.patient_id,
          sale_id: input.sale_id ?? null,
          description: input.description,
          amount_cents: base + (i === 0 ? rest : 0),
          installment_no: i + 1,
          installments_total: input.installments,
          due_date: due.toISOString().slice(0, 10),
          method: input.method ?? null,
          status: "pendente" as PaymentStatus,
          created_by: userData.user?.id ?? null,
        };
      });
      const { error } = await table("payments").insert(rows as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["payments"] }),
  });
}

export function useContactCheckins() {
  return useQuery({
    queryKey: ["contact_checkins"],
    queryFn: async (): Promise<ContactCheckin[]> => {
      const { data, error } = await table("contact_checkins")
        .select("*")
        .order("done_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as ContactCheckin[];
    },
  });
}

export function useRegisterContact() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      patient_id: string;
      day_offset: number;
      outcome: string;
      notes?: string | null;
      summary: string;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const uid = userData.user?.id ?? null;
      const { error } = await table("contact_checkins").upsert(
        {
          patient_id: payload.patient_id,
          day_offset: payload.day_offset,
          outcome: payload.outcome,
          notes: payload.notes ?? null,
          done_at: new Date().toISOString(),
          created_by: uid,
        } as never,
        { onConflict: "patient_id,day_offset" } as never,
      );
      if (error) throw error;
      const { error: fError } = await table("follow_ups").insert({
        patient_id: payload.patient_id,
        channel: "whatsapp",
        summary: payload.summary,
        created_by: uid,
      } as never);
      if (fError) throw fError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contact_checkins"] });
      queryClient.invalidateQueries({ queryKey: ["follow_ups"] });
    },
  });
}

/* ---------- Custos, funil e metas ---------- */

export interface BusinessUnit {
  id: string;
  name: string;
  city: string | null;
  sort_order: number;
  active: boolean;
  ops_fixed_cost_cents?: number | null;
  nurse_hours?: number | null;
  doctor_hours?: number | null;
  rooms_count?: number | null;
  room_hours?: number | null;
}

export interface ConsultationPrice {
  id: string;
  unit_id: string;
  payer: "particular" | "unimed";
  price_cents: number;
}

export interface CostItem {
  id: string;
  name: string;
  kind: "marketing" | "fixo" | "equipamento";
  amount_cents: number;
  depreciation_rate: number;
  unit_id: string | null;
  source: string | null;
  campaign: string | null;
  notes: string | null;
  active: boolean;
}

export interface FunnelEntry {
  id: string;
  entry_date: string;
  unit_id: string;
  source: string;
  campaign: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  leads: number;
  consultations_particular: number;
  consultations_unimed: number;
  indications: number;
  procedures_closed: number;
  procedure_revenue_cents: number;
  credit_revenue_cents: number;
  notes: string | null;
  created_at: string;
}


export interface FinancialSettings {
  id: string;
  monthly_goal_cents: number;
  tax_rate: number;
  card_fee_rate: number;
  conversion_goal: number;
  depreciation_rate: number;
  ops_fixed_cost_cents?: number;
  nurse_hours?: number;
  doctor_hours?: number;
}

export function useBusinessUnits() {
  return useQuery({
    queryKey: ["business_units"],
    queryFn: async (): Promise<BusinessUnit[]> => {
      const { data, error } = await table("business_units")
        .select("*")
        .order("sort_order", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as BusinessUnit[];
    },
  });
}

export function useConsultationPrices() {
  return useQuery({
    queryKey: ["consultation_prices"],
    queryFn: async (): Promise<ConsultationPrice[]> => {
      const { data, error } = await table("consultation_prices").select("*");
      if (error) throw error;
      return (data ?? []) as unknown as ConsultationPrice[];
    },
  });
}

export function useSaveUnitOpsCost() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (p: {
      id: string;
      ops_fixed_cost_cents: number;
      nurse_hours?: number;
      doctor_hours?: number;
      rooms_count?: number;
      room_hours?: number;
    }) => {
      const { id, ...rest } = p;
      void id;
      const { error } = await table("business_units")
        .update(rest as never)
        .eq("id", p.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["business_units"] }),
  });
}

export function useSaveBusinessUnit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<BusinessUnit> & { name: string }) => {
      if (payload.id) {
        const { error } = await table("business_units")
          .update({
            name: payload.name,
            city: payload.city ?? null,
            active: payload.active ?? true,
          } as never)
          .eq("id", payload.id);
        if (error) throw error;
        return payload.id;
      }
      const { data, error } = await table("business_units")
        .insert({
          name: payload.name,
          city: payload.city ?? null,
          active: payload.active ?? true,
          sort_order: payload.sort_order ?? 99,
        } as never)
        .select("id")
        .single();
      if (error) throw error;
      const unitId = (data as unknown as { id: string }).id;
      const { error: priceError } = await table("consultation_prices").insert([
        { unit_id: unitId, payer: "particular", price_cents: 0 },
        { unit_id: unitId, payer: "unimed", price_cents: 0 },
      ] as never);
      if (priceError) throw priceError;
      return unitId;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["business_units"] });
      queryClient.invalidateQueries({ queryKey: ["consultation_prices"] });
    },
  });
}


export function useSaveConsultationPrice() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id: string; price_cents: number }) => {
      const { error } = await table("consultation_prices")
        .update({ price_cents: payload.price_cents } as never)
        .eq("id", payload.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["consultation_prices"] }),
  });
}

export function useCostItems() {
  return useQuery({
    queryKey: ["cost_items"],
    queryFn: async (): Promise<CostItem[]> => {
      const { data, error } = await table("cost_items")
        .select("*")
        .order("kind", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as CostItem[];
    },
  });
}

export function useSaveCostItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<CostItem>) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("cost_items").update(rest as never).eq("id", id);
        if (error) throw error;
        return;
      }
      const { error } = await table("cost_items").insert(rest as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cost_items"] }),
  });
}

export function useDeleteCostItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("cost_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["cost_items"] }),
  });
}

export function useFunnelEntries() {
  return useQuery({
    queryKey: ["funnel_entries"],
    queryFn: async (): Promise<FunnelEntry[]> => {
      const { data, error } = await table("funnel_entries")
        .select("*")
        .order("entry_date", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as FunnelEntry[];
    },
  });
}

export function useSaveFunnelEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<FunnelEntry> & { unit_id: string }) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("funnel_entries").update(rest as never).eq("id", id);
        if (error) throw error;
        return;
      }
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await table("funnel_entries").insert({
        ...rest,
        created_by: userData.user?.id ?? null,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["funnel_entries"] }),
  });
}

/** Importa vários lançamentos do funil de uma vez (CSV de leads). */
export function useImportFunnelEntries() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (rows: (Partial<FunnelEntry> & { unit_id: string })[]) => {
      if (rows.length === 0) return 0;
      const { data: userData } = await supabase.auth.getUser();
      const payload = rows.map((r) => ({ ...r, created_by: userData.user?.id ?? null }));
      const { error } = await table("funnel_entries").insert(payload as never);
      if (error) throw error;
      return rows.length;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["funnel_entries"] }),
  });
}


export function useDeleteFunnelEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("funnel_entries").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["funnel_entries"] }),
  });
}

export function useFinancialSettings() {
  return useQuery({
    queryKey: ["financial_settings"],
    queryFn: async (): Promise<FinancialSettings | null> => {
      const { data, error } = await table("financial_settings").select("*").limit(1).maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as FinancialSettings | null;
    },
  });
}

export function useSaveFinancialSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<FinancialSettings> & { id: string }) => {
      const { id, ...rest } = payload;
      const { error } = await table("financial_settings").update(rest as never).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["financial_settings"] }),
  });
}

/* ============================ CRM de leads ============================ */

export type CrmLeadStatus =
  | "novo"
  | "em_contato"
  | "agendado"
  | "triagem_em_andamento"
  | "compareceu"
  | "faltou"
  | "procedimento_indicado"
  | "procedimento_fechado"
  | "procedimento_realizado"
  | "em_acompanhamento"
  | "sem_resposta"
  | "perdido";


/** Etapas que já contam como consulta agendada, atendida, indicada ou fechada. */
export const CRM_ATTENDED_STATUSES: CrmLeadStatus[] = [
  "compareceu",
  "procedimento_indicado",
  "procedimento_fechado",
  "procedimento_realizado",
  "em_acompanhamento",
];

export const CRM_SCHEDULED_STATUSES: CrmLeadStatus[] = [
  "agendado",
  "faltou",
  ...CRM_ATTENDED_STATUSES,
];

export const CRM_INDICATED_STATUSES: CrmLeadStatus[] = [
  "procedimento_indicado",
  "procedimento_fechado",
  "procedimento_realizado",
  "em_acompanhamento",
];

export const CRM_CLOSED_STATUSES: CrmLeadStatus[] = [
  "procedimento_fechado",
  "procedimento_realizado",
  "em_acompanhamento",
];


export interface CrmLead {
  id: string;
  full_name: string;
  phone: string | null;
  whatsapp: string | null;
  unit_id: string | null;
  payer: "particular" | "unimed";
  source: "google" | "instagram" | "indicacao" | "outros";
  campaign: string | null;
  utm_source: string | null;
  utm_medium: string | null;
  utm_campaign: string | null;
  utm_content: string | null;
  attendant_label: string;
  owner_label: string | null;
  owner_id: string | null;
  status: CrmLeadStatus;
  first_contact_at: string;
  scheduled_date: string | null;
  unimed_slot_date: string | null;
  transferred_from_unit_id: string | null;
  transferred_at: string | null;
  attended: boolean;
  procedure_indicated: boolean;
  procedure_closed: boolean;
  procedure_revenue_cents: number;
  patient_id: string | null;
  notes: string | null;
  objection: string | null;
  objection_notes: string | null;

  owner_role: CrmOwnerRole | null;
  handoff_at: string | null;
  handoff_note: string | null;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
}

export type CrmOwnerRole = "atendimento" | "secretaria" | "enfermagem" | "medico";

export const CRM_OWNER_ROLES: { value: CrmOwnerRole; label: string }[] = [
  { value: "atendimento", label: "Centro de atendimento" },
  { value: "secretaria", label: "Secretaria" },
  { value: "enfermagem", label: "Enfermagem" },
  { value: "medico", label: "Médico" },
];

export interface CrmLeadHandoff {
  id: string;
  lead_id: string;
  from_label: string | null;
  to_label: string;
  to_role: CrmOwnerRole;
  from_unit_id: string | null;
  to_unit_id: string | null;
  note: string | null;
  created_at: string;
}

export function useCrmHandoffs() {
  return useQuery({
    queryKey: ["crm_lead_handoffs"],
    queryFn: async (): Promise<CrmLeadHandoff[]> => {
      const { data, error } = await table("crm_lead_handoffs")
        .select("*")
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as CrmLeadHandoff[];
    },
  });
}


export function useCrmLeads() {
  return useQuery({
    queryKey: ["crm_leads"],
    queryFn: async (): Promise<CrmLead[]> => {
      const { data, error } = await table("crm_leads")
        .select("*")
        .order("first_contact_at", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as CrmLead[];
    },
  });
}

export function useSaveCrmLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<CrmLead> & { full_name: string }) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("crm_leads").update(rest as never).eq("id", id);
        if (error) throw error;
        return;
      }
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await table("crm_leads").insert({
        ...rest,
        created_by: userData.user?.id ?? null,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["crm_leads"] }),
  });
}

export function useDeleteCrmLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("crm_leads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["crm_leads"] }),
  });
}

/** Encaminha o lead para outra unidade/pessoa e guarda o histórico da passagem. */
export function useHandoffCrmLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      lead: CrmLead;
      to_unit_id: string | null;
      to_label: string;
      to_role: CrmOwnerRole;
      payer?: "particular" | "unimed";
      scheduled_date?: string | null;
      unimed_slot_date?: string | null;
      note?: string | null;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const now = new Date().toISOString();
      const changedUnit = payload.to_unit_id !== payload.lead.unit_id;

      const { error } = await table("crm_leads")
        .update({
          unit_id: payload.to_unit_id,
          owner_label: payload.to_label,
          owner_role: payload.to_role,
          handoff_at: now,
          handoff_note: payload.note ?? null,
          ...(changedUnit
            ? { transferred_from_unit_id: payload.lead.unit_id, transferred_at: now }
            : {}),
          ...(payload.payer ? { payer: payload.payer } : {}),
          ...(payload.scheduled_date !== undefined
            ? { scheduled_date: payload.scheduled_date }
            : {}),
          ...(payload.unimed_slot_date !== undefined
            ? { unimed_slot_date: payload.unimed_slot_date }
            : {}),
        } as never)
        .eq("id", payload.lead.id);
      if (error) throw error;

      const { error: hErr } = await table("crm_lead_handoffs").insert({
        lead_id: payload.lead.id,
        from_label: payload.lead.owner_label ?? payload.lead.attendant_label,
        to_label: payload.to_label,
        to_role: payload.to_role,
        from_unit_id: payload.lead.unit_id,
        to_unit_id: payload.to_unit_id,
        note: payload.note ?? null,
        created_by: userData.user?.id ?? null,
      } as never);
      if (hErr) throw hErr;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["crm_leads"] });
      void queryClient.invalidateQueries({ queryKey: ["crm_lead_handoffs"] });
    },
  });
}

const DEMO_NAMES = [
  "Ana Paula Ribeiro",
  "Carlos Menezes",
  "Fernanda Lopes",
  "João Batista Souza",
  "Marta Andrade",
  "Rogério Pinto",
  "Sandra Vasconcelos",
  "Tiago Moreira",
];

/** Cria (ou apaga) leads fictícios para simular o fluxo de atendimento. */
export function useDemoCrmLeads() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["crm_leads"] });
    void queryClient.invalidateQueries({ queryKey: ["crm_lead_handoffs"] });
  };

  const seed = useMutation({
    mutationFn: async (units: { campinas: string | null; divinopolis: string | null }) => {
      const { data: userData } = await supabase.auth.getUser();
      const sources = ["google", "instagram", "indicacao"] as const;
      const statuses: CrmLeadStatus[] = [
        "novo",
        "em_contato",
        "agendado",
        "compareceu",
        "procedimento_indicado",
        "procedimento_fechado",
      ];
      const today = new Date();
      const rows = DEMO_NAMES.map((name, i) => {
        const toDivinopolis = i % 2 === 1;
        const unitId = toDivinopolis ? units.divinopolis : units.campinas;
        const payer = toDivinopolis && i % 4 === 1 ? "unimed" : "particular";
        const status = statuses[i % statuses.length]!;
        const scheduled = ["agendado", "compareceu", "procedimento_indicado", "procedimento_fechado"].includes(
          status,
        );
        const d = new Date(today.getTime() - i * 86400000);
        const iso = d.toISOString().slice(0, 10);
        return {
          full_name: `[Exemplo] ${name}`,
          whatsapp: `3399${String(100000 + i)}`,
          phone: `3399${String(100000 + i)}`,
          unit_id: unitId,
          payer,
          source: sources[i % sources.length]!,
          campaign: i % 3 === 0 ? "Campanha dor no joelho" : null,
          attendant_label: "Aline",
          owner_label: toDivinopolis ? "Geisiele" : "Aline",
          owner_role: toDivinopolis ? "secretaria" : "atendimento",
          status,
          first_contact_at: iso,
          scheduled_date: scheduled ? iso : null,
          unimed_slot_date: payer === "unimed" && scheduled ? iso : null,
          attended: ["compareceu", "procedimento_indicado", "procedimento_fechado"].includes(status),
          procedure_indicated: ["procedimento_indicado", "procedimento_fechado"].includes(status),
          procedure_closed: status === "procedimento_fechado",
          procedure_revenue_cents: status === "procedimento_fechado" ? 480000 : 0,
          is_demo: true,
          created_by: userData.user?.id ?? null,
        };
      });
      const { error } = await table("crm_leads").insert(rows as never);
      if (error) throw error;
      return rows.length;
    },
    onSuccess: invalidate,
  });

  const clear = useMutation({
    mutationFn: async () => {
      const { error } = await table("crm_leads").delete().eq("is_demo", true);
      if (error) throw error;
    },
    onSuccess: invalidate,
  });

  return { seed, clear };
}


/* ==================== Unidades por usuário ==================== */

export interface UserUnit {
  id: string;
  user_id: string;
  unit_id: string;
}

export function useUserUnits() {
  return useQuery({
    queryKey: ["user_units"],
    queryFn: async (): Promise<UserUnit[]> => {
      const { data, error } = await table("user_units").select("id,user_id,unit_id");
      if (error) throw error;
      return (data ?? []) as unknown as UserUnit[];
    },
  });
}

export function useToggleUserUnit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({
      userId,
      unitId,
      enabled,
    }: {
      userId: string;
      unitId: string;
      enabled: boolean;
    }) => {
      if (enabled) {
        const { error } = await table("user_units").insert({
          user_id: userId,
          unit_id: unitId,
        } as never);
        if (error) throw error;
        return;
      }
      const { error } = await table("user_units")
        .delete()
        .eq("user_id", userId)
        .eq("unit_id", unitId);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["user_units"] }),
  });
}

export function useMyUnitScope() {
  const { data: links = [], isLoading } = useUserUnits();
  const { data: units = [] } = useBusinessUnits();
  const [userId, setUserId] = useState<string | null>(null);
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => setUserId(data.user?.id ?? null));
  }, []);
  const mine = links.filter((l) => l.user_id === userId).map((l) => l.unit_id);
  return {
    isLoading,
    restricted: mine.length > 0,
    unitIds: mine,
    units: mine.length > 0 ? units.filter((u) => mine.includes(u.id)) : units,
  };
}

// ------------------------------------------------- Treinamento da IARA

export interface IaraTraining {
  id: string;
  tema: string;
  pergunta: string;
  resposta: string;
  sort_order: number;
  created_at: string;
  unit_id?: string | null;
}

export function useIaraTraining() {
  return useQuery({
    queryKey: ["iara_training"],
    queryFn: async (): Promise<IaraTraining[]> => {
      const { data, error } = await table("iara_training")
        .select("*")
        .order("sort_order")
        .order("created_at");
      if (error) throw error;
      return (data ?? []) as unknown as IaraTraining[];
    },
  });
}

export function useSaveIaraTraining() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<IaraTraining>) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("iara_training").update(rest as never).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await table("iara_training").insert(rest as never);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["iara_training"] }),
  });
}

export function useDeleteIaraTraining() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("iara_training").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["iara_training"] }),
  });
}

// ---------- Metas mensais por unidade ----------

export interface MonthlyGoal {
  id: string;
  unit_id: string | null;
  month: string; // YYYY-MM-01
  consult_goal: number;
  indication_rate: number;
  min_conversion: number;
  ideal_conversion: number;
  revenue_goal_cents: number;
  notes: string | null;
}

export function useMonthlyGoals() {
  return useQuery({
    queryKey: ["monthly_goals"],
    queryFn: async (): Promise<MonthlyGoal[]> => {
      const { data, error } = await table("monthly_goals")
        .select("*")
        .order("month", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as MonthlyGoal[];
    },
  });
}

export function useSaveMonthlyGoal() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Omit<MonthlyGoal, "id"> & { id?: string }) => {
      const row = {
        unit_id: payload.unit_id,
        month: payload.month,
        consult_goal: payload.consult_goal,
        indication_rate: payload.indication_rate,
        min_conversion: payload.min_conversion,
        ideal_conversion: payload.ideal_conversion,
        revenue_goal_cents: payload.revenue_goal_cents,
        notes: payload.notes ?? null,
      };
      const { error } = await table("monthly_goals").upsert(row as never, {
        onConflict: "unit_id,month",
      });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["monthly_goals"] }),
  });
}

// ---------- Memória compartilhada dos agentes de IA ----------

export type AgentId = "vendas" | "followup" | "clinico" | "gestao";

export interface AgentRun {
  id: string;
  agent: AgentId;
  subject_kind: string;
  subject_id: string | null;
  unit_id: string | null;
  title: string;
  input: Record<string, unknown>;
  output: string;
  created_at: string;
}

export function useAgentRuns(agent?: AgentId) {
  return useQuery({
    queryKey: ["agent_runs", agent ?? "all"],
    queryFn: async (): Promise<AgentRun[]> => {
      let q = table("agent_runs").select("*").order("created_at", { ascending: false }).limit(40);
      if (agent) q = q.eq("agent", agent);
      const { data, error } = await q;
      if (error) throw error;
      return (data ?? []) as unknown as AgentRun[];
    },
  });
}

export function useSaveAgentRun() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      agent: AgentId;
      subject_kind?: string;
      subject_id?: string | null;
      unit_id?: string | null;
      title: string;
      input?: Record<string, unknown>;
      output: string;
    }) => {
      const { data: auth } = await supabase.auth.getUser();
      const kind = payload.subject_kind ?? "geral";
      const { error } = await table("agent_runs").insert({
        agent: payload.agent,
        subject_kind: kind,
        subject_id: payload.subject_id ?? null,
        unit_id: payload.unit_id ?? null,
        title: payload.title,
        input: payload.input ?? {},
        output: payload.output,
        created_by: auth.user?.id ?? null,
      } as never);
      if (error) throw error;

      // Toda saída de agente ligada a um paciente ou lead vira interação com autor "ia".
      if (payload.subject_id && (kind === "paciente" || kind === "lead")) {
        await table("follow_ups").insert({
          patient_id: kind === "paciente" ? payload.subject_id : null,
          lead_id: kind === "lead" ? payload.subject_id : null,
          unit_id: payload.unit_id ?? null,
          channel: `agente:${payload.agent}`,
          summary: `${payload.title}\n\n${payload.output}`.slice(0, 8000),
          author: "ia",
          created_by: auth.user?.id ?? null,
        } as never);
      }
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["agent_runs"] });
      void queryClient.invalidateQueries({ queryKey: ["follow_ups"] });
    },
  });
}


// ---------------------------------------------------------------------------
// Cultura da clínica: respostas que definem o tom de voz dos agentes de IA.
// ---------------------------------------------------------------------------
export interface AgentCultureRow {
  id: string;
  question_key: string;
  question: string;
  answer: string;
  unit_id: string | null;
}

/** Todas as respostas de cultura: as gerais e as de cada unidade. */
export function useAgentCulture() {
  return useQuery({
    queryKey: ["agent_culture"],
    queryFn: async () => {
      const { data, error } = await table("agent_culture").select("*");
      if (error) throw error;
      return (data ?? []) as unknown as AgentCultureRow[];
    },
  });
}

export function useSaveAgentCulture() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      question_key: string;
      question: string;
      answer: string;
      unit_id: string | null;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const base = table("agent_culture").select("id").eq("question_key", payload.question_key);
      const { data: existing, error: findError } = payload.unit_id
        ? await base.eq("unit_id", payload.unit_id).maybeSingle()
        : await base.is("unit_id", null).maybeSingle();
      if (findError) throw findError;

      const row = { ...payload, updated_by: userData.user?.id ?? null };
      const { error } = existing
        ? await table("agent_culture")
            .update(row as never)
            .eq("id", (existing as { id: string }).id)
        : await table("agent_culture").insert(row as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agent_culture"] }),
  });
}

/** Remove a resposta própria da unidade para voltar a valer a resposta geral. */
export function useClearAgentCulture() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { question_key: string; unit_id: string }) => {
      const { error } = await table("agent_culture")
        .delete()
        .eq("question_key", payload.question_key)
        .eq("unit_id", payload.unit_id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["agent_culture"] }),
  });
}


export interface StockItem {
  id: string;
  unit_id: string | null;
  name: string;
  category: string;
  measure: string;
  quantity: number;
  min_quantity: number;
  expires_on: string | null;
  notes: string | null;
  active: boolean;
  created_at: string;
}

export interface StockMovement {
  id: string;
  item_id: string;
  kind: string;
  quantity: number;
  reason: string | null;
  patient_id: string | null;
  created_by: string | null;
  created_at: string;
}

export function useStockItems() {
  return useQuery({
    queryKey: ["stock_items"],
    queryFn: async (): Promise<StockItem[]> => {
      const { data, error } = await table("stock_items")
        .select("*")
        .order("category", { ascending: true })
        .order("name", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as StockItem[];
    },
  });
}

export function useStockMovements() {
  return useQuery({
    queryKey: ["stock_movements"],
    queryFn: async (): Promise<StockMovement[]> => {
      const { data, error } = await table("stock_movements")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(120);
      if (error) throw error;
      return (data ?? []) as unknown as StockMovement[];
    },
  });
}

export function useSaveStockItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<StockItem>) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("stock_items").update(rest as never).eq("id", id);
        if (error) throw error;
        return;
      }
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await table("stock_items").insert({
        ...rest,
        created_by: userData.user?.id ?? null,
      } as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["stock_items"] }),
  });
}

export function useDeleteStockItem() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("stock_items").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["stock_items"] }),
  });
}

/** Registra entrada ou saída e atualiza a quantidade atual do insumo. */
export function useRegisterStockMovement() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      item: StockItem;
      kind: "entrada" | "saida" | "ajuste";
      quantity: number;
      reason?: string | null;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const next =
        payload.kind === "entrada"
          ? payload.item.quantity + payload.quantity
          : payload.kind === "saida"
            ? payload.item.quantity - payload.quantity
            : payload.quantity;
      const { error } = await table("stock_movements").insert({
        item_id: payload.item.id,
        kind: payload.kind,
        quantity: payload.quantity,
        reason: payload.reason ?? null,
        created_by: userData.user?.id ?? null,
      } as never);
      if (error) throw error;
      const { error: upError } = await table("stock_items")
        .update({ quantity: Math.max(0, next) } as never)
        .eq("id", payload.item.id);
      if (upError) throw upError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["stock_items"] });
      queryClient.invalidateQueries({ queryKey: ["stock_movements"] });
    },
  });
}

// --------------------------------------------- Cadência automática de follow-up

export function useFollowupSettings() {
  return useQuery({
    queryKey: ["followup_settings"],
    queryFn: async (): Promise<FollowupSettings | null> => {
      const { data, error } = await table("followup_settings")
        .select("*")
        .order("created_at", { ascending: true })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return (data ?? null) as unknown as FollowupSettings | null;
    },
  });
}

export function useSaveFollowupSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      id?: string;
      reengage_days: number[];
      nps_days: number;
      enabled: boolean;
      notes?: string | null;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const row = { ...payload, updated_by: userData.user?.id ?? null };
      if (payload.id) {
        const { id: _id, ...rest } = row;
        const { error } = await table("followup_settings")
          .update(rest as never)
          .eq("id", payload.id);
        if (error) throw error;
        return;
      }
      const { error } = await table("followup_settings").insert(row as never);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["followup_settings"] }),
  });
}

/** Ações automáticas já disparadas pela secretária IA (reengajamento e pesquisa). */
export function useAutoFollowUps() {
  return useQuery({
    queryKey: ["follow_ups", "auto"],
    queryFn: async (): Promise<FollowUp[]> => {
      const { data, error } = await table("follow_ups")
        .select("*")
        .in("kind", ["reengajamento", "nps"])
        .order("created_at", { ascending: false })
        .limit(200);
      if (error) throw error;
      return (data ?? []) as unknown as FollowUp[];
    },
  });
}

/** Registra o resultado de uma ação: respondeu, não respondeu ou remarcou. */
export function useSetFollowUpOutcome() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: { id: string; outcome: string; notes?: string }) => {
      const { error } = await table("follow_ups")
        .update({
          outcome: payload.outcome,
          outcome_at: new Date().toISOString(),
          outcome_notes: payload.notes ?? null,
        } as never)
        .eq("id", payload.id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["follow_ups"] }),
  });
}

/* ---------- Diário de sono ---------- */

export function useSleepDiary(questionnaireId?: string) {
  return useQuery({
    enabled: !!questionnaireId,
    queryKey: ["sleep_diary", questionnaireId ?? "none"],
    queryFn: async (): Promise<SleepDiaryEntry[]> => {
      const { data, error } = await table("sleep_diary_entries")
        .select("*")
        .eq("questionnaire_id", questionnaireId as string)
        .order("entry_date", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as SleepDiaryEntry[];
    },
  });
}

/** Grava (ou atualiza) o registro de uma noite do diário de sono. */
export function useSaveSleepDiaryEntry() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      questionnaire_id: string;
      patient_id: string;
      entry_date: string;
      bed_time?: string | null;
      sleep_time?: string | null;
      wake_time?: string | null;
      awakenings?: number | null;
      quality?: number | null;
      notes?: string | null;
      latency_min?: number | null;
      waso_min?: number | null;
      out_of_bed_time?: string | null;
      naps_min?: number | null;
      pain_bed?: number | null;
      pain_wake?: number | null;
      used_sleep_med?: boolean | null;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await table("sleep_diary_entries").upsert(
        { ...payload, created_by: userData.user?.id ?? null } as never,
        { onConflict: "questionnaire_id,entry_date" } as never,
      );
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["sleep_diary"] });
    },
  });
}

/* ---------- PSFS (atividades do paciente) ---------- */

export function usePsfsActivities(questionnaireId?: string) {
  return useQuery({
    enabled: !!questionnaireId,
    queryKey: ["psfs_activities", questionnaireId ?? "none"],
    queryFn: async (): Promise<PsfsActivity[]> => {
      const { data, error } = await table("psfs_activities")
        .select("*")
        .eq("questionnaire_id", questionnaireId as string)
        .order("position", { ascending: true });
      if (error) throw error;
      return (data ?? []) as unknown as PsfsActivity[];
    },
  });
}

/** Grava (ou atualiza) uma atividade do PSFS na posição escolhida. */
export function useSavePsfsActivity() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      questionnaire_id: string;
      patient_id: string;
      position: number;
      activity: string;
      score?: number | null;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await table("psfs_activities").upsert(
        { ...payload, created_by: userData.user?.id ?? null } as never,
        { onConflict: "questionnaire_id,position" } as never,
      );
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["psfs_activities"] });
    },
  });
}

/* ---------- Dispositivo vestível (premium) ---------- */

export function useWearableConnections(patientId?: string) {
  return useQuery({
    enabled: !!patientId,
    queryKey: ["wearable_connections", patientId ?? "none"],
    queryFn: async (): Promise<WearableConnection[]> => {
      const { data, error } = await table("wearable_connections")
        .select("*")
        .eq("patient_id", patientId as string)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as WearableConnection[];
    },
  });
}

export function useSaveWearableConnection() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<WearableConnection> & { patient_id: string }) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("wearable_connections").update(rest as never).eq("id", id);
        if (error) throw error;
        return id;
      }
      const { data: userData } = await supabase.auth.getUser();
      const { data, error } = await table("wearable_connections")
        .insert({ ...rest, created_by: userData.user?.id ?? null } as never)
        .select("id")
        .single();
      if (error) throw error;
      return (data as unknown as { id: string }).id;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wearable_connections"] });
    },
  });
}

export function useWearableNights(patientId?: string, limit = 14) {
  return useQuery({
    enabled: !!patientId,
    queryKey: ["wearable_nights", patientId ?? "none", limit],
    queryFn: async (): Promise<WearableNight[]> => {
      const { data, error } = await table("wearable_sleep_nights")
        .select("*")
        .eq("patient_id", patientId as string)
        .order("night_date", { ascending: false })
        .limit(limit);
      if (error) throw error;
      return (data ?? []) as unknown as WearableNight[];
    },
  });
}

/** Registro manual de uma noite (marcas sem suporte no agregador). */
export function useSaveWearableNight() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: {
      patient_id: string;
      connection_id?: string | null;
      night_date: string;
      total_minutes?: number | null;
      deep_minutes?: number | null;
      rem_minutes?: number | null;
      latency_minutes?: number | null;
      awakenings?: number | null;
      avg_heart_rate?: number | null;
    }) => {
      const { data: userData } = await supabase.auth.getUser();
      const { error } = await table("wearable_sleep_nights").upsert(
        { ...payload, source: "manual", created_by: userData.user?.id ?? null } as never,
        { onConflict: "patient_id,night_date,source" } as never,
      );
      if (error) throw error;
    },
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["wearable_nights"] });
    },
  });
}

/**
 * O paciente tem direito ao dispositivo: liberação manual na ficha ou pacote
 * premium já fechado/aceito.
 */
export function useWearableEligibility(patientId: string) {
  const { data: patient } = usePatient(patientId);
  const { data: sales = [] } = usePackageSales(patientId);
  const { data: packages = [] } = useTreatmentPackages();

  const premiumIds = new Set(packages.filter((p) => p.is_premium).map((p) => p.id));
  const byPackage = sales.some(
    (s) =>
      (s.status === "fechada" || s.status === "aceito") &&
      s.package_id != null &&
      premiumIds.has(s.package_id),
  );

  return {
    eligible: !!patient?.premium_wearable || byPackage,
    manual: !!patient?.premium_wearable,
    byPackage,
  };
}

/* ---------------- Mapeamento diagnóstico → instrumentos ---------------- */

export function useDiagnosisMaps() {
  return useQuery({
    queryKey: ["diagnosis_maps"],
    queryFn: async (): Promise<DiagnosisMap[]> => {
      const { data, error } = await table("diagnosis_maps").select("*").order("name");
      if (error) throw error;
      return (data ?? []) as unknown as DiagnosisMap[];
    },
  });
}

export function useSaveDiagnosisMap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (payload: Partial<DiagnosisMap>) => {
      const { id, ...rest } = payload;
      if (id) {
        const { error } = await table("diagnosis_maps").update(rest as never).eq("id", id);
        if (error) throw error;
      } else {
        const { error } = await table("diagnosis_maps").insert(rest as never);
        if (error) throw error;
      }
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["diagnosis_maps"] }),
  });
}

export function useDeleteDiagnosisMap() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await table("diagnosis_maps").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["diagnosis_maps"] }),
  });
}
