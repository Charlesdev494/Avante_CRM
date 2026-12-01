import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import { ConsultantChat } from "@/components/ConsultantChat";

export const Route = createFileRoute("/_authenticated/consultor/$threadId")({
  head: () => ({
    meta: [
      { title: "Consultor sênior (IA) — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Consultora de inteligência artificial que orienta a equipe da clínica, quebra objeções e escreve a fala pronta para o paciente.",
      },
      { property: "og:title", content: "Consultor sênior (IA)" },
      {
        property: "og:description",
        content: "Orientação empática e prática para médico, enfermeira e secretária.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ConsultorThread,
});

function ConsultorThread() {
  const { threadId } = Route.useParams();
  return (
    <AppShell>
      <h1 className="font-display text-2xl font-extrabold text-primary">Consultor sênior (IA)</h1>
      <p className="mb-4 text-sm text-muted-foreground">
        Sua consultora de plantão: empática, proativa e pronta para ajudar a equipe a conduzir
        conversas difíceis e fechar o próximo passo.
      </p>
      <ConsultantChat key={threadId} threadId={threadId} />
    </AppShell>
  );
}
