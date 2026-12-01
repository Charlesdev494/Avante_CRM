import { createFileRoute } from "@tanstack/react-router";
import { AppShell } from "@/components/AppShell";
import {
  useTeam,
  useToggleRole,
  useBusinessUnits,
  useUserUnits,
  useToggleUserUnit,
} from "@/lib/data";
import { useMyRoles } from "@/lib/auth";
import { ROLES, ASSIGNABLE_ROLES, ROLE_DUTIES, type AppRole } from "@/lib/roles";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/equipe")({
  head: () => ({
    meta: [
      { title: "Equipe e permissões — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Gerencie os perfis de médico, enfermeira, secretária e administrador. O consultor sênior é uma IA disponível para toda a equipe.",
      },
      { property: "og:title", content: "Equipe e permissões" },
      {
        property: "og:description",
        content: "Controle de acesso por perfil na AVANTE Dashboard.",
      },
    ],
  }),
  component: Equipe,
});

function Equipe() {
  const { can, isLoading: loadingRoles } = useMyRoles();
  const { data: team = [], isLoading } = useTeam();
  const toggleRole = useToggleRole();
  const { data: units = [] } = useBusinessUnits();
  const { data: userUnits = [] } = useUserUnits();
  const toggleUnit = useToggleUserUnit();

  if (loadingRoles) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </AppShell>
    );
  }

  if (!can("admin.users")) {
    return (
      <AppShell>
        <h1 className="font-display text-2xl font-extrabold text-primary">Equipe</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Apenas o administrador pode gerenciar usuários e permissões.
        </p>
      </AppShell>
    );
  }

  async function change(userId: string, role: AppRole, enabled: boolean) {
    try {
      await toggleRole.mutateAsync({ userId, role, enabled });
      toast.success("Permissões atualizadas");
    } catch (err) {
      toast.error("Não foi possível atualizar", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  async function changeUnit(userId: string, unitId: string, enabled: boolean) {
    try {
      await toggleUnit.mutateAsync({ userId, unitId, enabled });
      toast.success("Acesso por unidade atualizado");
    } catch (err) {
      toast.error("Não foi possível atualizar", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-extrabold text-primary">Equipe e permissões</h1>
      <p className="text-sm text-muted-foreground">
        Cada usuário vê prioritariamente as próprias tarefas. Médico e administrador enxergam toda a
        operação.
      </p>

      <div className="mt-5 space-y-3">
        {team.map((member) => (
          <div key={member.id} className="rounded-xl border border-border bg-card p-4">
            <div className="grid gap-1">
              <h2 className="font-display font-bold text-primary">
                {member.full_name || "Sem nome"}
              </h2>
              <p className="text-xs text-muted-foreground">
                {member.job_title || "Cargo não informado"}
              </p>
            </div>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {ASSIGNABLE_ROLES.map((role) => {
                const active = member.roles.includes(role.value);
                return (
                  <label
                    key={role.value}
                    className="flex items-start gap-3 rounded-lg border border-border p-3"
                  >
                    <Switch
                      checked={active}
                      onCheckedChange={(v) => change(member.id, role.value, v)}
                    />
                    <span className="min-w-0">
                      <span className="block text-sm font-semibold text-foreground">
                        {role.label}
                      </span>
                      <span className="block text-xs text-muted-foreground">{role.description}</span>
                    </span>
                  </label>
                );
              })}
            </div>

            <div className="mt-4 rounded-lg border border-dashed border-border p-3">
              <p className="text-sm font-semibold text-primary">Unidades que esta pessoa enxerga</p>
              <p className="text-xs text-muted-foreground">
                Sem nenhuma unidade marcada, ela enxerga a operação inteira. Ao marcar uma ou mais
                unidades, passa a ver somente os pacientes, tarefas, leads, custos e indicadores
                dessas unidades.
              </p>
              <div className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                {units
                  .filter((u) => u.active)
                  .map((unit) => {
                    const active = userUnits.some(
                      (l) => l.user_id === member.id && l.unit_id === unit.id,
                    );
                    return (
                      <label
                        key={unit.id}
                        className="flex items-center gap-3 rounded-lg border border-border p-3"
                      >
                        <Switch
                          checked={active}
                          onCheckedChange={(v) => changeUnit(member.id, unit.id, v)}
                        />
                        <span className="text-sm font-semibold text-foreground">{unit.name}</span>
                      </label>
                    );
                  })}
              </div>
            </div>
          </div>
        ))}
        {team.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {isLoading ? "Carregando..." : "Nenhum usuário cadastrado."}
          </p>
        ) : null}
      </div>

      <h2 className="mt-8 font-display text-lg font-bold text-primary">O que cada perfil faz</h2>
      <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {ROLES.map((role) => (
          <div key={role.value} className="rounded-xl border border-border bg-card p-4">
            <h3 className="font-display font-bold text-primary">{role.label}</h3>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-muted-foreground">
              {ROLE_DUTIES[role.value].map((duty) => (
                <li key={duty}>{duty}</li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </AppShell>
  );
}
