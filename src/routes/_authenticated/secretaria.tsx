import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlarmClock, CalendarCheck, Check, MessageCircle, Send } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SectionTabs, SECRETARY_TABS } from "@/components/SectionTabs";
import {
  useContactCheckins,
  usePackageSales,
  usePatients,
  useRegisterContact,
  useSaveTask,
  useTasks,
  type Patient,
} from "@/lib/data";
import { CADENCE, daysSince, fillScript } from "@/lib/followup-cadence";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export const Route = createFileRoute("/_authenticated/secretaria")({
  head: () => ({
    meta: [
      { title: "Secretaria — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Agenda de ações da secretaria: resumo da consulta no dia 1, dúvidas do orçamento no dia 3, agendamento no dia 5 e fechamento no dia 7.",
      },
      { property: "og:title", content: "Secretaria — AVANTE Dashboard" },
      {
        property: "og:description",
        content:
          "Mensagens prontas para enviar ao paciente e registro de cada contato feito pela secretaria.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Secretaria,
});

const DEFAULT_OUTCOME = "Falei com o paciente";

const OUTCOMES = [
  DEFAULT_OUTCOME,
  "Enviei a mensagem, aguardando resposta",
  "Não atendeu",
  "Pediu para retornar depois",
  "Sem interesse no momento",
];

const SECRETARY_TASK_TYPES = new Set(["agendamento", "documento", "contato"]);

function whatsappLink(raw: string | null | undefined, text: string) {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const withCountry = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

function Secretaria() {
  const { data: patients = [] } = usePatients();
  const { data: sales = [] } = usePackageSales();
  const { data: checkins = [] } = useContactCheckins();
  const { data: tasks = [] } = useTasks();
  const register = useRegisterContact();
  const saveTask = useSaveTask();

  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [outcomes, setOutcomes] = useState<Record<string, string>>({});
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [openKey, setOpenKey] = useState<string | null>(null);

  const today = new Date().toISOString().slice(0, 10);

  const salesByPatient = useMemo(() => {
    const map = new Map<string, typeof sales>();
    for (const s of sales) {
      const list = map.get(s.patient_id) ?? [];
      list.push(s);
      map.set(s.patient_id, list);
    }
    return map;
  }, [sales]);

  const doneKeys = useMemo(
    () => new Set(checkins.map((c) => `${c.patient_id}:${c.day_offset}`)),
    [checkins],
  );

  const rows = useMemo(() => {
    const list: { patient: Patient; day: number; elapsed: number; late: boolean }[] = [];
    for (const p of patients) {
      if (p.consult_date > today) continue;
      const closed = (salesByPatient.get(p.id) ?? []).some((s) => s.status === "aceito");
      if (closed || p.stage === "encerrado") continue;
      const elapsed = daysSince(p.consult_date);
      for (const step of CADENCE) {
        if (elapsed < step.day) continue;
        if (doneKeys.has(`${p.id}:${step.day}`)) continue;
        list.push({ patient: p, day: step.day, elapsed, late: elapsed > step.day });
        break;
      }
    }
    return list.sort((a, b) => b.elapsed - a.elapsed);
  }, [patients, salesByPatient, doneKeys, today]);

  const doneToday = checkins.filter((c) => c.done_at.slice(0, 10) === today).length;
  const lateCount = rows.filter((r) => r.late).length;

  const myTasks = useMemo(
    () =>
      tasks.filter(
        (t) =>
          SECRETARY_TASK_TYPES.has(t.type) &&
          t.status !== "concluida" &&
          t.status !== "cancelada",
      ),
    [tasks],
  );

  const patientName = (id: string) => patients.find((p) => p.id === id)?.full_name ?? "Paciente";

  function messageFor(patient: Patient, day: number) {
    const step = CADENCE.find((c) => c.day === day);
    if (!step) return "";
    const proposal = (salesByPatient.get(patient.id) ?? [])[0];
    return fillScript(step.message, {
      nome: patient.full_name.split(" ")[0],
      medico: patient.doctor_name,
      clinica: "AVANTE",
      resumo:
        patient.operational_summary ||
        patient.decision_notes ||
        patient.main_condition ||
        "o plano que conversamos na consulta",
      plano: proposal?.package_name ?? "o plano de tratamento indicado",
      proximo_passo: patient.next_step || "o início do tratamento",
    });
  }

  async function confirm(patient: Patient, day: number) {
    const key = `${patient.id}:${day}`;
    const step = CADENCE.find((c) => c.day === day);
    if (!step) return;
    const outcome = outcomes[key] ?? DEFAULT_OUTCOME;
    const note = notes[key] ?? "";
    try {
      await register.mutateAsync({
        patient_id: patient.id,
        day_offset: day,
        outcome,
        notes: note || null,
        summary: `${step.label} — ${outcome}${note ? `: ${note}` : ""}`,
      });
      toast.success("Contato registrado");
      setOpenKey(null);
    } catch (e) {
      toast.error("Não foi possível registrar", { description: (e as Error).message });
    }
  }

  async function completeTask(id: string, patientId: string) {
    try {
      await saveTask.mutateAsync({
        id,
        patient_id: patientId,
        status: "concluida",
      });
      toast.success("Tarefa concluída");
    } catch (e) {
      toast.error("Não foi possível concluir", { description: (e as Error).message });
    }
  }

  return (
    <AppShell>
      <SectionTabs tabs={SECRETARY_TABS} />
      <div className="mt-4 space-y-6">
        <header>
          <h1 className="font-display text-2xl font-bold text-primary">Contatos do dia</h1>
          <p className="text-sm text-muted-foreground">
            O que precisa ser feito hoje com cada paciente, com a mensagem já escrita para enviar.
          </p>
        </header>

        <div className="grid gap-3 sm:grid-cols-3">
          <Stat label="Contatos a fazer" value={rows.length} icon={MessageCircle} />
          <Stat label="Em atraso" value={lateCount} icon={AlarmClock} tone="danger" />
          <Stat label="Feitos hoje" value={doneToday} icon={CalendarCheck} tone="ok" />
        </div>

        <section className="space-y-3">
          {rows.length === 0 && (
            <p className="rounded-xl border border-border bg-card p-6 text-sm text-muted-foreground">
              Nenhum contato pendente. Tudo em dia.
            </p>
          )}

          {rows.map(({ patient, day, late, elapsed }) => {
            const key = `${patient.id}:${day}`;
            const step = CADENCE.find((c) => c.day === day)!;
            const text = drafts[key] ?? messageFor(patient, day);
            const link = whatsappLink(patient.whatsapp ?? patient.phone, text);
            const open = openKey === key;
            return (
              <article
                key={key}
                className={`rounded-xl border-l-4 border border-border bg-card p-4 ${
                  late ? "border-l-destructive" : "border-l-amber-500"
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h2 className="font-display text-base font-semibold text-primary">
                      {patient.full_name}
                    </h2>
                    <p className="text-xs text-muted-foreground">
                      Consulta em {formatDate(patient.consult_date)} · {elapsed} dia(s) ·{" "}
                      {patient.doctor_name ?? "médico não informado"}
                    </p>
                  </div>
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      late
                        ? "bg-destructive/10 text-destructive"
                        : "bg-amber-500/15 text-amber-700"
                    }`}
                  >
                    {step.label}
                    {late ? " · atrasado" : ""}
                  </span>
                </div>

                <p className="mt-2 text-sm text-foreground">{step.goal}</p>
                {!step.talkAboutPrice && (
                  <p className="mt-1 text-xs font-medium text-destructive">
                    Não falar de valores neste contato.
                  </p>
                )}

                <Label className="mt-3 block text-xs" htmlFor={`msg-${key}`}>
                  Mensagem para o paciente (pode editar)
                </Label>
                <Textarea
                  id={`msg-${key}`}
                  className="mt-1 min-h-32 text-sm"
                  value={text}
                  onChange={(e) => setDrafts((d) => ({ ...d, [key]: e.target.value }))}
                />

                <div className="mt-3 flex flex-wrap gap-2">
                  <Button
                    size="sm"
                    disabled={!link}
                    onClick={() => link && window.open(link, "_blank", "noopener")}
                  >
                    <Send className="mr-1 size-4" />
                    {link ? "Enviar no WhatsApp" : "Sem WhatsApp cadastrado"}
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => navigator.clipboard.writeText(text)}
                  >
                    Copiar mensagem
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => setOpenKey(open ? null : key)}>
                    <Check className="mr-1 size-4" />
                    Registrar contato
                  </Button>
                </div>

                {open && (
                  <div className="mt-3 grid gap-2 rounded-lg border border-border bg-secondary/30 p-3 sm:grid-cols-2">
                    <div>
                      <Label className="text-xs">Resultado</Label>
                      <Select
                        value={outcomes[key] ?? DEFAULT_OUTCOME}
                        onValueChange={(v) => setOutcomes((o) => ({ ...o, [key]: v }))}
                      >
                        <SelectTrigger className="mt-1">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {OUTCOMES.map((o) => (
                            <SelectItem key={o} value={o}>
                              {o}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label className="text-xs">Observação</Label>
                      <Textarea
                        className="mt-1 min-h-10"
                        value={notes[key] ?? ""}
                        placeholder="O que o paciente respondeu"
                        onChange={(e) => setNotes((n) => ({ ...n, [key]: e.target.value }))}
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <Button size="sm" onClick={() => confirm(patient, day)}>
                        Salvar registro
                      </Button>
                    </div>
                  </div>
                )}
              </article>
            );
          })}
        </section>

        <section className="space-y-2">
          <h2 className="font-display text-lg font-semibold text-primary">
            Agendamentos e documentos
          </h2>
          {myTasks.length === 0 ? (
            <p className="rounded-xl border border-border bg-card p-4 text-sm text-muted-foreground">
              Nenhuma tarefa de agendamento ou documento em aberto.
            </p>
          ) : (
            <ul className="space-y-2">
              {myTasks.map((t) => (
                <li
                  key={t.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-card p-3"
                >
                  <div>
                    <p className="text-sm font-medium text-foreground">{t.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {patientName(t.patient_id)}
                      {t.due_date ? ` · prazo ${formatDate(t.due_date)}` : ""}
                    </p>
                  </div>
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => completeTask(t.id, t.patient_id)}
                  >
                    Concluir
                  </Button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </AppShell>
  );
}

function Stat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
  icon: typeof MessageCircle;
  tone?: "ok" | "danger";
}) {
  const color =
    tone === "danger" ? "text-destructive" : tone === "ok" ? "text-emerald-600" : "text-primary";
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <Icon className={`size-4 ${color}`} />
        {label}
      </div>
      <p className={`mt-1 font-display text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
