import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { Activity, ClipboardList, GitBranch, Timer, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "AVANTE Dashboard — Jornada completa do paciente" },
      {
        name: "description",
        content:
          "Do primeiro contato do lead ao tratamento concluído: captação, agendamento, consulta, exames, propostas, pagamentos e acompanhamento em um só lugar.",
      },
      { property: "og:title", content: "AVANTE Dashboard" },
      {
        property: "og:description",
        content:
          "CRM de captação, gestão de consultas, ações da equipe, propostas e indicadores para clínicas de tratamento da dor.",
      },
    ],
  }),
  component: Landing,
});

const PILLARS = [
  { icon: ClipboardList, title: "Decisões viram tarefas", text: "Cada definição do médico gera uma ação com responsável, prazo e próximo passo." },
  { icon: GitBranch, title: "Distribuição para a equipe", text: "Recepção, enfermagem e comercial enxergam exatamente o que precisam executar." },
  { icon: Users, title: "CRM de acompanhamento", text: "Histórico de contatos, etapa do tratamento e apoio ao fechamento da proposta." },
  { icon: Timer, title: "Controle por prazo", text: "Verde no prazo, amarelo vencendo, vermelho vencido e cinza aguardando terceiros." },
];

function Landing() {
  const navigate = useNavigate();
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/crm", replace: true });
    });
  }, [navigate]);

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-6xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-4 sm:flex sm:justify-between">
          <div className="flex min-w-0 items-center gap-2">
            <Activity className="size-5 shrink-0" />
            <span className="truncate font-display font-bold">AVANTE Dashboard</span>
          </div>
          <Button asChild variant="secondary" size="sm" className="shrink-0">
            <Link to="/auth">Entrar</Link>
          </Button>
        </div>
        <div className="mx-auto max-w-6xl px-4 pb-16 pt-10">
          <p className="text-sm font-semibold uppercase tracking-widest text-primary-foreground/70">
            Clínica de tratamento da dor
          </p>
          <h1 className="mt-3 max-w-3xl font-display text-3xl font-extrabold leading-tight sm:text-5xl">
            Toda a jornada do paciente, do primeiro contato ao tratamento concluído.
          </h1>
          <p className="mt-4 max-w-2xl text-primary-foreground/80">
            Não é prontuário. É a central que organiza captação de leads, agendamentos, ações da
            consulta, exames, propostas, pagamentos e acompanhamento — com responsável e prazo.
          </p>
          <Button asChild size="lg" variant="secondary" className="mt-8">
            <Link to="/auth">Acessar a central</Link>
          </Button>
        </div>
      </header>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {PILLARS.map((p) => (
            <div key={p.title} className="rounded-xl border border-border bg-card p-5">
              <p.icon className="size-5 text-primary" />
              <h2 className="mt-3 font-display text-base font-bold text-primary">{p.title}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{p.text}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
