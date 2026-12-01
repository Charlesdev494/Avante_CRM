import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AppShell } from "@/components/AppShell";
import { useAuditLogs, usePatients } from "@/lib/data";
import { useMyRoles } from "@/lib/auth";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/auditoria")({
  head: () => ({
    meta: [
      { title: "Registro de auditoria — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Histórico de quem alterou o quê, quando, em qual paciente, com informação anterior e nova.",
      },
      { property: "og:title", content: "Registro de auditoria" },
      {
        property: "og:description",
        content: "Rastreabilidade completa das ações da equipe da clínica de dor.",
      },
    ],
  }),
  component: Auditoria,
});

const ENTITY_LABEL: Record<string, string> = {
  patients: "Paciente",
  tasks: "Ação",
  follow_ups: "Contato",
};

const ACTION_LABEL: Record<string, string> = {
  insert: "Criou",
  update: "Alterou",
  delete: "Excluiu",
};

const HIDDEN_FIELDS = new Set(["id", "created_at", "updated_at", "created_by", "patient_id"]);

export function diffFields(
  oldData: Record<string, unknown> | null,
  newData: Record<string, unknown> | null,
) {
  const keys = new Set([...Object.keys(oldData ?? {}), ...Object.keys(newData ?? {})]);
  const rows: { field: string; before: string; after: string }[] = [];
  for (const key of keys) {
    if (HIDDEN_FIELDS.has(key)) continue;
    const before = format(oldData?.[key]);
    const after = format(newData?.[key]);
    if (before === after) continue;
    rows.push({ field: key, before, after });
  }
  return rows;
}

function format(value: unknown) {
  if (value === null || value === undefined || value === "") return "—";
  return String(value);
}

function Auditoria() {
  const { can, isLoading: loadingRoles } = useMyRoles();
  const { data: logs = [], isLoading } = useAuditLogs();
  const { data: patients = [] } = usePatients();
  const [search, setSearch] = useState("");

  const patientName = useMemo(
    () => Object.fromEntries(patients.map((p) => [p.id, p.full_name])),
    [patients],
  );

  const filtered = logs.filter((log) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      (log.user_label ?? "").toLowerCase().includes(q) ||
      (patientName[log.patient_id ?? ""] ?? "").toLowerCase().includes(q) ||
      (ENTITY_LABEL[log.entity] ?? log.entity).toLowerCase().includes(q)
    );
  });

  if (loadingRoles) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </AppShell>
    );
  }

  if (!can("audit.view")) {
    return (
      <AppShell>
        <h1 className="font-display text-2xl font-extrabold text-primary">Auditoria</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Apenas o médico e o administrador podem acessar o registro de auditoria.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-extrabold text-primary">Registro de auditoria</h1>
      <p className="text-sm text-muted-foreground">
        Usuário, ação, data e hora, paciente, informação anterior e informação nova.
      </p>

      <Input
        className="mt-4 max-w-sm"
        placeholder="Buscar por usuário, paciente ou tipo"
        value={search}
        onChange={(e) => setSearch(e.target.value)}
      />

      <ul className="mt-5 space-y-3">
        {filtered.map((log) => {
          const changes = diffFields(log.old_data, log.new_data);
          return (
            <li key={log.id} className="rounded-xl border border-border bg-card p-4">
              <div className="grid gap-1 sm:flex sm:items-baseline sm:justify-between">
                <p className="font-display text-sm font-bold text-primary">
                  {log.user_label || "Usuário do sistema"} ·{" "}
                  {ACTION_LABEL[log.action] ?? log.action}{" "}
                  {ENTITY_LABEL[log.entity] ?? log.entity}
                </p>
                <p className="text-xs text-muted-foreground">
                  {new Date(log.created_at).toLocaleString("pt-BR")}
                </p>
              </div>
              <p className="mt-1 text-xs text-muted-foreground">
                Paciente: {patientName[log.patient_id ?? ""] ?? "—"}
              </p>
              {changes.length > 0 ? (
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full min-w-[420px] text-xs">
                    <thead>
                      <tr className="text-left text-muted-foreground">
                        <th className="py-1 pr-3 font-semibold">Campo</th>
                        <th className="py-1 pr-3 font-semibold">Anterior</th>
                        <th className="py-1 font-semibold">Nova</th>
                      </tr>
                    </thead>
                    <tbody>
                      {changes.map((c) => (
                        <tr key={c.field} className="border-t border-border/60 align-top">
                          <td className="py-1 pr-3 font-medium">{c.field}</td>
                          <td className="py-1 pr-3 text-muted-foreground">{c.before}</td>
                          <td className="py-1 text-foreground">{c.after}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : null}
            </li>
          );
        })}
        {filtered.length === 0 ? (
          <li className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {isLoading ? "Carregando..." : "Nenhum registro encontrado."}
          </li>
        ) : null}
      </ul>
    </AppShell>
  );
}
