import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { FlaskConical, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  usePatients,
  useSavePatient,
  useDeletePatient,
  useBusinessUnits,
} from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { useMyRoles } from "@/lib/auth";
import { toast } from "sonner";

const SIM_PREFIX = "[Simulação] ";


export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({
    meta: [
      { title: "Painel de comando — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Painel do médico para disparar comandos pós-consulta: questionários, testes, exames e propostas.",
      },
      { property: "og:title", content: "Painel de comando — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Dispare os comandos da consulta; os resultados ficam na ficha do paciente.",
      },
    ],
  }),
  component: Painel,
});

function Painel() {


  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold text-primary">Painel de comando</h1>
          <p className="text-sm text-muted-foreground">
            Aqui você dispara os comandos. Os resultados ficam na área do paciente.
          </p>
        </div>
      </div>

      <SimulationArea />

      <p className="mt-5 rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
        Para ver resultados, questionários e testes já respondidos, abra a ficha do paciente em
        {" "}
        <Link to="/pacientes" className="font-semibold text-primary hover:underline">
          Pacientes
        </Link>
        .
      </p>
    </AppShell>
  );
}



function SimulationArea() {
  const navigate = useNavigate();
  const { userId } = useMyRoles();
  const { data: patients = [] } = usePatients();
  const { data: units = [] } = useBusinessUnits();
  const savePatient = useSavePatient();
  const deletePatient = useDeletePatient();

  const [open, setOpen] = useState(false);
  const [name, setName] = useState("Paciente Teste");
  const [condition, setCondition] = useState("Dor lombar crônica");
  const [unitId, setUnitId] = useState<string>("__none__");

  const simPatients = useMemo(
    () => patients.filter((p) => p.full_name.startsWith(SIM_PREFIX)),
    [patients],
  );

  async function create() {
    const clean = name.trim();
    if (!clean) {
      toast.error("Dê um nome ao paciente virtual.");
      return;
    }
    const today = new Date().toISOString().slice(0, 10);
    try {
      const id = await savePatient.mutateAsync({
        full_name: `${SIM_PREFIX}${clean}`,
        consult_date: today,
        main_condition: condition.trim() || null,
        stage: "pos_consulta",
        owner_id: userId ?? null,
        next_step: "Simulação: montar o plano de ações",
        next_step_due: new Date(Date.now() + 3 * 86_400_000).toISOString().slice(0, 10),
        notes: "Paciente virtual criado na área de simulação do painel.",
        ...(unitId !== "__none__" ? { unit_id: unitId } : {}),
      });
      toast.success("Paciente virtual criado. Monte o plano de ações.");
      navigate({ to: "/comando/$id", params: { id } });
    } catch (err) {
      toast.error("Não foi possível criar o paciente virtual", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  async function remove(id: string) {
    try {
      await deletePatient.mutateAsync(id);
      toast.success("Paciente virtual removido");
    } catch (err) {
      toast.error("Não foi possível remover", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  return (
    <section className="mt-5 rounded-xl border border-dashed border-primary/40 bg-secondary/30 p-4">
      <header className="flex flex-wrap items-center gap-2">
        <FlaskConical className="size-4 text-primary" />
        <h2 className="font-display text-sm font-bold text-primary">Área de simulação</h2>
        <span className="text-xs text-muted-foreground">
          Crie um paciente virtual e teste toda a jornada sem afetar os pacientes reais.
        </span>
        <Button
          type="button"
          size="sm"
          variant={open ? "outline" : "default"}
          className="ml-auto h-8 rounded-full text-xs"
          onClick={() => setOpen((v) => !v)}
        >
          {open ? "Fechar" : "Novo paciente virtual"}
        </Button>
      </header>

      {open ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label className="text-xs">Nome do paciente virtual</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Queixa principal</Label>
            <Input value={condition} onChange={(e) => setCondition(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Unidade</Label>
            <Select value={unitId} onValueChange={setUnitId}>
              <SelectTrigger>
                <SelectValue placeholder="Sem unidade" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__none__">Sem unidade</SelectItem>
                {units.map((u) => (
                  <SelectItem key={u.id} value={u.id}>
                    {u.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="sm:col-span-3">
            <Button type="button" onClick={create} disabled={savePatient.isPending}>
              Criar e abrir painel de ações
            </Button>
            <p className="mt-2 text-xs text-muted-foreground">
              No painel de ações você escolhe questionários, testes funcionais e de força, exames,
              proposta de orçamento e o resumo empático para o WhatsApp.
            </p>
          </div>
        </div>
      ) : null}

      {simPatients.length > 0 ? (
        <ul className="mt-4 space-y-2">
          {simPatients.map((p) => (
            <li
              key={p.id}
              className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-sm"
            >
              <span className="font-semibold text-primary">
                {p.full_name.replace(SIM_PREFIX, "")}
              </span>
              <span className="text-xs text-muted-foreground">{p.main_condition ?? "—"}</span>
              <div className="ml-auto flex gap-2">
                <Button asChild size="sm" variant="outline" className="h-8 text-xs">
                  <Link to="/comando/$id" params={{ id: p.id }}>
                    Painel de ações
                  </Link>
                </Button>
                <Button asChild size="sm" variant="ghost" className="h-8 text-xs">
                  <Link to="/paciente/$id" params={{ id: p.id }}>
                    Ficha
                  </Link>
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-8 text-xs text-destructive"
                  onClick={() => remove(p.id)}
                >
                  <Trash2 className="size-3.5" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
