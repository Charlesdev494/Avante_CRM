import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import {
  LayoutDashboard,
  Users,
  LogOut,
  Activity,
  ShieldCheck,
  ScrollText,
  Settings,
  Handshake,
  Wallet,
  Boxes,
  Stethoscope,
  CalendarClock,
  BarChart3,
  Layers,
  Headset,
  MessageCircleHeart,
  HeartPulse,
  ClipboardCheck,
  Bot,
  ListChecks,
  FileLock2,
  Route,

} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { useRealtimeSync } from "@/lib/data";
import { useMyRoles } from "@/lib/auth";
import { roleLabel, type AppRole, type Permission } from "@/lib/roles";
import { Button } from "@/components/ui/button";
import { useEffect, type ReactNode } from "react";

type NavItem = {
  to: string;
  label: string;
  icon: typeof Users;
  permission?: Permission;
  alsoActiveOn?: string[];
};

const NAV_GROUPS: { id: string; items: NavItem[] }[] = [
  {
    id: "captacao",
    items: [
      { to: "/crm", label: "CRM de leads", icon: Headset },
      { to: "/iara", label: "IARA e mensagens", icon: MessageCircleHeart },
      { to: "/lista-pacientes", label: "Pacientes", icon: Users },
    ],
  },
  {
    id: "atendimento",
    items: [
      {
        to: "/painel",
        label: "Painel",
        icon: LayoutDashboard,
        alsoActiveOn: ["/comando", "/paciente/"],
      },
      { to: "/enfermagem", label: "Enfermagem", icon: HeartPulse },
      { to: "/triagem", label: "Triagem", icon: ListChecks, alsoActiveOn: ["/perfil-clinico/"] },
      { to: "/jornada", label: "Jornada do paciente", icon: Route },
      { to: "/pacientes", label: "Área da secretaria", icon: ClipboardCheck },


      { to: "/comercial", label: "Comercial", icon: Handshake },
      {
        to: "/propostas",
        label: "Propostas aprovadas",
        icon: Handshake,
        permission: "proposals.manage",
      },
      { to: "/planos", label: "Planos e margens", icon: Layers, permission: "finance.manage" },
      {
        to: "/cadencia",
        label: "Cadência de follow-up",
        icon: CalendarClock,
        permission: "followups.create",
      },
      { to: "/pagamentos", label: "Pagamentos", icon: Wallet, permission: "payments.manage" },
      { to: "/diagnosticos", label: "Diagnósticos", icon: Stethoscope },
      { to: "/estoque", label: "Estoque", icon: Boxes },
    ],
  },
  {
    id: "resultado",
    items: [
      { to: "/indicadores", label: "Resultados", icon: BarChart3 },
      { to: "/agentes", label: "Agentes de IA", icon: Bot },
    ],
  },
  {
    id: "administracao",
    items: [
      { to: "/equipe", label: "Equipe", icon: ShieldCheck, permission: "admin.users" },
      { to: "/auditoria", label: "Auditoria", icon: ScrollText, permission: "audit.view" },
      { to: "/consentimento", label: "Consentimento LGPD", icon: FileLock2 },
      { to: "/instrumentos", label: "Instrumentos e licenças", icon: FileLock2, permission: "clinical.read" },
      { to: "/orientacoes", label: "Orientações ao paciente", icon: FileLock2, permission: "clinical.read" },
      { to: "/configuracoes", label: "Configurações", icon: Settings, permission: "admin.config" },
    ],
  },
];

export function AppShell({ children }: { children: ReactNode }) {
  useRealtimeSync();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { roles, can, isLoading: rolesLoading } = useMyRoles();

  // Sem papel na equipe = paciente: vai para a área do paciente.
  useEffect(() => {
    if (!rolesLoading && roles.length === 0) navigate({ to: "/portal", replace: true });
  }, [rolesLoading, roles.length, navigate]);

  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }

  const crmOnly = roles.length > 0 && roles.every((r) => r === "atendimento");
  const CRM_ONLY_PATHS = ["/crm", "/iara"];
  const groups = NAV_GROUPS.map((group) => ({
    ...group,
    items: group.items.filter((item) =>
      crmOnly
        ? CRM_ONLY_PATHS.includes(item.to)
        : !item.permission || can(item.permission),
    ),
  })).filter((group) => group.items.length > 0);

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-primary text-primary-foreground">
        <div className="mx-auto grid max-w-7xl grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-4 py-3 sm:flex sm:justify-between">
          <Link to="/crm" className="flex min-w-0 items-center gap-2">
            <Activity className="size-5 shrink-0" />
            <span className="truncate font-display text-base font-bold tracking-tight sm:text-lg">
              AVANTE Dashboard
            </span>
          </Link>
          <div className="flex shrink-0 items-center gap-2">
            <Button variant="ghost" size="sm" asChild className="hover:bg-white/10">
              <a
                href="https://avante.drcharlesoliveira.com.br"
                target="_blank"
                rel="noopener noreferrer"
                title="Abrir o Avante Questionários em outra aba"
              >
                <ClipboardCheck className="size-4" />
                <span className="hidden sm:inline">Avante Questionários</span>
              </a>
            </Button>
            <span className="hidden rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-semibold sm:inline">
              {roles.length > 0
                ? roles.map((r) => roleLabel(r as AppRole)).join(" · ")
                : "Sem perfil definido"}
            </span>
            <Button variant="ghost" size="sm" onClick={signOut} className="hover:bg-white/10">
              <LogOut className="size-4" />
              <span className="hidden sm:inline">Sair</span>
            </Button>
          </div>
        </div>
        <nav className="scrollbar-header mx-auto flex max-w-7xl items-center gap-1 overflow-x-auto px-2 pb-1">
          {groups.map((group, groupIndex) => (
            <div key={group.id} className="flex shrink-0 items-center gap-1">
              {groupIndex > 0 && (
                <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-white/25" />
              )}
              {group.items.map((item) => {
                const active =
                  pathname.startsWith(item.to) ||
                  (item.alsoActiveOn ?? []).some((p) => pathname.startsWith(p));
                return (
                  <Link
                    key={item.to}
                    to={item.to}
                    className={`flex shrink-0 items-center gap-2 rounded-t-md px-3 py-2 text-sm font-medium transition-colors ${
                      active
                        ? "bg-background text-primary"
                        : "text-primary-foreground/75 hover:bg-white/10"
                    }`}
                  >
                    <item.icon className="size-4" />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
