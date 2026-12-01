import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Search, Stethoscope } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { usePatients, useBusinessUnits } from "@/lib/data";
import { formatDate, labelOf, PATIENT_STAGES } from "@/lib/domain";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/lista-pacientes")({
  head: () => ({
    meta: [
      { title: "Área do paciente — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Lista dos pacientes cadastrados por período — mês, semestre, ano ou histórico completo — para iniciar o atendimento.",
      },
      { property: "og:title", content: "Área do paciente — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Encontre rapidamente o paciente e abra a ficha para iniciar o atendimento.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ListaPacientes,
});

type PeriodKey = "mes" | "semestre" | "ano" | "todos";

const PERIODS: { key: PeriodKey; label: string }[] = [
  { key: "mes", label: "Deste mês" },
  { key: "semestre", label: "Deste semestre" },
  { key: "ano", label: "Deste ano" },
  { key: "todos", label: "Todos" },
];

/** Data inicial do período escolhido, em formato ISO (aaaa-mm-dd). */
function periodStart(period: PeriodKey): string | null {
  const now = new Date();
  if (period === "todos") return null;
  if (period === "mes") return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
  if (period === "ano") return `${now.getFullYear()}-01-01`;
  const semesterStartMonth = now.getMonth() < 6 ? 1 : 7;
  return `${now.getFullYear()}-${String(semesterStartMonth).padStart(2, "0")}-01`;
}

function ListaPacientes() {
  const { data: patients = [], isLoading } = usePatients();
  const { data: units = [] } = useBusinessUnits();
  const [period, setPeriod] = useState<PeriodKey>("mes");
  const [search, setSearch] = useState("");
  const [unitFilter, setUnitFilter] = useState("todas");

  const counts = useMemo(() => {
    const map = {} as Record<PeriodKey, number>;
    for (const p of PERIODS) {
      const start = periodStart(p.key);
      map[p.key] = patients.filter((x) => !start || x.consult_date >= start).length;
    }
    return map;
  }, [patients]);

  const list = useMemo(() => {
    const start = periodStart(period);
    const term = search.trim().toLowerCase();
    return patients
      .filter((p) => !start || p.consult_date >= start)
      .filter((p) => unitFilter === "todas" || p.unit_id === unitFilter)
      .filter(
        (p) =>
          !term ||
          p.full_name.toLowerCase().includes(term) ||
          (p.main_condition ?? "").toLowerCase().includes(term),
      )
      .sort((a, b) => a.full_name.localeCompare(b.full_name, "pt-BR"));
  }, [patients, period, search, unitFilter]);

  return (
    <AppShell>
      <div className="space-y-5">
        <header>
          <h1 className="font-display text-2xl font-extrabold text-primary">Área do paciente</h1>
          <p className="text-sm text-muted-foreground">
            Escolha o paciente para iniciar o atendimento. {patients.length} cadastrados no total.
          </p>
        </header>

        <div className="grid gap-2 sm:grid-cols-4">
          {PERIODS.map((p) => {
            const active = period === p.key;
            return (
              <button
                key={p.key}
                type="button"
                onClick={() => setPeriod(p.key)}
                className={`rounded-xl border p-3 text-left transition ${
                  active
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-border bg-card hover:border-primary/40"
                }`}
              >
                <span className="text-xs opacity-80">{p.label}</span>
                <span className="block font-display text-2xl font-bold">{counts[p.key] ?? 0}</span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-56 flex-1">
            <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Buscar por nome ou queixa"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          {units.length > 1 && (
            <div className="flex flex-wrap gap-1">
              <Button
                size="sm"
                variant={unitFilter === "todas" ? "default" : "outline"}
                onClick={() => setUnitFilter("todas")}
              >
                Todas as unidades
              </Button>
              {units.map((u) => (
                <Button
                  key={u.id}
                  size="sm"
                  variant={unitFilter === u.id ? "default" : "outline"}
                  onClick={() => setUnitFilter(u.id)}
                >
                  {u.name}
                </Button>
              ))}
            </div>
          )}
        </div>

        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando pacientes…</p>
        ) : list.length === 0 ? (
          <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
            Nenhum paciente encontrado neste período.
          </p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2">
            {list.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 transition hover:border-primary/50">
                <div className="min-w-0">
                  <p className="truncate font-medium text-foreground">{p.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    Consulta em {formatDate(p.consult_date)} ·{" "}
                    {labelOf(PATIENT_STAGES, p.stage)}
                    {p.main_condition ? ` · ${p.main_condition}` : ""}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link
                    to="/paciente/$id"
                    params={{ id: p.id }}
                    className="rounded-full px-2 py-1 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-primary hover:underline"
                  >
                    Ficha
                  </Link>
                  <Link
                    to="/comando/$id"
                    params={{ id: p.id }}
                    className="flex items-center gap-1 rounded-full bg-secondary px-3 py-1 text-xs font-semibold text-primary hover:bg-secondary/80"
                  >
                    <Stethoscope className="size-3.5" />
                    Atender
                  </Link>
                </div>
              </li>

            ))}
          </ul>
        )}
      </div>
    </AppShell>
  );
}
