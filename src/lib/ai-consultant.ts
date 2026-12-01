import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { UIMessage } from "ai";

export type AiThread = {
  id: string;
  title: string;
  updated_at: string;
};

/** Conversas do usuário logado com o Consultor sênior (IA). */
export function useAiThreads() {
  return useQuery({
    queryKey: ["ai-threads"],
    queryFn: async (): Promise<AiThread[]> => {
      const { data, error } = await supabase
        .from("ai_threads")
        .select("id, title, updated_at")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as AiThread[];
    },
  });
}

export function useCreateAiThread() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (title?: string): Promise<string> => {
      const { data: auth } = await supabase.auth.getUser();
      const userId = auth.user?.id;
      if (!userId) throw new Error("Sessão expirada.");
      const { data, error } = await supabase
        .from("ai_threads")
        .insert({ user_id: userId, title: title ?? "Nova conversa" })
        .select("id")
        .single();
      if (error) throw error;
      return data.id as string;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["ai-threads"] }),
  });
}

export function useDeleteAiThread() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("ai_threads").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["ai-threads"] }),
  });
}

/** Mensagens persistidas de uma conversa, no formato do AI SDK. */
export function useAiMessages(threadId: string) {
  return useQuery({
    queryKey: ["ai-messages", threadId],
    enabled: !!threadId,
    queryFn: async (): Promise<UIMessage[]> => {
      const { data, error } = await supabase
        .from("ai_messages")
        .select("id, role, parts")
        .eq("thread_id", threadId)
        .order("created_at", { ascending: true });
      if (error) throw error;
      return (data ?? []).map((row) => ({
        id: row.id as string,
        role: row.role as UIMessage["role"],
        parts: (row.parts ?? []) as UIMessage["parts"],
      }));
    },
  });
}

/** Grava uma mensagem da conversa; o id do AI SDK vai em coluna de texto. */
export async function saveAiMessage(threadId: string, message: UIMessage) {
  const { data: auth } = await supabase.auth.getUser();
  const userId = auth.user?.id;
  if (!userId) throw new Error("Sessão expirada.");

  const { error } = await supabase.from("ai_messages").insert({
    thread_id: threadId,
    user_id: userId,
    client_message_id: message.id,
    role: message.role,
    parts: message.parts as unknown as never,
  });
  if (error) throw error;

  await supabase.from("ai_threads").update({ updated_at: new Date().toISOString() }).eq("id", threadId);
}

/** Define o título da conversa a partir da primeira pergunta. */
export async function ensureThreadTitle(threadId: string, text: string) {
  const clean = text.trim().replace(/\s+/g, " ");
  if (!clean) return;
  const { data } = await supabase.from("ai_threads").select("title").eq("id", threadId).maybeSingle();
  if (data && data.title !== "Nova conversa") return;
  await supabase
    .from("ai_threads")
    .update({ title: clean.length > 60 ? `${clean.slice(0, 57)}...` : clean })
    .eq("id", threadId);
}

export function messageText(message: UIMessage) {
  return message.parts
    .map((part) => (part.type === "text" ? part.text : ""))
    .join("")
    .trim();
}
