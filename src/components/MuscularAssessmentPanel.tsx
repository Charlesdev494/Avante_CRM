import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Dumbbell, FileText, Printer, Send, Sparkles, Stethoscope, ScanLine, Plus } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/lib/auth";
import {
  classify,
  bmi,
  asmi,
  CLASS_LABEL,
  CLASS_BADGE,
  STATUS_LABEL,
  type ClinicalReference,
  type MuscularAssessment,
  type EvolutionRow,
  type MuscularReport,
} from "@/lib/muscular";
import {
  extractBioimpedance,
  generateMuscularReport,
  approveMuscularReport,
} from "@/lib/muscular.functions";
import { formatDate } from "@/lib/domain";
import {
  balanceResult,
  closedEyesResult,
  gaitResult,
  hexagonAxes,
  type NormativeRef,
} from "@/lib/hexagon";
import { HexagonoFuncional, hexagonSvgString } from "@/components/HexagonoFuncional";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Switch } from "@/components/ui/switch";

const T = "muscular_assessments" as never;

export function useClinicalReferences() {
  return useQuery({
    queryKey: ["clinical_references"],
    queryFn: async (): Promise<ClinicalReference[]> => {
      const { data, error } = await supabase
        .from("clinical_references" as never)
        .select("*")
        .order("sort_order");
      if (error) throw error;
      return (data ?? []) as unknown as ClinicalReference[];
    },
  });
}

export function useNormativeRefs() {
  return useQuery({
    queryKey: ["normative_refs"],
    queryFn: async (): Promise<NormativeRef[]> => {
      const { data, error } = await supabase.from("normative_refs" as never).select("*");
      if (error) throw error;
      return (data ?? []) as unknown as NormativeRef[];
    },
  });
}

function useAssessments(patientId: string) {
  return useQuery({
    queryKey: ["muscular_assessments", patientId],
    queryFn: async (): Promise<MuscularAssessment[]> => {
      const { data, error } = await supabase
        .from(T)
        .select("*")
        .eq("patient_id", patientId)
        .order("assessed_on", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as MuscularAssessment[];
    },
  });
}

/** Faixas plausíveis para evitar erro de digitação. */
const PLAUSIBLE: Record<string, [number, number]> = {
  age: [10, 110],
  weight_kg: [25, 250],
  height_cm: [120, 220],
  muscle_mass_kg: [5, 80],
  fat_pct: [3, 70],
  fat_mass_kg: [1, 150],
  lean_mass_kg: [15, 120],
  appendicular_muscle_kg: [5, 50],
  water_total_l: [10, 80],
  water_intra_l: [5, 50],
  water_extra_l: [3, 35],
  phase_angle: [1, 15],
  bmr_kcal: [600, 4000],
  grip_right_kgf: [0, 90],
  grip_left_kgf: [0, 90],
  sts5_seconds: [3, 90],
  tug_seconds: [3, 120],
  gait_t1_s: [1.5, 60],
  gait_t2_s: [1.5, 60],
  gait_pain: [0, 10],
  bal_r1: [0, 30], bal_r2: [0, 30], bal_r3: [0, 30],
  bal_l1: [0, 30], bal_l2: [0, 30], bal_l3: [0, 30],
  bal_closed_r: [0, 30], bal_closed_l: [0, 30],
};

const BIO_FIELDS: [keyof MuscularAssessment, string][] = [
  ["muscle_mass_kg", "Massa muscular (kg)"],
  ["muscle_mass_pct", "Massa muscular (%)"],
  ["fat_mass_kg", "Massa gorda (kg)"],
  ["fat_pct", "Gordura (%)"],
  ["lean_mass_kg", "Massa magra (kg)"],
  ["lean_mass_pct", "Massa magra (%)"],
  ["appendicular_muscle_kg", "Massa muscular apendicular (kg)"],
  ["water_total_l", "Água total (L)"],
  ["water_intra_l", "Água intracelular (L)"],
  ["water_extra_l", "Água extracelular (L)"],
  ["water_lean_pct", "Água / massa magra (%)"],
  ["hydration_index", "Índice de hidratação"],
  ["phase_angle", "Ângulo de fase (°)"],
  ["bmr_kcal", "Taxa metabólica basal (kcal)"],
  ["muscle_fat_ratio", "Razão músculo/gordura"],
];

function ageFrom(birth: string | null) {
  if (!birth) return null;
  const b = new Date(birth);
  const n = new Date();
  let a = n.getFullYear() - b.getFullYear();
  if (n < new Date(n.getFullYear(), b.getMonth(), b.getDate())) a--;
  return a;
}

export function MuscularAssessmentPanel({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const { data: list = [], isLoading } = useAssessments(patientId);
  const [selected, setSelected] = useState<string | null>(null);
  const current = list.find((a) => a.id === selected) ?? list[0] ?? null;

  const create = useMutation({
    mutationFn: async () => {
      const { data: p } = await supabase
        .from("patients")
        .select("birth_date")
        .eq("id", patientId)
        .maybeSingle();
      const { data, error } = await supabase
        .from(T)
        .insert({ patient_id: patientId, age: ageFrom(p?.birth_date ?? null) } as never)
        .select("id")
        .single();
      if (error) throw error;
      return (data as unknown as { id: string }).id;
    },
    onSuccess: (id) => {
      setSelected(id);
      void qc.invalidateQueries({ queryKey: ["muscular_assessments", patientId] });
    },
    onError: (e) => toast.error("Não foi possível criar", { description: (e as Error).message }),
  });

  return (
    <section className="rounded-xl border border-primary/30 bg-secondary/30 p-4">
      <header className="flex flex-wrap items-center gap-2">
        <Dumbbell className="size-4 text-primary" />
        <h3 className="font-display text-sm font-bold text-primary">Relatório de Saúde Muscular</h3>
        <span className="text-xs text-muted-foreground">
          Enfermagem lança os números · sistema classifica · IA redige · médico aprova.
        </span>
        <Button size="sm" variant="outline" className="ml-auto h-8" onClick={() => create.mutate()} disabled={create.isPending}>
          <Plus className="size-4" /> Nova avaliação
        </Button>
      </header>

      {list.length > 1 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {list.map((a) => (
            <button
              key={a.id}
              type="button"
              onClick={() => setSelected(a.id)}
              className={`rounded-full border px-3 py-1 text-xs ${current?.id === a.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-card"}`}
            >
              {formatDate(a.assessed_on)} · {STATUS_LABEL[a.status]}
            </button>
          ))}
        </div>
      )}

      {isLoading ? (
        <p className="mt-3 text-sm text-muted-foreground">Carregando...</p>
      ) : current ? (
        <AssessmentEditor
          key={current.id}
          a={current}
          prev={list.find((x) => x.id !== current.id && x.assessed_on <= current.assessed_on && (x.status === "aprovado" || x.status === "enviado")) ?? null}
        />
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">
          Nenhuma avaliação ainda. Clique em "Nova avaliação" depois de realizar os testes.
        </p>
      )}
    </section>
  );
}

function NumField({
  label,
  field,
  form,
  set,
  disabled,
}: {
  label: string;
  field: keyof MuscularAssessment;
  form: MuscularAssessment;
  set: (f: keyof MuscularAssessment, v: unknown) => void;
  disabled: boolean;
}) {
  const v = form[field] as number | null;
  const range = PLAUSIBLE[field as string];
  const out = range && v != null && (v < range[0] || v > range[1]);
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Input
        type="number"
        step="any"
        inputMode="decimal"
        disabled={disabled}
        value={v ?? ""}
        className={out ? "border-destructive" : ""}
        onChange={(e) => set(field, e.target.value === "" ? null : Number(e.target.value))}
      />
      {out && <p className="text-[11px] text-destructive">Valor fora do esperado ({range[0]}–{range[1]}). Confira.</p>}
    </div>
  );
}

function AssessmentEditor({ a, prev }: { a: MuscularAssessment; prev: MuscularAssessment | null }) {
  const qc = useQueryClient();
  const { hasRole } = useMyRoles();
  const isDoctor = hasRole("medico") || hasRole("admin");
  const { data: refs = [] } = useClinicalReferences();
  const { data: norms = [] } = useNormativeRefs();
  const [form, setForm] = useState<MuscularAssessment>(a);
  const [dirty, setDirty] = useState(false);
  const locked = a.status === "aprovado" || a.status === "enviado";
  const extract = useServerFn(extractBioimpedance);
  const generate = useServerFn(generateMuscularReport);
  const [busy, setBusy] = useState<null | "bio" | "gen">(null);

  useEffect(() => {
    if (!dirty) setForm(a);
  }, [a, dirty]);

  const set = (f: keyof MuscularAssessment, v: unknown) => {
    setForm((p) => ({ ...p, [f]: v }));
    setDirty(true);
  };

  const cls = useMemo(() => classify(form, refs), [form, refs]);
  const invalidate = () => qc.invalidateQueries({ queryKey: ["muscular_assessments", a.patient_id] });

  async function save() {
    const { id, created_at, classifications, goals, report_json, edited_report_json, approved_by, approved_at, approved_label, sent_at, status, hexagon_scores, normative_version, evolution, ai_audit, ...rest } = form;
    void hexagon_scores; void normative_version; void evolution; void ai_audit;
    void id; void created_at; void classifications; void goals; void report_json; void edited_report_json; void approved_by; void approved_at; void approved_label; void sent_at; void status;
    const { error } = await supabase.from(T).update(rest as never).eq("id", a.id);
    if (error) {
      toast.error("Não foi possível salvar", { description: error.message });
      return false;
    }
    setDirty(false);
    await invalidate();
    toast.success("Avaliação salva");
    return true;
  }

  async function readPhoto() {
    setBusy("bio");
    try {
      const r = await extract({ data: { patientId: a.patient_id } });
      setForm((p) => {
        const next = { ...p } as Record<string, unknown>;
        for (const [k, v] of Object.entries(r)) {
          if (k in p && v != null) next[k] = v;
        }
        const refsNext = { ...(p.device_refs ?? {}) };
        if (r.fat_pct_ref_min != null || r.fat_pct_ref_max != null)
          refsNext["fat_pct"] = { min: r.fat_pct_ref_min, max: r.fat_pct_ref_max };
        if (r.phase_angle_ref_min != null || r.phase_angle_ref_max != null)
          refsNext["phase_angle"] = { min: r.phase_angle_ref_min, max: r.phase_angle_ref_max };
        next["device_refs"] = refsNext;
        return next as unknown as MuscularAssessment;
      });
      setDirty(true);
      toast.success("Laudo lido. Confira os números e clique em Salvar.", {
        description: r.ilegiveis.length ? `Não legíveis: ${r.ilegiveis.join(", ")}` : undefined,
      });
    } catch (e) {
      toast.error("Não foi possível ler a foto", { description: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  async function runGenerate() {
    if (dirty && !(await save())) return;
    setBusy("gen");
    try {
      await generate({ data: { assessmentId: a.id } });
      await invalidate();
      toast.success("Relatório gerado. Revise antes de aprovar.");
    } catch (e) {
      toast.error("Não foi possível gerar", { description: (e as Error).message });
    } finally {
      setBusy(null);
    }
  }

  const b = bmi(form);
  const am = asmi(form);
  const gait = gaitResult(form);
  const bal = balanceResult(form);
  const closed = closedEyesResult(form);
  const axes = useMemo(() => hexagonAxes(form, norms), [form, norms]);
  const prevAxes = useMemo(() => (prev ? prev.hexagon_scores ?? hexagonAxes(prev, norms) : null), [prev, norms]);
  const [showClosed, setShowClosed] = useState(a.bal_closed_r != null || a.bal_closed_l != null);

  return (
    <div className="mt-3 space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="secondary">{STATUS_LABEL[a.status]}</Badge>
        {a.approved_at && (
          <span className="text-xs text-muted-foreground">
            Aprovado por {a.approved_label ?? "médico"} em {formatDate(a.approved_at)}
          </span>
        )}
      </div>

      <fieldset disabled={locked} className="space-y-4">
        <Section title="Identificação">
          <div className="space-y-1">
            <Label className="text-xs">Data da avaliação</Label>
            <Input type="date" value={form.assessed_on} onChange={(e) => set("assessed_on", e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Avaliador</Label>
            <Input value={form.assessor_label ?? ""} onChange={(e) => set("assessor_label", e.target.value || null)} />
          </div>
          <NumField label="Idade" field="age" form={form} set={set} disabled={locked} />
          <div className="space-y-1">
            <Label className="text-xs">Sexo</Label>
            <div className="flex gap-2">
              {(["F", "M"] as const).map((s) => (
                <Button key={s} type="button" size="sm" variant={form.sex === s ? "default" : "outline"} onClick={() => set("sex", s)}>
                  {s === "F" ? "Feminino" : "Masculino"}
                </Button>
              ))}
            </div>
          </div>
          <NumField label="Peso (kg)" field="weight_kg" form={form} set={set} disabled={locked} />
          <NumField label="Altura (cm)" field="height_cm" form={form} set={set} disabled={locked} />
          {b != null && <p className="self-end text-xs text-muted-foreground">IMC calculado: {b}</p>}
        </Section>

        <Section
          title="Bioimpedância"
          action={
            !locked && (
              <Button type="button" size="sm" variant="outline" className="h-8" onClick={() => void readPhoto()} disabled={busy !== null}>
                <ScanLine className="size-4" /> {busy === "bio" ? "Lendo laudo..." : "Ler foto do laudo com IA"}
              </Button>
            )
          }
        >
          <div className="space-y-1">
            <Label className="text-xs">Aparelho / modelo</Label>
            <Input value={form.device_model ?? ""} onChange={(e) => set("device_model", e.target.value || null)} />
          </div>
          {BIO_FIELDS.map(([f, l]) => (
            <NumField key={f} label={l} field={f} form={form} set={set} disabled={locked} />
          ))}
          <DeviceRef label="Faixa do aparelho – gordura (%)" k="fat_pct" form={form} set={set} />
          <DeviceRef label="Faixa do aparelho – ângulo de fase (°)" k="phase_angle" form={form} set={set} />
          {am != null && <p className="self-end text-xs text-muted-foreground">MMA/altura²: {am} kg/m²</p>}
        </Section>

        <Section title="Força e função">
          <NumField label="Preensão direita (kgf)" field="grip_right_kgf" form={form} set={set} disabled={locked} />
          <NumField label="Preensão esquerda (kgf)" field="grip_left_kgf" form={form} set={set} disabled={locked} />
          <div className="space-y-1">
            <Label className="text-xs">Mão dominante</Label>
            <div className="flex gap-2">
              {(["D", "E"] as const).map((s) => (
                <Button key={s} type="button" size="sm" variant={form.dominant_hand === s ? "default" : "outline"} onClick={() => set("dominant_hand", s)}>
                  {s === "D" ? "Direita" : "Esquerda"}
                </Button>
              ))}
            </div>
          </div>
          <NumField label="5xSTS (segundos)" field="sts5_seconds" form={form} set={set} disabled={locked} />
          <Toggle label="5xSTS precisou de apoio das mãos" checked={form.sts5_with_support} onChange={(v) => set("sts5_with_support", v)} />
          <NumField label="TUG (segundos)" field="tug_seconds" form={form} set={set} disabled={locked} />
          <Toggle label="Usa bengala / andador" checked={form.walking_aid} onChange={(v) => set("walking_aid", v)} />
        </Section>

        <Section title="Velocidade de marcha 4 m">
          <p className="rounded-md bg-muted/60 p-2 text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">
            Percurso de 6 m marcado no chão (0–1–5–6 m). Cronometrar do cruzamento da marca 1 até a marca 5. Ritmo habitual. 2 tentativas.
          </p>
          <Toggle label="Não realizado" checked={form.gait_not_done} onChange={(v) => set("gait_not_done", v)} />
          {form.gait_not_done && (
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Motivo</Label>
              <Input value={form.gait_not_done_reason ?? ""} onChange={(e) => set("gait_not_done_reason", e.target.value || null)} />
            </div>
          )}
          <NumField label="Tentativa 1 (s)" field="gait_t1_s" form={form} set={set} disabled={locked} />
          <NumField label="Tentativa 2 (s, opcional)" field="gait_t2_s" form={form} set={set} disabled={locked} />
          <div className="space-y-1">
            <Label className="text-xs">Dispositivo de apoio</Label>
            <div className="flex flex-wrap gap-1">
              {(["nenhum", "bengala", "muleta", "andador"] as const).map((d) => (
                <Button key={d} type="button" size="sm" variant={form.gait_aid === d ? "default" : "outline"} onClick={() => set("gait_aid", d)}>
                  {d[0]!.toUpperCase() + d.slice(1)}
                </Button>
              ))}
            </div>
          </div>
          <NumField label="Dor durante o teste (0–10)" field="gait_pain" form={form} set={set} disabled={locked} />
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Observações</Label>
            <Input value={form.gait_notes ?? ""} onChange={(e) => set("gait_notes", e.target.value || null)} />
          </div>
          {gait && (
            <p className="self-end text-xs text-muted-foreground">
              Melhor tempo {gait.melhor_tempo_s} s · <strong>{gait.velocidade_m_s} m/s</strong> · {gait.faixa}
            </p>
          )}
        </Section>

        <Section title="Equilíbrio unipodal (olhos abertos)">
          <p className="rounded-md bg-muted/60 p-2 text-xs text-muted-foreground sm:col-span-2 lg:col-span-3">
            Mãos na cintura, olhar em ponto fixo, mesmo calçado sempre (preferir descalço). Parar ao: pé tocar o chão, pé de apoio deslocar, mãos saírem da cintura, pernas se tocarem ou atingir 30 s. Até 3 tentativas por lado.
          </p>
          <Toggle label="Não realizado" checked={form.bal_not_done} onChange={(v) => set("bal_not_done", v)} />
          {form.bal_not_done && (
            <div className="space-y-1 sm:col-span-2">
              <Label className="text-xs">Motivo</Label>
              <Input value={form.bal_not_done_reason ?? ""} onChange={(e) => set("bal_not_done_reason", e.target.value || null)} />
            </div>
          )}
          <NumField label="Direito – 1ª (s)" field="bal_r1" form={form} set={set} disabled={locked} />
          <NumField label="Direito – 2ª (s)" field="bal_r2" form={form} set={set} disabled={locked || (form.bal_r1 ?? 0) >= 30} />
          <NumField label="Direito – 3ª (s)" field="bal_r3" form={form} set={set} disabled={locked || (form.bal_r1 ?? 0) >= 30} />
          <NumField label="Esquerdo – 1ª (s)" field="bal_l1" form={form} set={set} disabled={locked} />
          <NumField label="Esquerdo – 2ª (s)" field="bal_l2" form={form} set={set} disabled={locked || (form.bal_l1 ?? 0) >= 30} />
          <NumField label="Esquerdo – 3ª (s)" field="bal_l3" form={form} set={set} disabled={locked || (form.bal_l1 ?? 0) >= 30} />
          <div className="space-y-1 sm:col-span-2">
            <Label className="text-xs">Observações</Label>
            <Input value={form.bal_notes ?? ""} onChange={(e) => set("bal_notes", e.target.value || null)} />
          </div>
          {bal && (
            <p className="self-end text-xs text-muted-foreground">
              D {bal.melhor_direito_s} s · E {bal.melhor_esquerdo_s} s · pior lado <strong>{bal.pior_lado_s} s</strong> · {bal.faixa}
              {bal.assimetria_pct > 30 && <span className="block font-semibold text-destructive">Assimetria {bal.assimetria_pct}% (&gt; 30%)</span>}
            </p>
          )}
          {bal?.ambos_30s && !showClosed && (
            <Button type="button" size="sm" variant="outline" onClick={() => setShowClosed(true)}>
              Testar também com olhos fechados
            </Button>
          )}
          {showClosed && (
            <>
              <NumField label="Olhos fechados – melhor direito (s)" field="bal_closed_r" form={form} set={set} disabled={locked} />
              <NumField label="Olhos fechados – melhor esquerdo (s)" field="bal_closed_l" form={form} set={set} disabled={locked} />
            </>
          )}
        </Section>

        <Section title="Dor e observações">
          <div className="space-y-1">
            <Label className="text-xs">Queixa principal</Label>
            <Input value={form.main_complaint ?? ""} onChange={(e) => set("main_complaint", e.target.value || null)} />
          </div>
          <NumField label="Dor habitual (EVA 0–10)" field="pain_eva" form={form} set={set} disabled={locked} />
          <NumField label="Dor durante os testes (0–10)" field="pain_during_test" form={form} set={set} disabled={locked} />
          <div className="space-y-1 sm:col-span-2 lg:col-span-3">
            <Label className="text-xs">Observações do avaliador</Label>
            <Textarea rows={2} value={form.assessor_notes ?? ""} onChange={(e) => set("assessor_notes", e.target.value || null)} />
          </div>
        </Section>
      </fieldset>

      <div className="rounded-lg border border-border bg-card p-3">
        <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Hexágono funcional (nota 0–100)</p>
        <HexagonoFuncional eixos={axes} anterior={prevAxes} data_atual={form.assessed_on} data_anterior={prev?.assessed_on ?? null} />
        <div className="mt-3 grid gap-1 text-xs text-muted-foreground sm:grid-cols-2">
          {bal && <p>Assimetria do unipodal: {bal.assimetria_pct}%</p>}
          {closed && (
            <p>
              Unipodal olhos fechados (pior lado): {closed.pior_lado_s} s
              {prev && prev.bal_closed_r != null && prev.bal_closed_l != null
                ? ` · anterior ${Math.min(prev.bal_closed_r, prev.bal_closed_l)} s`
                : ""}
            </p>
          )}
          {form.gait_pain != null && <p>Dor durante a marcha: {form.gait_pain}/10</p>}
          {form.gait_aid && <p>Dispositivo de apoio: {form.gait_aid}</p>}
        </div>
        {norms.some((n) => n.needs_review) && (
          <p className="mt-2 text-[11px] text-muted-foreground">Tabela normativa com valores iniciais marcados como "revisar".</p>
        )}
      </div>

      {cls.length > 0 && (
        <div className="rounded-lg border border-border bg-card p-3">
          <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">Classificação automática</p>
          <div className="grid gap-2 sm:grid-cols-2">
            {cls.map((c) => (
              <div key={c.test} className="flex items-start justify-between gap-2 text-sm">
                <div>
                  <p className="font-medium">{c.label}: {c.value} {c.unit}</p>
                  <p className="text-[11px] text-muted-foreground">{c.reference} · {c.source}</p>
                </div>
                <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${CLASS_BADGE[c.classification]}`}>
                  {CLASS_LABEL[c.classification]}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}

      {!locked && (
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" disabled={!dirty} onClick={() => void save()}>
            Salvar
          </Button>
          <Button type="button" disabled={busy !== null} onClick={() => void runGenerate()}>
            <Sparkles className="size-4" />
            {busy === "gen" ? "Redigindo relatório..." : a.report_json ? "Gerar novamente com IA" : "Gerar relatório com IA"}
          </Button>
        </div>
      )}

      {a.edited_report_json && <ReportReview a={a} isDoctor={isDoctor} />}
    </div>
  );
}

function Section({ title, action, children }: { title: string; action?: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between gap-2">
        <p className="text-xs font-semibold uppercase text-muted-foreground">{title}</p>
        {action}
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 self-end pb-2 text-sm">
      <Switch checked={checked} onCheckedChange={onChange} /> {label}
    </label>
  );
}

function DeviceRef({
  label,
  k,
  form,
  set,
}: {
  label: string;
  k: string;
  form: MuscularAssessment;
  set: (f: keyof MuscularAssessment, v: unknown) => void;
}) {
  const r = form.device_refs?.[k] ?? { min: null, max: null };
  const upd = (side: "min" | "max", v: string) =>
    set("device_refs", { ...(form.device_refs ?? {}), [k]: { ...r, [side]: v === "" ? null : Number(v) } });
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <div className="flex gap-2">
        <Input type="number" step="any" placeholder="mín." value={r.min ?? ""} onChange={(e) => upd("min", e.target.value)} />
        <Input type="number" step="any" placeholder="máx." value={r.max ?? ""} onChange={(e) => upd("max", e.target.value)} />
      </div>
    </div>
  );
}

const SELF_CARE: [keyof MuscularReport["plano_autocuidado"], string][] = [
  ["fortalecimento", "Fortalecimento"],
  ["caminhada", "Caminhada"],
  ["equilibrio", "Equilíbrio"],
  ["alimentacao", "Alimentação"],
];

const lines = (v: string[]) => v.join("\n");
const split = (v: string) => v.split("\n").map((s) => s.trim()).filter(Boolean);

function ReportReview({ a, isDoctor }: { a: MuscularAssessment; isDoctor: boolean }) {
  const qc = useQueryClient();
  const [r, setR] = useState<MuscularReport>(a.edited_report_json!);
  const [dirty, setDirty] = useState(false);
  const approve = useServerFn(approveMuscularReport);
  const [approving, setApproving] = useState(false);
  const locked = (a.status === "aprovado" || a.status === "enviado") && !isDoctor;
  const approved = a.status === "aprovado" || a.status === "enviado";
  const upd = (p: Partial<MuscularReport>) => {
    setR((x) => ({ ...x, ...p }));
    setDirty(true);
  };
  const invalidate = () => qc.invalidateQueries({ queryKey: ["muscular_assessments", a.patient_id] });

  async function saveDraft() {
    const { error } = await supabase
      .from(T)
      .update({ edited_report_json: r, status: approved ? a.status : "em_revisao" } as never)
      .eq("id", a.id);
    if (error) {
      toast.error("Não foi possível salvar", { description: error.message });
      return;
    }
    setDirty(false);
    await invalidate();
    toast.success("Revisão salva");
  }

  async function doApprove() {
    setApproving(true);
    try {
      await approve({ data: { assessmentId: a.id, report: r } });
      setDirty(false);
      await invalidate();
      void qc.invalidateQueries({ queryKey: ["tasks"] });
      toast.success("Relatório aprovado e assinado. Reavaliação agendada em 90 dias.");
    } catch (e) {
      toast.error("Não foi possível aprovar", { description: (e as Error).message });
    } finally {
      setApproving(false);
    }
  }

  async function markSent(channel: "whatsapp" | "print") {
    if (channel === "print") printReport(a, r);
    else await sendWhatsApp(a, r);
    if (a.status === "aprovado") {
      await supabase.from(T).update({ status: "enviado", sent_at: new Date().toISOString() } as never).eq("id", a.id);
      await invalidate();
    }
  }

  return (
    <div className="space-y-3 rounded-lg border border-primary/30 bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        <FileText className="size-4 text-primary" />
        <p className="font-display text-sm font-bold text-primary">Revisão do relatório</p>
        <span className="text-xs text-muted-foreground">
          {approved ? "Liberado para o paciente." : "Nada vai ao paciente antes da aprovação do médico."}
        </span>
      </div>

      {a.ai_audit ? (
        a.ai_audit.aprovado ? (
          <p className="rounded-md border border-primary/30 bg-primary/5 p-2 text-xs text-primary">
            Auditoria automática: nenhum problema encontrado (números, classificações, metas e segurança conferidos).
          </p>
        ) : (
          <div className="rounded-md border border-destructive bg-destructive/10 p-2 text-sm">
            <p className="text-xs font-bold text-destructive">⚠ Auditoria automática encontrou problemas — corrija antes de aprovar:</p>
            <ul className="mt-1 list-disc pl-5">
              {a.ai_audit.problemas.map((x, i) => <li key={i}>{x}</li>)}
            </ul>
          </div>
        )
      ) : null}

      {a.report_json?.alertas_para_medico?.length ? (
        <div className="rounded-md border border-destructive/40 bg-destructive/5 p-2 text-sm">
          <p className="flex items-center gap-1 text-xs font-semibold text-destructive">
            <Stethoscope className="size-3" /> Alertas para o médico (não vão ao paciente)
          </p>
          <ul className="mt-1 list-disc pl-5">
            {a.report_json.alertas_para_medico.map((x, i) => <li key={i}>{x}</li>)}
          </ul>
        </div>
      ) : null}

      <fieldset disabled={locked} className="space-y-3">
        <Field label="Introdução" value={r.introducao} onChange={(v) => upd({ introducao: v })} />
        {r.testes.map((t, i) => {
          const c = a.classifications?.find((x) => t.teste.toLowerCase().includes(x.label.split(" ")[0]!.toLowerCase()));
          return (
            <div key={i} className="grid gap-2 rounded-md border border-border p-2 lg:grid-cols-[1fr_200px]">
              <div className="space-y-2">
                <p className="text-sm font-semibold">{t.teste}</p>
                {(["o_que_avalia", "resultado", "interpretacao"] as const).map((k) => (
                  <Field
                    key={k}
                    label={k === "o_que_avalia" ? "O que avalia" : k === "resultado" ? "Resultado" : "Interpretação"}
                    value={t[k]}
                    onChange={(v) => upd({ testes: r.testes.map((x, j) => (j === i ? { ...x, [k]: v } : x)) })}
                  />
                ))}
              </div>
              <div className="rounded bg-muted/40 p-2 text-xs">
                <p className="font-semibold text-muted-foreground">Números originais</p>
                {c ? (
                  <>
                    <p>{c.value} {c.unit}</p>
                    <p>{CLASS_LABEL[c.classification]} · {c.reference}</p>
                  </>
                ) : (
                  <ul>
                    {(a.classifications ?? []).map((x) => (
                      <li key={x.test}>{x.label}: {x.value} {x.unit} ({CLASS_LABEL[x.classification]})</li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          );
        })}
        {r.evolucao != null && <Field label="Evolução" value={r.evolucao} onChange={(v) => upd({ evolucao: v })} />}
        <Field label="Conclusão" rows={5} value={r.conclusao} onChange={(v) => upd({ conclusao: v })} />
        <div className="grid gap-2 lg:grid-cols-[1fr_200px]">
          <Field label="Metas para 90 dias (uma por linha)" value={lines(r.metas_60_dias)} onChange={(v) => upd({ metas_60_dias: split(v) })} />
          <div className="rounded bg-muted/40 p-2 text-xs">
            <p className="font-semibold text-muted-foreground">Metas calculadas</p>
            <ul className="list-disc pl-4">{(a.goals ?? []).map((g) => <li key={g.test}>{g.text}</li>)}</ul>
          </div>
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {SELF_CARE.map(([k, l]) => (
            <Field
              key={k}
              label={`${l} (um item por linha)`}
              value={lines(r.plano_autocuidado[k])}
              onChange={(v) => upd({ plano_autocuidado: { ...r.plano_autocuidado, [k]: split(v) } })}
            />
          ))}
        </div>
        <Field label="Mensagem ao paciente" rows={7} value={r.mensagem_ao_paciente} onChange={(v) => upd({ mensagem_ao_paciente: v })} />
      </fieldset>

      <div className="flex flex-wrap gap-2">
        {!locked && (
          <Button type="button" variant="outline" disabled={!dirty} onClick={() => void saveDraft()}>
            Salvar revisão
          </Button>
        )}
        {isDoctor && !approved && (
          <Button type="button" disabled={approving} onClick={() => void doApprove()}>
            <Stethoscope className="size-4" /> {approving ? "Aprovando..." : "Aprovar e assinar"}
          </Button>
        )}
        {approved && (
          <>
            <Button type="button" variant="outline" onClick={() => void markSent("print")}>
              <Printer className="size-4" /> Imprimir / salvar PDF
            </Button>
            <Button type="button" variant="outline" onClick={() => void markSent("whatsapp")}>
              <Send className="size-4" /> Enviar pelo WhatsApp
            </Button>
          </>
        )}
        {!isDoctor && !approved && (
          <p className="self-center text-xs text-muted-foreground">Aguardando aprovação do médico.</p>
        )}
      </div>
    </div>
  );
}

function Field({ label, value, onChange, rows = 3 }: { label: string; value: string; onChange: (v: string) => void; rows?: number }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs">{label}</Label>
      <Textarea rows={rows} value={value} onChange={(e) => onChange(e.target.value)} />
    </div>
  );
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}
const para = (s: string) => s.split(/\n+/).filter(Boolean).map((p) => `<p>${esc(p)}</p>`).join("");
const ul = (v: string[]) => `<ul>${v.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>`;
const fmt = (n: number) => n.toLocaleString("pt-BR", { maximumFractionDigits: 1 });

function evolutionPage(rows: EvolutionRow[] | null, texto: string | null) {
  if (!rows?.length) return texto ? `<section class="page"><h2>Sua evolução</h2>${para(texto)}</section>` : "";
  const table = `<table class="ev"><thead><tr><th>Teste</th><th>Antes</th><th>Agora</th><th>Meta</th><th>Status</th></tr></thead><tbody>${rows
    .map((e) => {
      const st =
        e.meta_atingida == null ? "—" : e.meta_atingida ? `<span class="ok">✓ atingida</span>` : `<span class="prog">em progresso</span>`;
      const diff = `${e.diferenca > 0 ? "+" : ""}${fmt(e.diferenca)}${e.diferenca_pct != null ? ` (${e.diferenca_pct > 0 ? "+" : ""}${fmt(e.diferenca_pct)}%)` : ""}`;
      return `<tr><td>${esc(e.label)}${e.sentido === "menor" ? " <small>(menor é melhor)</small>" : ""}</td><td>${fmt(e.antes)} ${e.unit}</td><td>${fmt(e.agora)} ${e.unit}<br/><small>${diff}</small></td><td>${e.meta != null ? `${e.sentido === "menor" ? "≤" : "≥"} ${fmt(e.meta)} ${e.unit}` : "—"}</td><td>${st}</td></tr>`;
    })
    .join("")}</tbody></table>`;
  const chart = rows
    .map((e) => {
      const max = Math.max(e.antes, e.agora, e.meta ?? 0) || 1;
      const w = (v: number) => Math.max(4, Math.round((v / max) * 80));
      return `<div class="row"><div class="lbl">${esc(e.label)}</div>
        <div class="bar b1" style="width:${w(e.antes)}%"><span>${fmt(e.antes)} ${e.unit}</span></div>
        <div class="bar b2" style="width:${w(e.agora)}%"><span style="color:#fff">${fmt(e.agora)} ${e.unit}</span></div></div>`;
    })
    .join("");
  return `<section class="evo"><h2>Sua evolução</h2>${texto ? para(texto) : ""}${table}
    <div class="chart"><div class="legend"><span class="b1"></span>Antes<span class="b2"></span>Agora</div>${chart}</div></section>`;
}

async function patientInfo(id: string) {
  const { data } = await supabase.from("patients").select("full_name, whatsapp, phone").eq("id", id).maybeSingle();
  return data;
}

async function printReport(a: MuscularAssessment, r: MuscularReport) {
  const w = window.open("", "_blank");
  if (!w) {
    toast.error("Libere as janelas pop-up para imprimir.");
    return;
  }
  const p = await patientInfo(a.patient_id);
  let hex = "";
  if (a.hexagon_scores?.length) {
    const { data: prevRows } = await supabase
      .from(T)
      .select("assessed_on, hexagon_scores")
      .eq("patient_id", a.patient_id)
      .neq("id", a.id)
      .in("status", ["aprovado", "enviado"])
      .lt("assessed_on", a.assessed_on)
      .order("assessed_on", { ascending: false })
      .limit(1);
    const pr = (prevRows?.[0] ?? null) as unknown as { assessed_on: string; hexagon_scores: MuscularAssessment["hexagon_scores"] } | null;
    hex = `<section class="page" style="text-align:center">${hexagonSvgString({
      eixos: a.hexagon_scores,
      anterior: pr?.hexagon_scores ?? null,
      data_atual: a.assessed_on,
      data_anterior: pr?.assessed_on ?? null,
    })}</section>`;
  }
  const tests = r.testes
    .map(
      (t) => `<section class="page"><h2>${esc(t.teste)}</h2><p class="muted">${esc(t.o_que_avalia)}</p>
      <p class="result">${esc(t.resultado)}</p>${para(t.interpretacao)}</section>`,
    )
    .join("");
  const care = SELF_CARE.filter(([k]) => r.plano_autocuidado[k].length)
    .map(([k, l]) => `<h3>${l}</h3>${ul(r.plano_autocuidado[k])}`)
    .join("");
  w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Relatório de Saúde Muscular — ${esc(p?.full_name ?? "")}</title>
  <style>
    body{font-family:Georgia,serif;color:#1d2b3a;max-width:760px;margin:24px auto;padding:0 24px;line-height:1.55}
    header{border-bottom:3px solid #2f7d5b;padding-bottom:8px;margin-bottom:16px}
    .brand{font-family:Arial,sans-serif;font-weight:800;letter-spacing:.08em;color:#2f7d5b;font-size:22px}
    h1{font-size:20px;margin:6px 0} h2{color:#2f7d5b;font-size:17px;margin-top:22px} h3{font-size:15px;margin-bottom:4px}
    .muted{color:#5b6b7a;font-style:italic} .result{font-weight:bold}
    .page{page-break-inside:avoid}
    *{-webkit-print-color-adjust:exact;print-color-adjust:exact}
    .evo{page-break-before:always}
    table.ev{width:100%;border-collapse:collapse;font-family:Arial,sans-serif;font-size:13px;margin:8px 0 18px}
    table.ev th,table.ev td{border-bottom:1px solid #d9e2ea;padding:6px;text-align:left}
    table.ev th{background:#eef5f1;color:#1d2b3a}
    .ok{color:#2f7d5b;font-weight:bold} .prog{color:#9a6b00;font-weight:bold}
    .chart{font-family:Arial,sans-serif;font-size:12px}
    .chart .row{margin:10px 0} .chart .lbl{font-weight:bold;margin-bottom:3px}
    .bar{height:14px;border-radius:3px;margin:2px 0;display:flex;align-items:center}
    .bar span{margin-left:6px;white-space:nowrap}
    .b1{background:#c3ccd5} .b2{background:#2f7d5b;color:#1d2b3a}
    .legend span{display:inline-block;width:10px;height:10px;margin:0 4px 0 12px;vertical-align:middle}
    footer{margin-top:40px;border-top:1px solid #ccc;padding-top:8px;font-size:12px;color:#5b6b7a}
    .sign{margin-top:48px} .sign div{border-top:1px solid #333;width:280px;padding-top:4px}
    body::before{content:"AVANTE";position:fixed;top:40%;left:15%;font-size:120px;color:rgba(47,125,91,.06);transform:rotate(-25deg);z-index:-1;font-family:Arial}
  </style></head><body>
  <header><div class="brand">AVANTE</div><div>Centro de Controle da Dor</div>
  <h1>Relatório de Saúde Muscular</h1><div>${esc(p?.full_name ?? "")} · avaliação de ${formatDate(a.assessed_on)}</div></header>
  ${hex}${para(r.introducao)}${tests}
  ${evolutionPage(a.evolution ?? null, r.evolucao)}
  <section class="page"><h2>Conclusão</h2>${para(r.conclusao)}</section>
  <section class="page"><h2>Metas para os próximos 90 dias</h2>${ul(r.metas_60_dias)}</section>
  <section class="page"><h2>Plano de autocuidado</h2>${care}</section>
  <section class="page"><h2>Mensagem para você</h2>${para(r.mensagem_ao_paciente)}<p><em>Equipe AVANTE</em></p></section>
  <div class="sign"><div>${esc(a.approved_label ?? "Médico responsável")}<br/>CRM: ____________</div></div>
  <footer>AVANTE – Centro de Controle da Dor · contato: ____________</footer>
  <script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

async function sendWhatsApp(a: MuscularAssessment, r: MuscularReport) {
  const w = window.open("", "_blank");
  const p = await patientInfo(a.patient_id);
  const phone = (p?.whatsapp ?? p?.phone ?? "").replace(/\D/g, "");
  const text = [
    `*Relatório de Saúde Muscular – AVANTE*`,
    "",
    r.mensagem_ao_paciente,
    "— Equipe AVANTE",
    "",
    `*Suas metas para 90 dias:*`,
    ...r.metas_60_dias.map((m) => `• ${m}`),
  ].join("\n");
  const url = `https://wa.me/${phone ? (phone.startsWith("55") ? phone : "55" + phone) : ""}?text=${encodeURIComponent(text)}`;
  if (w) w.location.href = url;
  else window.open(url, "_blank");
}
