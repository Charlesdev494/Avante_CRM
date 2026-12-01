import { Link, useRouterState } from "@tanstack/react-router";

export type SectionTab = { to: string; label: string };

/** Grupo de telas irmãs exibido como abas, para não ocupar espaço no menu. */
export const RESULT_TABS: SectionTab[] = [
  { to: "/indicadores", label: "Visão geral" },
  { to: "/custos", label: "Custos e CAC" },
  { to: "/cac", label: "CAC por origem" },
  { to: "/executivo", label: "Executivo" },
];

export const SECRETARY_TABS: SectionTab[] = [
  { to: "/pacientes", label: "Prioridades" },
  { to: "/secretaria", label: "Contatos do dia" },
];

export const IA_TABS: SectionTab[] = [
  { to: "/iara", label: "IARA (atendimento)" },
  { to: "/mensagens", label: "Mensagens e corretor" },
  { to: "/consultor", label: "Consultor" },
];

export function SectionTabs({ tabs }: { tabs: SectionTab[] }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  return (
    <nav className="mt-3 flex flex-wrap gap-1 rounded-full border border-border bg-secondary/40 p-1">
      {tabs.map((tab) => {
        const active = pathname === tab.to || pathname.startsWith(`${tab.to}/`);
        return (
          <Link
            key={tab.to}
            to={tab.to}
            className={
              active
                ? "rounded-full bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground"
                : "rounded-full px-3 py-1.5 text-xs font-medium text-muted-foreground hover:bg-background"
            }
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
