import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CalendarCheck, Check, ClipboardList, Copy, HandCoins, Stethoscope } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SectionTabs, RESULT_TABS } from "@/components/SectionTabs";
import { MonthlyGoalPanel } from "@/components/MonthlyGoalPanel";

import {
  useContactCheckins,
  usePackageSales,
  usePatients,
  useRegisterContact,
  useSavePatient,
  type Patient,
} from "@/lib/data";
import { formatPrice } from "@/lib/packages";
import { formatDate } from "@/lib/domain";
import { CADENCE, daysSince, fillScript } from "@/lib/followup-cadence";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/indicadores")({
  head: () => ({
    meta: [
      { title: "Indicadores e contatos — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Funil da clínica da dor: consultas realizadas, procedimentos sugeridos, orçamentos ofertados e aceitos, com a régua de contato da secretaria no 1º, 3º, 5º e 7º dia.",
      },
      { property: "og:title", content: "Indicadores e contatos — AVANTE Dashboard" },
      {
        property: "og:description",
        content:
          "Acompanhe a conversão da consulta ao orçamento aceito e os contatos programados de cada paciente.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Indicadores,
});

const DEFAULT_OUTCOME = "Falei com o paciente";

const OUTCOMES = [
  DEFAULT_OUTCOME,
  "Não atendeu",
  "Respondeu no WhatsApp",
  "Pediu para retornar depois",
  "Sem interesse no momento",
];

function Indicadores() {
  const { data: patients = [] } = usePatients();
  const { data: sales = [] } = usePackageSales();
  const { data: checkins = [] } = useContactCheckins();
  const savePatient = useSavePatient();
  const register = useRegisterContact();

  const [contact, setContact] = useState<{ patient: Patient; day: number } | null>(null);
  const [outcome, setOutcome] = useState(DEFAULT_OUTCOME);
  const [notes, setNotes] = useState("");

  const today = new Date().toISOString().slice(0, 10);
  const consulted = patients.filter((p) => p.consult_date <= today);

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

  const suggestedYes = consulted.filter((p) => p.procedure_suggested === true);
  const suggestedNo = consulted.filter((p) => p.procedure_suggested === false);
  const undefinedSuggestion = consulted.filter((p) => p.procedure_suggested == null);
  const offered = consulted.filter((p) => (salesByPatient.get(p.id)?.length ?? 0) > 0);
  const accepted = consulted.filter((p) =>
    (salesByPatient.get(p.id) ?? []).some((s) => s.status === "aceito"),
  );
  const acceptedValue = sales
    .filter((s) => s.status === "aceito")
    .reduce((sum, s) => sum + (s.price_cents ?? 0), 0);
  const offeredValue = sales.reduce((sum, s) => sum + (s.price_cents ?? 0), 0);

  const rate = (n: number, base: number) => (base ? Math.round((n / base) * 100) : 0);

  // Contatos programados: pacientes com consulta há N dias, sem orçamento aceito
  const pendingContacts = useMemo(() => {
    const rows: { patient: Patient; day: number; late: boolean }[] = [];
    for (const p of consulted) {
      const closed = (salesByPatient.get(p.id) ?? []).some((s) => s.status === "aceito");
      if (closed || p.stage === "encerrado") continue;
      const elapsed = daysSince(p.consult_date);
      for (const step of CADENCE) {
        if (elapsed < step.day) continue;
        if (doneKeys.has(`${p.id}:${step.day}`)) continue;
        rows.push({ patient: p, day: step.day, late: elapsed > step.day });
        break;
      }
    }
    return rows.sort((a, b) => a.patient.consult_date.localeCompare(b.patient.consult_date));
  }, [consulted, salesByPatient, doneKeys]);

  const step = contact ? CADENCE.find((c) => c.day === contact.day) : null;
  const scriptLines =
    step && contact
      ? step.script.map((line) =>
          fillScript(line, {
            nome: contact.patient.full_name.split(" ")[0],
            medico: contact.patient.doctor_name,
            objetivo: contact.patient.main_goal ?? contact.patient.main_condition,
            proximo_passo: contact.patient.next_step,
            opcao_a: "esta semana",
            opcao_b: "na próxima semana",
          }),
        )
      : [];

  async function setSuggestion(p: Patient, value: boolean) {
    try {
      await savePatient.mutateAsync({ id: p.id, procedure_suggested: value });
      toast.success(value ? "Procedimento sugerido" : "Sem sugestão de procedimento");
    } catch (e) {
      toast.error("Não foi possível salvar", { description: (e as Error).message });
    }
  }

  async function submitContact() {
    if (!contact || !step) return;
    try {
      await register.mutateAsync({
        patient_id: contact.patient.id,
        day_offset: contact.day,
        outcome,
        notes: notes || null,
        summary: `Contato do ${step.label} — ${outcome}${notes ? `: ${notes}` : ""}`,
      });
      toast.success("Contato registrado");
      setContact(null);
      setNotes("");
      setOutcome(DEFAULT_OUTCOME);
    } catch (e) {
      toast.error("Não foi possível registrar", { description: (e as Error).message });
    }
  }

  const funnel = [
    {
      label: "Consultas realizadas",
      value: consulted.length,
      hint: `${undefinedSuggestion.length} sem definição de procedimento`,
      icon: Stethoscope,
    },
    {
      label: "Procedimento sugerido: sim",
      value: suggestedYes.length,
      hint: `${rate(suggestedYes.length, consulted.length)}% das consultas · ${suggestedNo.length} sem indicação`,
      icon: ClipboardList,
    },
    {
      label: "Orçamentos ofertados",
      value: offered.length,
      hint: `${formatPrice(offeredValue)} em propostas`,
      icon: HandCoins,
    },
    {
      label: "Orçamentos aceitos",
      value: accepted.length,
      hint: `${rate(accepted.length, offered.length)}% dos ofertados · ${formatPrice(acceptedValue)}`,
      icon: CalendarCheck,
    },
  ];

  return (
    <AppShell>
      <SectionTabs tabs={RESULT_TABS} />
      <div>
        <h1 className="font-display text-2xl font-extrabold text-primary">
          Indicadores e contatos
        </h1>
        <p className="text-sm text-muted-foreground">
          Da consulta ao fechamento, com a régua de contato da secretaria (dias 1, 3, 5 e 7).
        </p>
      </div>

      <div className="mt-6">
        <MonthlyGoalPanel />
      </div>



      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {funnel.map((card) => (
          <div key={card.label} className="rounded-xl border bg-card p-4 shadow-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <card.icon className="size-4" />
              <span className="text-xs font-medium uppercase tracking-wide">{card.label}</span>
            </div>
            <p className="mt-2 font-display text-3xl font-extrabold text-primary">{card.value}</p>
            <p className="mt-1 text-xs text-muted-foreground">{card.hint}</p>
          </div>
        ))}
      </div>

      <section className="mt-8">
        <h2 className="font-display text-lg font-bold text-primary">Contatos programados</h2>
        <p className="text-sm text-muted-foreground">
          No dia 1 não se fala em valores: só dúvidas da consulta e ajuda para agendar exames. Do
          dia 3 em diante, atuação consultiva de vendas.
        </p>
        <div className="mt-4 space-y-3">
          {pendingContacts.length === 0 ? (
            <p className="rounded-xl border border-dashed p-6 text-center text-sm text-muted-foreground">
              Nenhum contato pendente hoje.
            </p>
          ) : null}
          {pendingContacts.map(({ patient, day, late }) => {
            const cadence = CADENCE.find((c) => c.day === day)!;
            return (
              <div
                key={`${patient.id}:${day}`}
                className="grid gap-3 rounded-xl border bg-card p-4 shadow-sm md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-primary">{patient.full_name}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium ${
                        late
                          ? "bg-status-late-soft text-status-late"
                          : "bg-status-soon-soft text-status-soon"
                      }`}
                    >
                      {cadence.label}
                    </span>
                    {cadence.talkAboutPrice ? null : (
                      <span className="rounded-full bg-muted px-2 py-0.5 text-xs text-muted-foreground">
                        Sem falar de valores
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Consulta em {formatDate(patient.consult_date)} · {cadence.goal}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Procedimento sugerido?</span>
                    <Button
                      size="sm"
                      variant={patient.procedure_suggested === true ? "default" : "outline"}
                      onClick={() => void setSuggestion(patient, true)}
                    >
                      Sim
                    </Button>
                    <Button
                      size="sm"
                      variant={patient.procedure_suggested === false ? "default" : "outline"}
                      onClick={() => void setSuggestion(patient, false)}
                    >
                      Não
                    </Button>
                  </div>
                </div>
                <Button
                  className="shrink-0"
                  onClick={() => {
                    setContact({ patient, day });
                    setNotes("");
                    setOutcome(DEFAULT_OUTCOME);
                  }}
                >
                  <Check className="mr-2 size-4" /> Abrir roteiro
                </Button>
              </div>
            );
          })}
        </div>
      </section>

      <Dialog open={!!contact} onOpenChange={(o) => !o && setContact(null)}>
        <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {step?.label} — {contact?.patient.full_name}
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <p className="rounded-lg bg-muted p-3 text-sm text-muted-foreground">
              <strong className="text-foreground">Tom:</strong> {step?.tone}. {step?.goal}
            </p>
            <div className="space-y-2">
              <Label>Roteiro sugerido</Label>
              {scriptLines.map((line) => (
                <p key={line} className="rounded-lg border bg-card p-3 text-sm">
                  {line}
                </p>
              ))}
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  void navigator.clipboard.writeText(scriptLines.join("\n\n"));
                  toast.success("Roteiro copiado");
                }}
              >
                <Copy className="mr-2 size-4" /> Copiar roteiro
              </Button>
            </div>
            <div className="space-y-2">
              <Label>Resultado do contato</Label>
              <Select value={outcome} onValueChange={setOutcome}>
                <SelectTrigger>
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
            <div className="space-y-2">
              <Label>Observações</Label>
              <Textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Dúvidas, objeções, combinados..."
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setContact(null)}>
              Cancelar
            </Button>
            <Button onClick={() => void submitContact()} disabled={register.isPending}>
              Registrar contato
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
