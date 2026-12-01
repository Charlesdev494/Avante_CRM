import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { useAiThreads, useCreateAiThread } from "@/lib/ai-consultant";

export const Route = createFileRoute("/_authenticated/consultor/")({
  head: () => ({
    meta: [
      { title: "Consultor sênior (IA) — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Abra uma conversa com a consultora de IA da clínica para orientação comercial e de jornada do paciente.",
      },
      { property: "og:title", content: "Consultor sênior (IA)" },
      { property: "og:description", content: "Consultoria de IA para toda a equipe da clínica." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConsultorIndex,
});

function ConsultorIndex() {
  const navigate = useNavigate();
  const { data: threads, isLoading } = useAiThreads();
  const createThread = useCreateAiThread();

  useEffect(() => {
    if (isLoading || !threads) return;
    const first = threads[0];
    if (first) {
      void navigate({ to: "/consultor/$threadId", params: { threadId: first.id }, replace: true });
      return;
    }
    if (createThread.isPending || createThread.isSuccess) return;
    void createThread.mutateAsync(undefined).then((id) => {
      void navigate({ to: "/consultor/$threadId", params: { threadId: id }, replace: true });
    });
  }, [isLoading, threads, createThread, navigate]);

  return (
    <AppShell>
      <p className="text-sm text-muted-foreground">Abrindo o Consultor sênior (IA)...</p>
    </AppShell>
  );
}
