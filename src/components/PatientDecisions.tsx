import type { Patient } from "@/lib/data";
import { formatDate } from "@/lib/domain";

export function hasDecisions(p: Pick<Patient, "financial_capacity" | "close_propensity" | "pain_urgent" | "care_preference" | "decision_notes" | "occupation">) {
  return (
    p.financial_capacity != null ||
    p.close_propensity != null ||
    p.pain_urgent != null ||
    !!p.care_preference ||
    !!p.decision_notes ||
    !!p.occupation
  );
}

type Tone = "good" | "warn" | "bad" | "neutral";

const toneClass: Record<Tone, string> = {
  good: "bg-emerald-100 text-emerald-800",
  warn: "bg-amber-100 text-amber-900",
  bad: "bg-red-100 text-red-800",
  neutral: "bg-muted text-muted-foreground",
};

function Chip({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${toneClass[tone]}`}>
      {label}
    </span>
  );
}

/** Leitura rápida das decisões da consulta: custo, urgência e percepção do paciente. */
export function PatientDecisions({
  patient,
  compact = false,
}: {
  patient: Patient;
  compact?: boolean;
}) {
  if (!hasDecisions(patient)) return null;

  const chips: { label: string; tone: Tone }[] = [];
  if (patient.occupation) chips.push({ label: `Profissão: ${patient.occupation}`, tone: "neutral" });
  if (patient.financial_capacity != null)
    chips.push({
      label: `Capacidade financeira: ${patient.financial_capacity}`,
      tone: patient.financial_capacity === "sim" ? "good" : patient.financial_capacity === "nao" ? "bad" : "warn",
    });
  if (patient.close_propensity != null)
    chips.push({
      label: patient.close_propensity ? "Propenso a fechar" : "Ainda em dúvida",
      tone: patient.close_propensity ? "good" : "warn",
    });
  if (patient.pain_urgent != null)
    chips.push({
      label: patient.pain_urgent ? "Dor urgente" : "Sem urgência",
      tone: patient.pain_urgent ? "bad" : "neutral",
    });
  if (patient.care_preference)
    chips.push({
      label: `Prefere ${patient.care_preference === "hospital" ? "hospital" : "clínica"}`,
      tone: "neutral",
    });

  if (compact) {
    return <div className="mt-2 flex flex-wrap gap-1.5">{chips.map((c) => <Chip key={c.label} {...c} />)}</div>;
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <h2 className="font-display text-base font-bold text-primary">Decisões da consulta</h2>
        {patient.decisions_at ? (
          <span className="text-xs text-muted-foreground">{formatDate(patient.decisions_at)}</span>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Como o paciente vê custo, urgência e local de tratamento.
      </p>
      <div className="mt-3 flex flex-wrap gap-1.5">
        {chips.map((c) => (
          <Chip key={c.label} {...c} />
        ))}
      </div>
      {patient.decision_notes ? (
        <p className="mt-3 whitespace-pre-line text-sm text-foreground">{patient.decision_notes}</p>
      ) : null}
    </section>
  );
}
