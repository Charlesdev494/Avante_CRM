import { useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Brain, Send, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { TablesUpdate } from "@/integrations/supabase/types";
import { createScreeningLink } from "@/lib/screening.functions";
import { screeningUrl, whatsappLink } from "@/lib/screening";
import { useQuestionnaireResponses } from "@/lib/screening-data";
import { useMyRoles } from "@/lib/auth";
import {
  BNI_GRADES,
  HEADACHE_D0_BASE,
  HEADACHE_FEATURES,
  HEADACHE_RED_FLAGS,
  PHENOTYPE_INSTRUMENTS,
  PHENOTYPE_LABEL,
  suggestPhenotypes,
  suggestSleepPlan,
  type FeatureAnswers,
  type Phenotype,
} from "@/lib/headache";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { HeadacheDiaryPanel } from "@/components/HeadacheDiaryPanel";
import type { Json } from "@/integrations/supabase/types";

type P = {
  id: string;
  full_name: string;
  whatsapp?: string | null;
  phone?: string | null;
  headache_gate?: string | null;
  headache_conduct?: string | null;
  headache_phenotypes?: string[] | null;
  headache_ichd3?: string | null;
  headache_bni?: number | null;
  headache_meds?: Json | null;
  headache_diary_time?: string | null;
  headache_diary_token?: string | null;
  headache_baseline_waived?: boolean | null;
};
type Res = { score: number | null; max: number | null; label: string | null; unit: string | null };

export function HeadachePanel({ patient }: { patient: P }) {
  const { data: responses = [] } = useQuestionnaireResponses(patient.id);
  const { hasRole } = useMyRoles();
  const isDoc = hasRole("medico") || hasRole("admin");
  const qc = useQueryClient();
  const [sending, setSending] = useState(false);
  const [conduta, setConduta] = useState(patient.headache_conduct ?? "");
  const [fen, setFen] = useState<string[]>(patient.headache_phenotypes ?? []);
  const [outra, setOutra] = useState("");
  const [ichd, setIchd] = useState(patient.headache_ichd3 ?? "");

  const latest = (n: string) => responses.find((r) => r.questionnaire_name === n);
  const resOf = (n: string) => (latest(n)?.payload as unknown as { resultado?: Res } | undefined)?.resultado;
  const resumo = (n: string) => {
    const r = latest(n);
    if (!r) return null;
    const x = resOf(n);
    if (!x) return "respondido";
    const v = x.score === null ? "" : `${x.score}${x.unit ?? ""}${x.max && x.unit !== "%" ? `/${x.max}` : ""}`;
    return [v, x.label].filter(Boolean).join(" — ");
  };
  const features = (latest(HEADACHE_FEATURES)?.payload as unknown as { answers?: FeatureAnswers } | undefined)?.answers ?? null;
  const sugestoes = useMemo(() => (features ? suggestPhenotypes(features) : []), [features]);
  const stopBang = resOf("STOP-Bang (risco de apneia)")?.score ?? null;
  const sonoCompleto = features ? suggestSleepPlan(features, stopBang) : false;
  const bloqueado = patient.headache_gate === "aguardando_conduta";
  const redFlag = (resOf(HEADACHE_RED_FLAGS)?.score ?? 0) >= 1;
  const confirmados = (patient.headache_phenotypes ?? []) as Phenotype[];

  async function send(names: string[], why: string) {
    setSending(true);
    try {
      const res = await createScreeningLink({
        data: { patientId: patient.id, questionnaireName: names[0]!, instruments: names, skipDefaults: true },
      });
      const url = screeningUrl(window.location.origin, res.token);
      const primeiro = patient.full_name.split(/\s+/)[0];
      const msg = `Olá, ${primeiro}! ${why} Você pode responder aos poucos, pelo mesmo link:\n${url}\n\nQualquer dúvida, é só responder por aqui.`;
      window.open(whatsappLink(patient.whatsapp ?? patient.phone, msg), "_blank");
      qc.invalidateQueries();
      toast.success(res.reused ? "Link já existente reaproveitado" : "Link gerado");
    } catch (e) {
      toast.error("Não foi possível gerar o link", { description: e instanceof Error ? e.message : "" });
    } finally {
      setSending(false);
    }
  }

  async function save(patch: TablesUpdate<"patients">, ok: string) {
    const { error } = await supabase.from("patients").update(patch).eq("id", patient.id);
    if (error) return void toast.error("Não foi possível salvar", { description: error.message });
    toast.success(ok);
    qc.invalidateQueries();
  }

  const restante = HEADACHE_D0_BASE.filter((n) => n !== HEADACHE_RED_FLAGS && !latest(n));
  const porFenotipo = [...new Set(confirmados.flatMap((f) => PHENOTYPE_INSTRUMENTS[f] ?? []))].filter((n) => !latest(n));

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
          <Brain className="size-5" /> Cefaleia e dores cranianas — D0
        </h2>
        <Button
          size="sm"
          disabled={sending || bloqueado}
          onClick={() => send([...HEADACHE_D0_BASE], "Antes de definirmos o seu tratamento, precisamos conhecer melhor a sua dor de cabeça.")}
        >
          <Send className="size-4" /> Enviar avaliação inicial
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Bandeiras vermelhas primeiro; depois características da dor, NRS, MIDAS, PROMIS Distúrbio do Sono + STOP-Bang, PHQ-9 e GAD-7.
      </p>

      {bloqueado && (
        <div className="mt-3 rounded-xl border border-status-late bg-status-late-soft p-3 text-sm text-status-late">
          <p className="flex items-center gap-2 font-semibold">
            <ShieldAlert className="size-4" /> Bandeira vermelha — aguardando conduta do médico
          </p>
          <p className="mt-1">Envios automáticos bloqueados e tarefa "Contato no mesmo dia" criada. O restante da avaliação só é liberado após o registro da conduta.</p>
          {isDoc && (
            <div className="mt-2 space-y-2">
              <Textarea value={conduta} onChange={(e) => setConduta(e.target.value)} placeholder="Conduta médica (obrigatória)" className="bg-background text-foreground" />
              <Button
                size="sm"
                disabled={conduta.trim().length < 5}
                onClick={() => save({ headache_conduct: conduta.trim(), headache_gate: "liberado" }, "Conduta registrada; avaliação liberada")}
              >
                Registrar conduta e liberar
              </Button>
            </div>
          )}
        </div>
      )}

      {!bloqueado && patient.headache_conduct && (
        <p className="mt-3 rounded-lg bg-muted/50 px-3 py-2 text-xs">
          <strong>Conduta após bandeira vermelha:</strong> {patient.headache_conduct}
        </p>
      )}

      {!bloqueado && redFlag && restante.length > 0 && (
        <Button className="mt-3" size="sm" variant="outline" disabled={sending} onClick={() => send(restante, "Vamos continuar a sua avaliação da dor de cabeça.")}>
          <Send className="size-4" /> Enviar o restante da avaliação ({restante.length})
        </Button>
      )}

      <dl className="mt-4 grid gap-2 text-sm md:grid-cols-2">
        {[...HEADACHE_D0_BASE, ...Object.values(PHENOTYPE_INSTRUMENTS).flat(), "PROMIS Função Física", "PGIC (percepção global de mudança)"]
          .filter((n, i, a) => a.indexOf(n) === i && (HEADACHE_D0_BASE.includes(n as never) || latest(n)))
          .map((n) => (
            <div key={n} className="flex justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2">
              <dt className="text-muted-foreground">{n}</dt>
              <dd className="text-right font-medium">{resumo(n) ?? "—"}</dd>
            </div>
          ))}
      </dl>

      {features && (
        <div className="mt-4 rounded-xl border border-border p-3">
          <h3 className="text-sm font-semibold text-primary">Fenótipo</h3>
          {sugestoes.length ? (
            <ul className="mt-1 space-y-0.5 text-xs text-muted-foreground">
              {sugestoes.map((s) => (
                <li key={s.fenotipo}>
                  Sugerido: <strong className="text-foreground">{PHENOTYPE_LABEL[s.fenotipo]}</strong> — {s.motivo}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-xs text-muted-foreground">Nenhum fenótipo sugerido automaticamente.</p>
          )}
          {isDoc ? (
            <div className="mt-3 space-y-2">
              <div className="flex flex-wrap gap-2">
                {(Object.keys(PHENOTYPE_LABEL) as Phenotype[]).map((f) => {
                  const on = fen.includes(f) || (f === "outra" && fen.some((x) => x.startsWith("outra:")));
                  return (
                    <button
                      key={f}
                      type="button"
                      onClick={() => setFen((p) => (on ? p.filter((x) => x !== f && !(f === "outra" && x.startsWith("outra:"))) : [...p, f]))}
                      className={`rounded-full border px-3 py-1 text-xs ${on ? "border-primary bg-primary text-primary-foreground" : "border-border"}`}
                    >
                      {PHENOTYPE_LABEL[f]}
                    </button>
                  );
                })}
              </div>
              {fen.includes("outra") && <Input value={outra} onChange={(e) => setOutra(e.target.value)} placeholder="Descreva o outro fenótipo" />}
              <Input value={ichd} onChange={(e) => setIchd(e.target.value)} placeholder="Classificação ICHD-3 (ex.: 1.1 Enxaqueca sem aura)" />
              <Button
                size="sm"
                disabled={!fen.length || !ichd.trim()}
                onClick={() =>
                  save(
                    { headache_phenotypes: fen.map((x) => (x === "outra" && outra.trim() ? `outra:${outra.trim()}` : x)), headache_ichd3: ichd.trim() },
                    "Fenótipo e ICHD-3 confirmados",
                  )
                }
              >
                Confirmar fenótipo e ICHD-3
              </Button>
            </div>
          ) : null}
          {patient.headache_ichd3 && (
            <p className="mt-2 text-sm">
              <strong>ICHD-3:</strong> {patient.headache_ichd3} · {confirmados.map((f) => (f.startsWith("outra:") ? f.slice(6) : PHENOTYPE_LABEL[f] ?? f)).join(", ")}
            </p>
          )}
        </div>
      )}

      {confirmados.length > 0 && (
        <div className="mt-3 space-y-2 text-sm">
          {porFenotipo.length > 0 && (
            <Button size="sm" variant="outline" disabled={sending || bloqueado} onClick={() => send(porFenotipo, "Faltam algumas perguntas específicas sobre a sua dor de cabeça.")}>
              <Send className="size-4" /> Enviar instrumentos do fenótipo: {porFenotipo.join(", ")}
            </Button>
          )}
          {confirmados.includes("cervicogenica") && (
            <p className="rounded-lg bg-muted/50 px-3 py-2 text-xs">
              Cervicogênica: sugerido vincular ao <Link to="/lombar" className="font-semibold text-primary underline">Plano cervical</Link>. Força funcional: núcleo fixo + módulo Cervical.
            </p>
          )}
          {!confirmados.includes("cervicogenica") && (
            <p className="text-xs text-muted-foreground">Força funcional: núcleo fixo.</p>
          )}
          {confirmados.includes("neuralgia_trigemeo") && isDoc && (
            <label className="flex items-center gap-2 text-xs">
              BNI (registrado pelo médico):
              <select
                className="rounded border border-input bg-background px-1 py-0.5"
                value={patient.headache_bni ?? ""}
                onChange={(e) => save({ headache_bni: e.target.value ? Number(e.target.value) : null }, "BNI registrado")}
              >
                <option value="">—</option>
                {BNI_GRADES.map((g) => <option key={g.v} value={g.v}>{g.l}</option>)}
              </select>
            </label>
          )}
        </div>
      )}

      {sonoCompleto && (
        <p className="mt-3 rounded-lg bg-status-soon-soft px-3 py-2 text-xs text-status-soon">
          Acorda com dor de cabeça e STOP-Bang ≥ 3: sugerido <strong>Plano sono completo</strong> (decisão médica).
        </p>
      )}
      <HeadacheDiaryPanel patient={patient} isDoc={isDoc} midas={resOf("MIDAS")?.score ?? null} promisSono={resOf("PROMIS Distúrbio do Sono")?.score ?? null} phq9={resOf("PHQ-9")?.score ?? null} bni={patient.headache_bni ?? null} />
    </section>
  );
}
