import { useMemo } from "react";
import { toast } from "sonner";
import { useSleepDiary, useSaveSleepDiaryEntry } from "@/lib/data";
import {
  SLEEP_DIARY_DAYS,
  SLEEP_DIARY_MIN_NIGHTS,
  SLEEP_DIARY_WINDOW_DAYS,
  diaryAlert,
  diarySummary,
  nightMetrics,
  type SleepDiaryEntry,
} from "@/lib/sleep";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";

function isoDay(base: Date, offset: number) {
  const d = new Date(base);
  d.setDate(d.getDate() + offset);
  return d.toISOString().slice(0, 10);
}

function dayLabel(iso: string) {
  const [y, m, d] = iso.split("-");
  return `${d}/${m}/${y?.slice(2)}`;
}

const f1 = (v: number | null, suf = "") => (v == null ? "—" : `${v.toFixed(1)}${suf}`);

type TimeKey = "bed_time" | "sleep_time" | "wake_time" | "out_of_bed_time";
type NumKey = "latency_min" | "waso_min" | "awakenings" | "naps_min" | "quality" | "pain_bed" | "pain_wake";

const TIME_FIELDS: { key: TimeKey; label: string }[] = [
  { key: "bed_time", label: "Deitou" },
  { key: "sleep_time", label: "Tentou dormir" },
  { key: "wake_time", label: "Acordou" },
  { key: "out_of_bed_time", label: "Levantou" },
];
const NUM_FIELDS: { key: NumKey; label: string; min: number; max: number }[] = [
  { key: "latency_min", label: "Latência (min)", min: 0, max: 600 },
  { key: "awakenings", label: "Despertares", min: 0, max: 50 },
  { key: "waso_min", label: "Acordado após adormecer (min)", min: 0, max: 600 },
  { key: "naps_min", label: "Cochilos (min)", min: 0, max: 600 },
  { key: "quality", label: "Qualidade (1-5)", min: 1, max: 5 },
  { key: "pain_bed", label: "Dor ao deitar (0-10)", min: 0, max: 10 },
  { key: "pain_wake", label: "Dor ao acordar (0-10)", min: 0, max: 10 },
];

/** Diário de sono: lançado noite a noite pela equipe com o paciente, médias calculadas por código. */
export function SleepDiaryPanel({
  questionnaireId,
  patientId,
  startDate,
  canEdit,
}: {
  questionnaireId: string;
  patientId: string;
  startDate: string;
  canEdit: boolean;
}) {
  const { data: entries = [] } = useSleepDiary(questionnaireId);
  const save = useSaveSleepDiaryEntry();

  const days = useMemo(() => {
    const base = new Date(`${startDate}T12:00:00`);
    return Array.from({ length: SLEEP_DIARY_WINDOW_DAYS }, (_, i) => isoDay(base, i));
  }, [startDate]);

  const byDay = new Map(entries.map((e) => [e.entry_date, e]));
  const r = diarySummary(entries);
  const alerta = diaryAlert(r);
  const prazoPassou = new Date() > new Date(`${days[days.length - 1]}T23:59:59`);
  const incompleto = prazoPassou && !r.valid;

  function update(date: string, patch: Partial<SleepDiaryEntry>) {
    save.mutate(
      {
        questionnaire_id: questionnaireId,
        patient_id: patientId,
        entry_date: date,
        ...(patch as Record<string, never>),
      },
      { onError: () => toast.error("Não foi possível salvar esta noite") },
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-primary">
          Diário de sono · {SLEEP_DIARY_DAYS} noites em até {SLEEP_DIARY_WINDOW_DAYS} dias
        </p>
        <p className="text-xs text-muted-foreground">
          {r.nights} noite(s) · {r.valid ? "diário válido" : `mínimo ${SLEEP_DIARY_MIN_NIGHTS} noites`}
        </p>
      </div>

      {incompleto && (
        <p className="mt-2 rounded-md bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive">
          Diário incompleto: o prazo terminou com menos de {SLEEP_DIARY_MIN_NIGHTS} noites.
        </p>
      )}
      {alerta && (
        <p className="mt-2 rounded-md bg-destructive/10 px-2 py-1 text-xs font-medium text-destructive">
          Alerta: {alerta} Voltar para revisão médica.
        </p>
      )}

      {r.nights > 0 && (
        <div className="mt-2 grid grid-cols-2 gap-1 text-xs sm:grid-cols-4">
          <span>Sono total: <strong>{f1(r.avgHours, " h")}</strong></span>
          <span>Eficiência: <strong>{f1(r.avgEfficiency, "%")}</strong>{r.avgEfficiency != null && r.avgEfficiency < 85 ? " (alterada)" : ""}</span>
          <span>Latência: <strong>{f1(r.avgLatency, " min")}</strong></span>
          <span>WASO: <strong>{f1(r.avgWaso, " min")}</strong></span>
          <span>Despertares: <strong>{f1(r.avgAwakenings)}</strong></span>
          <span>Dor deitar/acordar: <strong>{f1(r.avgPainBed)} / {f1(r.avgPainWake)}</strong></span>
          <span>Qualidade: <strong>{f1(r.avgQuality)}/5</strong></span>
          <span>Variação hora de deitar: <strong>{f1(r.bedTimeSdMin, " min")}</strong></span>
        </div>
      )}

      <div className="mt-3 grid gap-2">
        {days.map((date) => {
          const e = byDay.get(date);
          const m = e ? nightMetrics(e) : null;
          return (
            <details key={date} className="rounded-md border border-border/60 p-2" open={!!e}>
              <summary className="cursor-pointer text-sm font-medium text-foreground">
                {dayLabel(date)}
                {m?.tts != null && (
                  <span className="ml-2 text-xs text-muted-foreground">
                    {(m.tts / 60).toFixed(1)} h dormidas
                    {m.eficiencia != null ? ` · eficiência ${m.eficiencia}%` : ""}
                  </span>
                )}
              </summary>
              <div className="mt-2 grid gap-2 sm:grid-cols-4">
                {TIME_FIELDS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <Label className="text-[11px]" htmlFor={`${f.key}-${date}`}>{f.label}</Label>
                    <Input
                      id={`${f.key}-${date}`}
                      type="time"
                      disabled={!canEdit}
                      defaultValue={e?.[f.key]?.slice(0, 5) ?? ""}
                      onBlur={(ev) => update(date, { [f.key]: ev.target.value || null })}
                    />
                  </div>
                ))}
                {NUM_FIELDS.map((f) => (
                  <div key={f.key} className="space-y-1">
                    <Label className="text-[11px]" htmlFor={`${f.key}-${date}`}>{f.label}</Label>
                    <Input
                      id={`${f.key}-${date}`}
                      type="number"
                      min={f.min}
                      max={f.max}
                      disabled={!canEdit}
                      defaultValue={e?.[f.key] ?? ""}
                      onBlur={(ev) =>
                        update(date, { [f.key]: ev.target.value === "" ? null : Number(ev.target.value) })
                      }
                    />
                  </div>
                ))}
                <label className="flex items-center gap-2 text-xs sm:col-span-2">
                  <Checkbox
                    disabled={!canEdit}
                    defaultChecked={!!e?.used_sleep_med}
                    onCheckedChange={(v) => update(date, { used_sleep_med: v === true })}
                  />
                  Usou medicação para dormir
                </label>
                <div className="space-y-1 sm:col-span-4">
                  <Label className="text-[11px]" htmlFor={`notes-${date}`}>Observações</Label>
                  <Input
                    id={`notes-${date}`}
                    disabled={!canEdit}
                    defaultValue={e?.notes ?? ""}
                    onBlur={(ev) => update(date, { notes: ev.target.value || null })}
                  />
                </div>
              </div>
            </details>
          );
        })}
      </div>
    </div>
  );
}
