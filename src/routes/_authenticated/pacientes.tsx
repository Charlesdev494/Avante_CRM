import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SectionTabs, SECRETARY_TABS } from "@/components/SectionTabs";
import {
  usePatients,
  useTasks,
  useBusinessUnits,
  useContactCheckins,
  usePackageSales,
} from "@/lib/data";
import { PATIENT_STAGES, formatDate, labelOf } from "@/lib/domain";
import { ACTION_META, patientAction, type ActionLevel } from "@/lib/patient-action";
import { useMyRoles } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PatientDialog } from "@/components/PatientDialog";

export const Route = createFileRoute("/_authenticated/pacientes")({
  head: () => ({
    meta: [
      { title: "Área da secretaria — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Lista de pacientes pós-consulta com etapa do tratamento, ações pendentes e situação de prazo.",
      },
      { property: "og:title", content: "Área da secretaria — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Acompanhe cada paciente da consulta ao fechamento do tratamento.",
      },
    ],
  }),
  component: Pacientes,
});

function Pacientes() {
  const { data: patients = [], isLoading } = usePatients();
  const { data: tasks = [] } = useTasks();
  const [search, setSearch] = useState("");
  const { can } = useMyRoles();
  const [newOpen, setNewOpen] = useState(false);
  const { data: units = [] } = useBusinessUnits();
  const { data: checkins = [] } = useContactCheckins();
  const { data: sales = [] } = usePackageSales();
  const [unitFilter, setUnitFilter] = useState("todas");
  const [levelFilter, setLevelFilter] = useState<ActionLevel | "todos">("todos");

  const actions = useMemo(() => {
    const map: Record<string, ReturnType<typeof patientAction>> = {};
    for (const p of patients) {
      map[p.id] = patientAction(
        p,
        tasks.filter((t) => t.patient_id === p.id),
        checkins.filter((c) => c.patient_id === p.id),
        sales.filter((s) => s.patient_id === p.id),
      );
    }
    return map;
  }, [patients, tasks, checkins, sales]);

  const ORDER: Record<ActionLevel, number> = { late: 0, soon: 1, wait: 2, ok: 3 };

  const filtered = patients
    .filter((p) => {
      const matchesName = p.full_name.toLowerCase().includes(search.trim().toLowerCase());
      const matchesUnit =
        unitFilter === "todas"
          ? true
          : unitFilter === "sem"
            ? !p.unit_id
            : p.unit_id === unitFilter;
      const matchesLevel = levelFilter === "todos" || actions[p.id]?.level === levelFilter;
      return matchesName && matchesUnit && matchesLevel;
    })
    .sort((a, b) => {
      const la = actions[a.id]?.level ?? "ok";
      const lb = actions[b.id]?.level ?? "ok";
      if (ORDER[la] !== ORDER[lb]) return ORDER[la] - ORDER[lb];
      return a.full_name.localeCompare(b.full_name);
    });

  const counts = (level: ActionLevel) =>
    patients.filter((p) => actions[p.id]?.level === level).length;

  const unitName = (id: string | null) =>
    units.find((u) => u.id === id)?.name ?? "Sem unidade definida";

  return (
    <AppShell>
      <SectionTabs tabs={SECRETARY_TABS} />
      <div className="mt-4 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold text-primary">Área da secretaria</h1>
          <p className="text-sm text-muted-foreground">{patients.length} cadastrados</p>
        </div>
        {can("patients.create") ? (
          <Button className="shrink-0" onClick={() => setNewOpen(true)}>
            <Plus className="size-4" /> Novo paciente
          </Button>
        ) : null}
      </div>

      <div className="relative mt-5 max-w-sm">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          className="pl-9"
          placeholder="Buscar paciente"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {[
          { id: "todas", label: "Todas as unidades" },
          ...units.filter((u) => u.active).map((u) => ({ id: u.id, label: u.name })),
          { id: "sem", label: "Sem unidade" },
        ].map((opt) => {
          const count =
            opt.id === "todas"
              ? patients.length
              : opt.id === "sem"
                ? patients.filter((p) => !p.unit_id).length
                : patients.filter((p) => p.unit_id === opt.id).length;
          const active = unitFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setUnitFilter(opt.id)}
              className={`rounded-full border px-4 py-1.5 text-sm transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary"
              }`}
            >
              {opt.label} ({count})
            </button>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {(
          [
            { id: "todos", label: "Todos", dot: "bg-muted-foreground", count: patients.length },
            { id: "late", label: "Ação imediata", dot: ACTION_META.late.dot, count: counts("late") },
            { id: "soon", label: "Atenção hoje", dot: ACTION_META.soon.dot, count: counts("soon") },
            { id: "wait", label: "Aguardando", dot: ACTION_META.wait.dot, count: counts("wait") },
            { id: "ok", label: "Sem pendências", dot: ACTION_META.ok.dot, count: counts("ok") },
          ] as const
        ).map((opt) => {
          const active = levelFilter === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              onClick={() => setLevelFilter(opt.id as ActionLevel | "todos")}
              className={`flex items-center gap-2 rounded-full border px-4 py-1.5 text-sm transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:border-primary"
              }`}
            >
              <span className={`size-2 rounded-full ${opt.dot}`} />
              {opt.label} ({opt.count})
            </button>
          );
        })}
      </div>

      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {filtered.map((p) => {
          const act = actions[p.id] ?? {
            level: "ok" as ActionLevel,
            action: "Sem pendências",
            openTasks: 0,
          };
          const meta = ACTION_META[act.level];
          return (
            <Link
              key={p.id}
              to="/paciente/$id"
              params={{ id: p.id }}
              className="overflow-hidden rounded-xl border border-border bg-card transition-shadow hover:shadow-md"
            >
              <div className={`h-1 w-full ${meta.bar}`} />
              <div className="p-4">
              <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                <h2 className="truncate font-display font-bold text-primary">{p.full_name}</h2>
                <span
                  className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.chip}`}
                >
                  {meta.label}
                </span>
              </div>
              <div className={`mt-2 rounded-lg px-3 py-2 ${meta.chip}`}>
                <p className="text-sm font-semibold">{act.action}</p>
                {act.detail ? <p className="mt-0.5 text-xs opacity-80">{act.detail}</p> : null}
              </div>
              <p className="mt-1 text-xs font-semibold text-primary">{unitName(p.unit_id)}</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Consulta {formatDate(p.consult_date)} · {labelOf(PATIENT_STAGES, p.stage)}
              </p>
              {p.main_condition ? (
                <p className="mt-2 truncate text-sm text-foreground">{p.main_condition}</p>
              ) : null}
              {p.next_step ? (
                <p className="mt-2 truncate text-xs text-muted-foreground">
                  Próximo passo: {p.next_step} · {formatDate(p.next_step_due)}
                </p>
              ) : null}
              <p className="mt-3 text-xs font-semibold text-primary">
                {act.openTasks} ações abertas
              </p>
              </div>
            </Link>
          );
        })}
        {filtered.length === 0 ? (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            {isLoading ? "Carregando..." : "Nenhum paciente encontrado."}
          </p>
        ) : null}
      </div>
      <PatientDialog open={newOpen} onOpenChange={setNewOpen} />
    </AppShell>
  );
}
