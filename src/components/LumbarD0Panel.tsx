import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, Send, ShieldAlert } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { createScreeningLink } from "@/lib/screening.functions";
import { screeningUrl, whatsappLink } from "@/lib/screening";
import { useQuestionnaireResponses } from "@/lib/screening-data";
import { useMyRoles } from "@/lib/auth";
import { SLEEP_DIARY_NAME } from "@/lib/sleep";
import { INSTRUMENT_CHANGED, predecessorsOf } from "@/lib/instruments";
import {
  LUMBAR_D0_INSTRUMENTS,
  CERVICAL_D0_INSTRUMENTS,
  FIBRO_D0_INSTRUMENTS,
  LAB_EXAMS,
  type LabStatus,
  MME_FACTORS,
  STARTBACK_GUIDANCE,
  mmeBand,
  mmeOf,
  startBackRiskFromLabel,
  totalMme,
  type OpioidMed,
} from "@/lib/lumbar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface PatientLite {
  id: string;
  full_name: string;
  whatsapp?: string | null;
  phone?: string | null;
  critical_alert?: string | null;
  critical_alert_at?: string | null;
  auto_send_blocked?: boolean | null;
  opioid_meds?: unknown;
  lab_checklist?: unknown;
}

const TONE = {
  ok: "bg-status-ok-soft text-status-ok",
  soon: "bg-status-soon-soft text-status-soon",
  late: "bg-status-late-soft text-status-late",
};

export function CriticalAlertBanner({ patient }: { patient: PatientLite }) {
  const { hasRole } = useMyRoles();
  const qc = useQueryClient();
  if (!patient.critical_alert && !patient.auto_send_blocked) return null;
  const isDoc = hasRole("medico") || hasRole("admin");

  async function resolver() {
    const { error } = await supabase
      .from("patients")
      .update({ critical_alert: null, critical_alert_at: null, auto_send_blocked: false })
      .eq("id", patient.id);
    if (error) {
      toast.error("Não foi possível encerrar o alerta", { description: error.message });
      return;
    }
    await supabase.from("follow_ups").insert({
      patient_id: patient.id,
      channel: "sistema",
      summary: "Alerta crítico encerrado pelo médico; envios automáticos liberados.",
    });
    qc.invalidateQueries();
    toast.success("Alerta encerrado");
  }

  return (
    <div className="mt-4 flex flex-wrap items-start gap-3 rounded-xl border-2 border-status-late bg-status-late-soft p-4 text-status-late">
      <ShieldAlert className="mt-0.5 size-5 shrink-0" />
      <div className="min-w-0 flex-1 text-sm">
        <p className="font-bold">ALERTA CRÍTICO</p>
        <p>{patient.critical_alert}</p>
        {patient.auto_send_blocked && (
          <p className="mt-1 font-semibold">Envios automáticos ao paciente bloqueados.</p>
        )}
      </div>
      {isDoc && (
        <Button size="sm" variant="outline" onClick={resolver}>
          Médico: encerrar alerta
        </Button>
      )}
    </div>
  );
}

const REGIONS = {
  lombar: {
    title: "Avaliação inicial lombar (D0)",
    button: "Enviar D0 lombar ao paciente",
    list: LUMBAR_D0_INSTRUMENTS as readonly string[],
    strat: "STarT Back",
    where: "sua dor nas costas",
    note: "Bandeiras vermelhas, NRS, Roland-Morris, STarT Back, DN4 (se irradia para a perna), PROMIS Distúrbio do Sono + STOP-Bang, PHQ-9 e GAD-7. Medicações são registradas pela equipe. Teste de força é opcional na dor lombar (indicado para quem tem suspeita de sarcopenia).",
  },
  cervical: {
    title: "Avaliação inicial cervical (D0)",
    button: "Enviar D0 cervical ao paciente",
    list: CERVICAL_D0_INSTRUMENTS as readonly string[],
    strat: "Keele STarT MSK",
    where: "sua dor no pescoço",
    note: "Bandeiras vermelhas (mielopatia e alerta vascular), NRS pescoço e braço, NDI (ou PROMIS Função Física, se o NDI for desativado), Keele STarT MSK, DN4 (se irradia para o braço), MIDAS (se há cefaleia), PROMIS Distúrbio do Sono + STOP-Bang, PHQ-9 e GAD-7. Força: núcleo fixo + módulo cervical (flexores profundos e força cervical), registrados pela enfermagem. Sinais de mielopatia exigem avaliação cirúrgica antes de qualquer pacote.",
  },
  fibromialgia: {
    title: "Avaliação inicial — fibromialgia (D0)",
    button: "Enviar D0 fibromialgia ao paciente",
    list: FIBRO_D0_INSTRUMENTS as readonly string[],
    strat: null,
    where: "sua dor e seus sintomas",
    note: "ACR 2016 (WPI + SSS), FIQR (desfecho principal), CSI, NRS, Plano sono completo com PROMIS (o diário de sono é aberto junto), pernas inquietas, PHQ-9, GAD-7, PCS, IPAQ curto, comorbidades e MIDAS (se enxaqueca). Força: núcleo fixo + módulo fibromialgia (caminhada 6 min OU step 2 min; sentar-levantar 30 s), registrados pela enfermagem. Exames: checklist do médico abaixo.",
  },
} as const;

export function LumbarD0Panel({ patient }: { patient: PatientLite }) {
  const [region, setRegion] = useState<keyof typeof REGIONS>("lombar");
  const cfg = REGIONS[region];
  const { data: responses = [] } = useQuestionnaireResponses(patient.id);
  const { hasRole } = useMyRoles();
  const qc = useQueryClient();
  const [sending, setSending] = useState(false);
  const [meds, setMeds] = useState<OpioidMed[]>(
    Array.isArray(patient.opioid_meds) ? (patient.opioid_meds as OpioidMed[]) : [],
  );
  const [drug, setDrug] = useState("tramadol");
  const [dose, setDose] = useState("");
  const isDoc = hasRole("medico") || hasRole("admin");

  const latest = (name: string) => responses.find((r) => r.questionnaire_name === name);
  const resumo = (name: string) => {
    const r = latest(name);
    if (!r) return null;
    const res = (r.payload as unknown as { resultado?: { score: number | null; max: number | null; label: string | null; unit: string | null } }).resultado;
    if (!res) return "respondido";
    const val = res.score === null ? "" : `${res.score}${res.unit ?? ""}${res.max && res.unit !== "%" ? `/${res.max}` : ""}`;
    return [val, res.label].filter(Boolean).join(" — ");
  };
  const sb = cfg.strat ? latest(cfg.strat) : undefined;
  const acr = latest("ACR 2016 (WPI + SSS)");
  const acrParts = (acr?.payload as unknown as { resultado?: { score: number; label: string; parts: { key: string; score: number }[] } } | undefined)?.resultado;
  const [labs, setLabs] = useState<Record<string, LabStatus>>(
    patient.lab_checklist && typeof patient.lab_checklist === "object" ? (patient.lab_checklist as Record<string, LabStatus>) : {},
  );
  async function setLab(exam: string, st: LabStatus) {
    const next = { ...labs, [exam]: st };
    setLabs(next);
    const { error } = await supabase.from("patients").update({ lab_checklist: next }).eq("id", patient.id);
    if (error) toast.error("Não foi possível salvar", { description: error.message });
  }
  const sbRisk = startBackRiskFromLabel(
    (sb?.payload as unknown as { resultado?: { label?: string } } | undefined)?.resultado?.label,
  );

  async function enviar() {
    setSending(true);
    try {
      const res = await createScreeningLink({
        data: {
          patientId: patient.id,
          questionnaireName: cfg.list[0]!,
          instruments: [...cfg.list],
          skipDefaults: true,
        },
      });
      if (region === "fibromialgia") {
        // Gatilho fibromialgia: Plano sono completo — o diário de sono é aberto junto.
        await supabase.from("questionnaires").insert({ patient_id: patient.id, name: SLEEP_DIARY_NAME, status: "solicitado" });
      }
      const url = screeningUrl(window.location.origin, res.token);
      const primeiro = patient.full_name.split(/\s+/)[0];
      const msg = `Olá, ${primeiro}! Antes de definirmos o seu tratamento, precisamos conhecer melhor ${cfg.where}. Você pode responder aos poucos, pelo mesmo link:\n${url}\n\nQualquer dúvida, é só responder por aqui.`;
      window.open(whatsappLink(patient.whatsapp ?? patient.phone, msg), "_blank");
      qc.invalidateQueries();
      toast.success(res.reused ? "Link já existente reaproveitado" : `${cfg.title} gerada`);
    } catch (e) {
      toast.error("Não foi possível gerar o link", { description: e instanceof Error ? e.message : "" });
    } finally {
      setSending(false);
    }
  }

  async function saveMeds(next: OpioidMed[]) {
    setMeds(next);
    const { error } = await supabase
      .from("patients")
      .update({ opioid_meds: JSON.parse(JSON.stringify(next)) })
      .eq("id", patient.id);
    if (error) toast.error("Não foi possível salvar", { description: error.message });
  }

  async function confirmarSugestao() {
    await supabase.from("follow_ups").insert({
      patient_id: patient.id,
      channel: "sistema",
      summary: `Médico confirmou conduta ${cfg.strat} alto risco: ${STARTBACK_GUIDANCE.alto.items.join("; ")}.`,
    });
    toast.success("Sugestão confirmada e registrada");
  }

  const total = totalMme(meds);
  const band = mmeBand(total);

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="font-display text-lg font-bold text-primary">{cfg.title}</h2>
          <div className="flex rounded-md border border-border text-xs">
            {(Object.keys(REGIONS) as (keyof typeof REGIONS)[]).map((k) => (
              <button key={k} onClick={() => setRegion(k)} className={`px-2 py-1 capitalize ${region === k ? "bg-primary text-primary-foreground" : "text-muted-foreground"}`}>
                {k}
              </button>
            ))}
          </div>
        </div>
        <Button size="sm" onClick={enviar} disabled={sending}>
          <Send className="size-4" /> {sending ? "Gerando..." : cfg.button}
        </Button>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        {cfg.note}
      </p>

      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        {cfg.list.flatMap((n) => [
          <div key={n} className="flex justify-between gap-2 rounded-lg bg-muted/50 px-3 py-2">
            <dt className="text-muted-foreground">{n}</dt>
            <dd className="text-right font-medium">{resumo(n) ?? "—"}</dd>
          </div>,
          ...[...predecessorsOf(n), ...(n === "NDI (Neck Disability Index)" ? ["PROMIS Função Física"] : [])]
            .filter((o) => resumo(o))
            .map((o) => (
              <div key={o} className="flex justify-between gap-2 rounded-lg border border-dashed border-border px-3 py-2 text-xs">
                <dt className="text-muted-foreground">{o}{predecessorsOf(n).includes(o) ? ` (${INSTRUMENT_CHANGED})` : ""}</dt>
                <dd className="text-right">{resumo(o)}</dd>
              </div>
            )),
        ])}
      </dl>

      {region === "fibromialgia" && acrParts && (
        <div className={`mt-4 rounded-xl p-4 text-sm ${acrParts.parts.find((p) => p.key === "criterio_acr")?.score ? TONE.soon : TONE.ok}`}>
          <p className="font-bold">{acrParts.label}</p>
          <p>
            WPI {acrParts.parts.find((p) => p.key === "wpi")?.score}/19 · SSS {acrParts.parts.find((p) => p.key === "sss")?.score}/12 · gravidade {acrParts.score}/31 · regiões com dor {acrParts.parts.find((p) => p.key === "regioes")?.score}/5 · duração ≥ 3 meses: {acrParts.parts.find((p) => p.key === "duracao")?.score ? "sim" : "não"}
          </p>
          <p className="mt-1 text-xs">Apoio ao diagnóstico — o médico confirma.</p>
        </div>
      )}

      {region === "fibromialgia" && isDoc && (
        <div className="mt-4 rounded-xl border border-border p-4">
          <p className="text-sm font-semibold text-primary">Checklist de exames (médico)</p>
          <ul className="mt-2 grid gap-1 text-sm sm:grid-cols-2">
            {LAB_EXAMS.map((e) => (
              <li key={e} className="flex items-center justify-between gap-2">
                <span>{e}</span>
                <span className="flex gap-1">
                  {(["pendente", "normal", "alterado"] as LabStatus[]).map((st) => (
                    <button
                      key={st}
                      onClick={() => setLab(e, st)}
                      className={`rounded px-2 py-0.5 text-xs ${(labs[e] ?? "pendente") === st ? (st === "alterado" ? TONE.late : st === "normal" ? TONE.ok : "bg-muted text-foreground") : "text-muted-foreground"}`}
                    >
                      {st}
                    </button>
                  ))}
                </span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {sbRisk && cfg.strat && (
        <div className={`mt-4 rounded-xl p-4 text-sm ${sbRisk === "alto" ? TONE.late : sbRisk === "medio" ? TONE.soon : TONE.ok}`}>
          <p className="font-bold">{cfg.strat}: {STARTBACK_GUIDANCE[sbRisk].title}</p>
          <ul className="mt-1 list-disc pl-5">
            {STARTBACK_GUIDANCE[sbRisk].items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
          {sbRisk === "alto" && (
            <div className="mt-2 flex items-center gap-2">
              <AlertTriangle className="size-4" />
              <span>Sugestão — precisa da confirmação do médico.</span>
              {isDoc && (
                <Button size="sm" variant="outline" onClick={confirmarSugestao}>
                  Confirmar
                </Button>
              )}
            </div>
          )}
        </div>
      )}

      <div className="mt-5">
        <h3 className="text-sm font-semibold text-primary">Opioides em uso (cálculo de MME)</h3>
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <Select value={drug} onValueChange={setDrug}>
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              {Object.entries(MME_FACTORS).map(([k, v]) => (
                <SelectItem key={k} value={k}>{v.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input
            className="w-36"
            type="number"
            min={0}
            placeholder={`Dose/dia (${MME_FACTORS[drug]?.unit})`}
            value={dose}
            onChange={(e) => setDose(e.target.value)}
          />
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              const d = Number(dose);
              if (!d || d <= 0) return;
              saveMeds([...meds, { drug, daily_dose: d }]);
              setDose("");
            }}
          >
            Adicionar
          </Button>
        </div>
        {meds.length > 0 && (
          <ul className="mt-3 space-y-1 text-sm">
            {meds.map((m, i) => (
              <li key={i} className="flex items-center justify-between rounded-lg bg-muted/50 px-3 py-1.5">
                <span>
                  {MME_FACTORS[m.drug]?.label} · {m.daily_dose} {MME_FACTORS[m.drug]?.unit}/dia → {mmeOf(m)} MME
                </span>
                <button className="text-xs text-muted-foreground hover:text-status-late" onClick={() => saveMeds(meds.filter((_, j) => j !== i))}>
                  remover
                </button>
              </li>
            ))}
          </ul>
        )}
        <p className={`mt-2 inline-block rounded-md px-2 py-1 text-sm font-semibold ${TONE[band.tone]}`}>
          Total: {total} MME/dia · {band.label}
        </p>
      </div>
    </section>
  );
}
