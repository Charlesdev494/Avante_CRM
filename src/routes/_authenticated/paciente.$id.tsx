import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Mail, MessageSquarePlus, Pencil, Phone, Plus, Stethoscope } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PatientDecisions } from "@/components/PatientDecisions";
import { TaskCard } from "@/components/TaskCard";
import { QuestionnairePanel } from "@/components/QuestionnairePanel";
import { AvanteQuestionarioPanel } from "@/components/AvanteQuestionarioPanel";
import { MuscularAssessmentPanel } from "@/components/MuscularAssessmentPanel";
import { SleepReportsPanel } from "@/components/SleepReportsPanel";
import { IntegratedReportPanel } from "@/components/IntegratedReportPanel";
import { PortalInviteCard } from "@/components/PortalInviteCard";
import { JourneyPanel } from "@/components/JourneyPanel";
import { TaskDialog } from "@/components/TaskDialog";
import { ConsultSummaryComposer } from "@/components/ConsultSummaryComposer";

import { PatientDialog } from "@/components/PatientDialog";
import { AuthorBadge } from "@/components/AuthorBadge";
import { CriticalAlertBanner, LumbarD0Panel } from "@/components/LumbarD0Panel";
import { HeadachePanel } from "@/components/HeadachePanel";
import { LumbarPlanPanel } from "@/components/LumbarPlanPanel";
import {
  useAddFollowUp,
  useFollowUps,
  usePatient,
  useSavePatient,
  useSaveTask,
  useTasks,
  useTeam,
  type Task,
} from "@/lib/data";
import { PATIENT_STAGES, formatDate, taskSignal, type PatientStage } from "@/lib/domain";
import { useMyRoles } from "@/lib/auth";
import { useLogClinicalAccess } from "@/lib/lgpd";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/paciente/$id")({
  head: () => ({
    meta: [
      { title: "Ficha de acompanhamento — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Ações, prazos, responsáveis, histórico de contatos e etapa do tratamento de um paciente.",
      },
      { property: "og:title", content: "Ficha de acompanhamento do paciente" },
      {
        property: "og:description",
        content: "Central de decisões pós-consulta de um paciente da clínica de dor.",
      },
    ],
  }),
  component: PacienteDetalhe,
});

function PacienteDetalhe() {
  const { id } = Route.useParams();
  const { data: patient, isLoading } = usePatient(id);
  const { data: tasks = [] } = useTasks(id);
  const { data: followUps = [] } = useFollowUps(id);
  const savePatient = useSavePatient();
  const saveTask = useSaveTask();
  const addFollowUp = useAddFollowUp();
  const { can } = useMyRoles();
  const { data: team = [] } = useTeam();

  useLogClinicalAccess({
    patientId: id,
    patientLabel: patient?.full_name ?? null,
    resource: "ficha do paciente",
  });

  const [dialogOpen, setDialogOpen] = useState(false);
  const [editing, setEditing] = useState<Task | null>(null);
  const [note, setNote] = useState("");
  const [channel, setChannel] = useState("telefone");
  const [editPatient, setEditPatient] = useState(false);

  if (isLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </AppShell>
    );
  }

  if (!patient) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">Paciente não encontrado.</p>
      </AppShell>
    );
  }

  const owner = team.find((m) => m.id === patient.owner_id)?.full_name ?? null;
  const openTasks = tasks.filter((t) => t.status !== "concluida" && t.status !== "cancelada");
  const closedTasks = tasks.filter((t) => t.status === "concluida" || t.status === "cancelada");
  const critical = openTasks.filter((t) => taskSignal(t) === "late").length;

  async function complete(task: Task) {
    await saveTask.mutateAsync({ id: task.id, patient_id: task.patient_id, status: "concluida" });
    toast.success("Ação concluída");
  }

  async function changeStage(stage: PatientStage) {
    try {
      await savePatient.mutateAsync({ id, stage });
      toast.success("Etapa atualizada");
    } catch (err) {
      toast.error("Não foi possível atualizar a etapa", {
        description:
          err instanceof Error
            ? err.message
            : "Complete próximo passo, responsável e prazo no cadastro.",
      });
    }
  }

  async function submitNote(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    await addFollowUp.mutateAsync({ patient_id: id, channel, summary: note.trim() });
    setNote("");
    toast.success("Contato registrado");
  }

  return (
    <AppShell>
      <Link to="/pacientes" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="size-4" /> Pacientes
      </Link>

      <header className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-start gap-4 sm:flex sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold text-primary">{patient.full_name}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Consulta em {formatDate(patient.consult_date)}
            {patient.doctor_name ? ` · ${patient.doctor_name}` : ""}
          </p>
          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
            {patient.whatsapp || patient.phone ? (
              <span className="inline-flex items-center gap-1"><Phone className="size-3.5" />{patient.whatsapp ?? patient.phone}</span>
            ) : null}
            {patient.email ? (
              <span className="inline-flex items-center gap-1"><Mail className="size-3.5" />{patient.email}</span>
            ) : null}
            {patient.main_condition ? (
              <span className="inline-flex items-center gap-1"><Stethoscope className="size-3.5" />{patient.main_condition}</span>
            ) : null}
          </div>
        </div>
        <div className="flex shrink-0 gap-2">
        {can("patients.update") ? (
          <Button variant="outline" onClick={() => setEditPatient(true)}>
            <Pencil className="size-4" /> Editar cadastro
          </Button>
        ) : null}
        {can("tasks.create") ? (
          <Button variant="secondary" asChild>
            <Link to="/comando/$id" params={{ id }}>
              <Stethoscope className="size-4" /> Painel de ações
            </Link>
          </Button>
        ) : null}
        {can("tasks.create") ? (
          <Button className="shrink-0" onClick={() => { setEditing(null); setDialogOpen(true); }}>
            <Plus className="size-4" /> Nova ação
          </Button>
        ) : null}
        </div>
      </header>

      <CriticalAlertBanner patient={patient} />

      {can("clinical.read") ? (
        <div className="mt-4">
          <LumbarD0Panel patient={patient} />
          <div className="mt-4">
            <HeadachePanel patient={patient} />
          </div>
        </div>
      ) : null}

      {can("clinical.read") ? (
        <div className="mt-4">
          <LumbarPlanPanel patient={patient} />
        </div>
      ) : null}


      {patient.next_step ? (
        <section className="mt-4 rounded-xl border border-primary/20 bg-primary/5 p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-primary">Próximo passo</p>
          <p className="mt-1 text-sm font-medium text-foreground">{patient.next_step}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Prazo {formatDate(patient.next_step_due)}
            {owner ? ` · Responsável: ${owner}` : ""}
          </p>
        </section>
      ) : null}

      <div className="mt-3">
        <PatientDecisions patient={patient} />
      </div>

      {patient.operational_summary ? (
        <section className="mt-3 rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Resumo operacional pós-consulta
          </p>
          <p className="mt-1 text-sm text-foreground">{patient.operational_summary}</p>
        </section>
      ) : null}

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        <StatCard label="Ações abertas" value={openTasks.length} />
        <StatCard label="Exigem ação imediata" value={critical} tone={critical > 0 ? "late" : "ok"} />
        <div className="rounded-xl border border-border bg-card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            Etapa do tratamento
          </p>
          <Select value={patient.stage} disabled={!can("patients.update")} onValueChange={(v) => changeStage(v as PatientStage)}>
            <SelectTrigger className="mt-2"><SelectValue /></SelectTrigger>
            <SelectContent>
              {PATIENT_STAGES.map((s) => (
                <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-6">
        <ConsultSummaryComposer patient={patient} tasks={tasks} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">

        <section>
          <h2 className="font-display text-lg font-bold text-primary">Ações pós-consulta</h2>
          <div className="mt-3 space-y-3">
            {openTasks.map((task) => (
              <TaskCard
                key={task.id}
                task={task}
                onEdit={can("tasks.update") ? (t) => { setEditing(t); setDialogOpen(true); } : undefined}
                {...(can("tasks.complete") ? { onComplete: complete } : {})}
              />
            ))}
            {openTasks.length === 0 ? (
              <p className="rounded-lg border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                Nenhuma ação aberta para este paciente.
              </p>
            ) : null}
          </div>

          {closedTasks.length > 0 ? (
            <>
              <h3 className="mt-6 text-sm font-semibold text-muted-foreground">Encerradas</h3>
              <div className="mt-2 space-y-3">
                {closedTasks.map((task) => (
                  <TaskCard key={task.id} task={task} onEdit={(t) => { setEditing(t); setDialogOpen(true); }} />
                ))}
              </div>
            </>
          ) : null}

          <div className="mt-8">
            <PortalInviteCard patientId={id} phone={patient.whatsapp ?? patient.phone} />
          </div>

          <h2 className="mt-8 font-display text-lg font-bold text-primary">Questionários</h2>
          <div className="mt-3">
            <AvanteQuestionarioPanel patientId={id} canEdit={can("tasks.update")} />
          </div>
          <div className="mt-3">
            <QuestionnairePanel patientId={id} canEdit={can("tasks.update")} />
          </div>

          <div className="mt-8">
            <MuscularAssessmentPanel patientId={id} />
          </div>

          <div className="mt-8">
            <SleepReportsPanel patientId={id} />
          </div>

          <div className="mt-8">
            <IntegratedReportPanel patientId={id} />
          </div>

          <div className="mt-8">
            <JourneyPanel patientId={id} />
          </div>

          <div className="mt-8 rounded-xl border border-border bg-muted/30 p-4 text-sm text-muted-foreground">
            Os testes funcionais, a bioimpedância e o relatório de capacidade funcional são
            registrados pela equipe de enfermagem.{" "}
            <Link to="/enfermagem" className="font-semibold text-primary underline">
              Abrir área da enfermagem
            </Link>
          </div>

        </section>


        <section>
          <h2 className="font-display text-lg font-bold text-primary">Histórico de contato</h2>
          {can("followups.create") ? (
          <form onSubmit={submitNote} className="mt-3 space-y-2 rounded-xl border border-border bg-card p-3">
            <Select value={channel} onValueChange={setChannel}>
              <SelectTrigger><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="telefone">Telefone</SelectItem>
                <SelectItem value="whatsapp">WhatsApp</SelectItem>
                <SelectItem value="email">E-mail</SelectItem>
                <SelectItem value="presencial">Presencial</SelectItem>
              </SelectContent>
            </Select>
            <Textarea
              rows={2}
              placeholder="Resumo objetivo do contato"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
            <Button type="submit" size="sm" variant="outline" className="w-full" disabled={addFollowUp.isPending}>
              <MessageSquarePlus className="size-4" /> Registrar contato
            </Button>
          </form>
          ) : null}

          <ul className="mt-4 space-y-3">
            {followUps.map((f) => (
              <li key={f.id} className="rounded-lg border border-border bg-card p-3">
                <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  <AuthorBadge author={f.author} />
                  {f.channel} · {new Date(f.created_at).toLocaleDateString("pt-BR")}
                </p>
                <p className="mt-1 whitespace-pre-wrap text-sm">{f.summary}</p>
              </li>
            ))}
            {followUps.length === 0 ? (
              <li className="text-sm text-muted-foreground">Nenhum contato registrado.</li>
            ) : null}
          </ul>
        </section>
      </div>

      <PatientDialog open={editPatient} onOpenChange={setEditPatient} patient={patient} />

      <TaskDialog
        patientId={id}
        task={editing}
        open={dialogOpen}
        onOpenChange={(o) => { setDialogOpen(o); if (!o) setEditing(null); }}
      />
    </AppShell>
  );
}

function StatCard({ label, value, tone }: { label: string; value: number; tone?: "ok" | "late" }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">{label}</p>
      <p
        className={`mt-1 font-display text-3xl font-extrabold ${
          tone === "late" ? "text-status-late" : "text-primary"
        }`}
      >
        {value}
      </p>
    </div>
  );
}
