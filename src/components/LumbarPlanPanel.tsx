import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { MessageCircle } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/lib/auth";
import { useQuestionnaireResponses } from "@/lib/screening-data";
import { whatsappLink } from "@/lib/screening";
import { formatDate } from "@/lib/domain";
import {
  COMPLICATION_QUESTIONS,
  COMPLICATION_QUESTIONS_CERVICAL,
  CERVICAL_AXES,
  LUMBAR_AXES,
  REGION_SERIES,
  LUMBAR_TEMPLATES,
  anchorScore,
  blockRelief,
  blockSuggestion,
  buildLumbarSteps,
  codeFromPackageName,
  evaluateResponse,
  lastSessionDate,
  suggestTherapyDates,
  stepVisual,
  type LumbarCode,
} from "@/lib/lumbar-plan";
import { INSTRUMENT_CHANGED, predecessorsOf } from "@/lib/instruments";
import { OPME_STATUS, THERAPY_STATUS, therapyAlert, useLumbarPlan, useRefreshLumbar } from "@/lib/lumbar-plan-data";
import { Hexagono, type HexAxisLike } from "@/components/Hexagono";
import { SpineReportsPanel } from "@/components/SpineReportsPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface PatientLite {
  id: string;
  full_name: string;
  whatsapp?: string | null;
  phone?: string | null;
}

const VISUAL_TONE: Record<string, string> = {
  feito: "bg-status-ok-soft text-status-ok",
  pendente: "bg-muted text-muted-foreground",
  atrasado: "bg-status-late-soft text-status-late",
  aguardando: "bg-muted text-muted-foreground italic",
  cancelado: "bg-muted text-muted-foreground line-through",
};
const VISUAL_LABEL: Record<string, string> = {
  feito: "Feito",
  pendente: "Pendente",
  atrasado: "Atrasado",
  aguardando: "Aguardando dependência",
  cancelado: "Cancelado",
};
const TONE = {
  ok: "bg-status-ok-soft text-status-ok",
  soon: "bg-status-soon-soft text-status-soon",
  late: "bg-status-late-soft text-status-late",
};

type Resp = { questionnaire_name: string; submitted_at: string; payload: unknown };
const res = (r: Resp) =>
  (r.payload as { resultado?: { score: number | null; parts?: { key: string; score: number }[] } }).resultado;

function stepMessage(first: string, kind: string, label: string, cervical = false) {
  if (kind === "checagem") {
    return `Olá, ${first}! Como você está após o procedimento? Responda sim ou não:\n${(cervical ? COMPLICATION_QUESTIONS_CERVICAL : COMPLICATION_QUESTIONS).map((q, i) => `${i + 1}. ${q}`).join("\n")}\n\nSe responder "sim" a qualquer uma, nossa equipe vai falar com você agora.${/reacional/.test(label) ? "\n\nUm pouco de dor nos primeiros dias é esperado após este tratamento." : ""}`;
  }
  if (kind === "adesao") return `Olá, ${first}! Quantos dias você fez os exercícios em casa nesta semana? (0 a 7)`;
  if (kind === "orientacao") return `Olá, ${first}! Seguem as orientações para o seu procedimento:\n[TEXTO DA CLÍNICA — a ser escrito e aprovado]`;
  if (kind === "reavaliacao") return `Olá, ${first}! Chegou o momento da sua reavaliação. Vamos combinar o melhor horário?`;
  return `Olá, ${first}!`;
}

export function LumbarPlanPanel({ patient }: { patient: PatientLite }) {
  const { data, isLoading } = useLumbarPlan(patient.id);
  const refresh = useRefreshLumbar(patient.id);
  const { hasRole, userId } = useMyRoles();
  const isDoc = hasRole("medico") || hasRole("admin");

  if (isLoading) return null;
  if (!data?.plan) return <CreatePlan patient={patient} onDone={refresh} userId={userId} history={data?.history ?? []} />;

  const { plan, steps, opme, blocks, therapies, ladder } = data;
  const tpl = LUMBAR_TEMPLATES[plan.package_code as LumbarCode];
  const first = patient.full_name.split(/\s+/)[0] ?? "";

  async function updateStep(id: string, patch: Record<string, unknown>) {
    const { error } = await supabase.from("lumbar_plan_steps").update(patch as never).eq("id", id);
    if (error) toast.error("Não foi possível atualizar", { description: error.message });
    refresh();
  }

  async function encerrar() {
    if (!window.confirm("Encerrar este plano? Em seguida você poderá indicar o próximo degrau.")) return;
    await supabase.from("lumbar_plan_steps").update({ status: "cancelado" }).eq("plan_id", plan.id).in("status", ["pendente", "aguardando"]);
    await supabase.from("lumbar_plans").update({ status: "encerrado" }).eq("id", plan.id);
    await supabase.from("follow_ups").insert({ patient_id: patient.id, channel: "sistema", summary: `Plano ${plan.package_name} encerrado pelo médico.`, created_by: userId });
    refresh();
  }

  async function complicationAlert(label: string) {
    await supabase.from("tasks").insert({
      patient_id: patient.id,
      title: "ALERTA: complicação pós-procedimento",
      details: `Paciente respondeu "sim" na ${label}. Avaliar imediatamente.`,
      type: "contato",
      priority: "imediata",
      status: "pendente",
      due_date: new Date().toISOString().slice(0, 10),
      needs_doctor_review: true,
      created_by: userId,
    });
    toast.success("Alerta imediato criado para o médico");
  }

  return (
    <section className="rounded-2xl border border-border bg-card p-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="font-display text-lg font-bold text-primary">Plano {tpl?.region ?? "lombar"} — {plan.package_name}</h2>
        <span className="flex items-center gap-2 text-xs text-muted-foreground">
          Sessão 1 em {formatDate(plan.session1_date)} · julgar resposta: {tpl?.judgeLabel}
          {isDoc && (
            <Button size="sm" variant="outline" className="h-7 text-xs" onClick={encerrar}>
              Encerrar / subir degrau
            </Button>
          )}
        </span>
      </div>

      <ol className="mt-4 space-y-1.5">
        {steps.map((s) => {
          const v = stepVisual(s);
          const whats = ["checagem", "adesao", "orientacao", "reavaliacao"].includes(s.kind);
          return (
            <li key={s.id} className="flex flex-wrap items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
              <input
                type="date"
                className="rounded border border-input bg-background px-1 text-xs"
                value={s.due_date}
                onChange={(e) => updateStep(s.id, { due_date: e.target.value })}
              />
              <span className="min-w-0 flex-1">
                {s.label}
                {s.instruments?.length ? <span className="block text-xs text-muted-foreground">{s.instruments.join(" · ")}</span> : null}
                {s.requires_opme ? <span className="block text-xs text-status-soon">Exige OPME autorizada/entregue</span> : null}
              </span>
              <span className={`rounded px-2 py-0.5 text-xs ${VISUAL_TONE[v]}`}>{VISUAL_LABEL[v]}</span>
              {whats && s.status !== "cancelado" && (
                <a href={whatsappLink(patient.whatsapp ?? patient.phone, stepMessage(first, s.kind, s.label, tpl?.region === "cervical"))} target="_blank" rel="noreferrer" title="Enviar por WhatsApp">
                  <MessageCircle className="size-4 text-primary" />
                </a>
              )}
              {s.kind === "adesao" && s.status !== "cancelado" && (
                <select
                  className="h-7 rounded border border-input bg-background px-1 text-xs"
                  value={s.notes ?? ""}
                  onChange={(e) => updateStep(s.id, { notes: e.target.value, status: "feito" })}
                  title="Dias com exercícios nesta semana"
                >
                  <option value="">Dias (0–7)</option>
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={String(n)}>{n} dia(s)</option>)}
                </select>
              )}
              {s.kind === "checagem" && s.status !== "cancelado" && (
                <Button size="sm" variant="outline" className="h-7 text-xs" onClick={() => complicationAlert(s.label)}>
                  Respondeu "sim"
                </Button>
              )}
              {s.status !== "feito" && s.status !== "cancelado" && s.status !== "aguardando" && (
                <Button size="sm" variant="ghost" className="h-7 text-xs" onClick={() => updateStep(s.id, { status: "feito" })}>
                  Marcar feito
                </Button>
              )}
            </li>
          );
        })}
      </ol>

      {tpl?.diagnosticBlock && <BlockSection plan={plan} blocks={blocks} isDoc={isDoc} userId={userId} onDone={refresh} />}
      {tpl?.opme && <OpmeSection plan={plan} opme={opme} onDone={refresh} />}
      <TherapySection plan={plan} therapies={therapies} onDone={refresh} userId={userId} />
      <EvolutionSection patientId={patient.id} plan={plan} steps={steps} isDoc={isDoc} ladder={ladder} />
      <SpineReportsPanel planId={plan.id} patient={patient} hasBlock={!!tpl?.diagnosticBlock} isDoc={isDoc} />
    </section>
  );
}

function CreatePlan({ patient, onDone, userId, history }: { patient: PatientLite; onDone: () => void; userId: string | null | undefined; history: Row[] }) {
  const { data: pkgs = [] } = useQuery({
    queryKey: ["lumbar_packages"],
    queryFn: async () => {
      const { data } = await supabase.from("treatment_packages").select("id, name, therapy_sessions").in("category", ["coluna", "cervical"]).eq("active", true).order("sort_order");
      return (data ?? []).filter((p) => codeFromPackageName(p.name));
    },
  });
  const [pkgId, setPkgId] = useState("");
  const [date, setDate] = useState("");
  const [saving, setSaving] = useState(false);

  async function criar() {
    const pkg = pkgs.find((p) => p.id === pkgId);
    const code = pkg && codeFromPackageName(pkg.name);
    if (!pkg || !code || !date) return void toast.error("Escolha o pacote e a data da sessão 1");
    setSaving(true);
    const { data: plan, error } = await supabase
      .from("lumbar_plans")
      .insert({
        patient_id: patient.id,
        package_id: pkg.id,
        package_code: code,
        package_name: pkg.name,
        session1_date: date,
        therapies_total: pkg.therapy_sessions || LUMBAR_TEMPLATES[code].therapies,
        created_by: userId ?? null,
      })
      .select("id")
      .single();
    if (error) {
      setSaving(false);
      return void toast.error("Não foi possível criar", { description: error.message });
    }
    const steps = buildLumbarSteps(code, date).map((s) => ({ ...s, plan_id: plan.id, patient_id: patient.id }));
    await supabase.from("lumbar_plan_steps").insert(steps);
    const nTer = pkg.therapy_sessions || LUMBAR_TEMPLATES[code].therapies;
    await supabase.from("therapy_sessions").insert(
      suggestTherapyDates(lastSessionDate(code, date), nTer).map((d) => ({
        plan_id: plan.id, patient_id: patient.id, session_date: d, location: "avante", status: "agendada", created_by: userId ?? null,
      })),
    );
    if (code === "P5") {
      await supabase.from("opme_requests").insert({ plan_id: plan.id, patient_id: patient.id, package_name: pkg.name, items: "Kit de processamento PRP ou BMA", status: "a_solicitar", owner_id: userId ?? null });
    }
    await supabase.from("follow_ups").insert({ patient_id: patient.id, channel: "sistema", summary: `Plano de coluna criado: ${pkg.name}, sessão 1 em ${formatDate(date)}.`, created_by: userId ?? null });
    setSaving(false);
    toast.success("Plano criado");
    onDone();
  }

  return (
    <section className="rounded-2xl border border-dashed border-border bg-card p-5">
      <h2 className="font-display text-lg font-bold text-primary">Plano de coluna (lombar ou cervical)</h2>
      {history.length > 0 && (
        <p className="mt-1 text-xs text-muted-foreground">Degraus anteriores: {history.map((h) => h.package_code).reverse().join(" → ")}</p>
      )}
      <p className="mt-1 text-xs text-muted-foreground">Ao indicar o pacote, o sistema cria todas as etapas datadas a partir da sessão 1.</p>
      <div className="mt-3 flex flex-wrap items-end gap-2">
        <Select value={pkgId} onValueChange={setPkgId}>
          <SelectTrigger className="w-72"><SelectValue placeholder="Pacote indicado" /></SelectTrigger>
          <SelectContent>
            {pkgs.map((p) => <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>)}
          </SelectContent>
        </Select>
        <Input type="date" className="w-44" value={date} onChange={(e) => setDate(e.target.value)} />
        <Button onClick={criar} disabled={saving}>{saving ? "Criando..." : "Criar plano lombar"}</Button>
      </div>
    </section>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Row = any;

function BlockSection({ plan, blocks, isDoc, userId, onDone }: { plan: Row; blocks: Row[]; isDoc: boolean; userId: string | null | undefined; onDone: () => void }) {
  const [pre, setPre] = useState("");
  const [post, setPost] = useState("");
  const [anest, setAnest] = useState("");
  const [thr, setThr] = useState(String(plan.block_threshold ?? 70));
  const last = blocks[0];

  async function registrar() {
    const a = Number(pre), b = Number(post), t = Number(thr) || 70;
    if (pre === "" || post === "") return void toast.error("Informe a dor antes e depois");
    const relief = blockRelief(a, b);
    const { error } = await supabase.from("block_results").insert({
      plan_id: plan.id, patient_id: plan.patient_id, nrs_pre: a, nrs_post: b, anesthetic: anest || null,
      relief_pct: relief, threshold: t, suggestion: blockSuggestion(relief, t), created_by: userId ?? null,
    });
    if (error) return void toast.error("Não foi possível salvar", { description: error.message });
    if (t !== plan.block_threshold) await supabase.from("lumbar_plans").update({ block_threshold: t }).eq("id", plan.id);
    setPre(""); setPost("");
    onDone();
  }

  async function decidir(decision: string) {
    const { error } = await supabase.from("block_results").update({ decision }).eq("id", last!.id);
    if (error) return void toast.error("Não foi possível confirmar", { description: error.message });
    toast.success("Decisão registrada");
    onDone();
  }

  return (
    <div className="mt-5 rounded-xl border border-border p-4">
      <h3 className="text-sm font-semibold text-primary">Resultado do bloqueio diagnóstico</h3>
      {isDoc && (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <Input className="w-28" type="number" min={0} max={10} placeholder="Dor antes" value={pre} onChange={(e) => setPre(e.target.value)} />
          <Input className="w-28" type="number" min={0} max={10} placeholder="Dor depois" value={post} onChange={(e) => setPost(e.target.value)} />
          <Input className="w-44" placeholder="Anestésico" value={anest} onChange={(e) => setAnest(e.target.value)} />
          <Input className="w-24" type="number" placeholder="Limiar %" value={thr} onChange={(e) => setThr(e.target.value)} />
          <Button size="sm" variant="outline" onClick={registrar}>Registrar</Button>
        </div>
      )}
      {last ? (
        <div className={`mt-3 rounded-lg p-3 text-sm ${last.relief_pct >= last.threshold ? TONE.ok : TONE.late}`}>
          <p>Dor {last.nrs_pre} → {last.nrs_post} · alívio {last.relief_pct ?? "—"}% (limiar {last.threshold}%){last.anesthetic ? ` · ${last.anesthetic}` : ""}</p>
          <p className="font-semibold">Sugestão: {last.suggestion}</p>
          {last.decision ? (
            <p className="mt-1">Confirmado pelo médico: <strong>{last.decision}</strong> em {formatDate(last.decided_at)}</p>
          ) : isDoc ? (
            <div className="mt-2 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => decidir("positivo")}>Confirmar positivo</Button>
              <Button size="sm" variant="outline" onClick={() => decidir("negativo")}>Confirmar negativo</Button>
              <Button size="sm" variant="ghost" onClick={() => decidir("confirmatorio")}>Bloqueio confirmatório</Button>
            </div>
          ) : (
            <p className="mt-1 italic">Aguardando confirmação do médico.</p>
          )}
        </div>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">Ainda não registrado.</p>
      )}
    </div>
  );
}

function OpmeSection({ plan, opme, onDone }: { plan: Row; opme: Row[]; onDone: () => void }) {
  async function upd(id: string, patch: Row) {
    const now = new Date().toISOString();
    if (patch.status === "solicitado") patch.requested_at = now;
    if (patch.status === "autorizado") patch.authorized_at = now;
    if (patch.status === "entregue") patch.delivered_at = now;
    const { error } = await supabase.from("opme_requests").update(patch).eq("id", id);
    if (error) toast.error("Não foi possível atualizar", { description: error.message });
    onDone();
  }
  return (
    <div className="mt-5 rounded-xl border border-border p-4">
      <h3 className="text-sm font-semibold text-primary">OPME</h3>
      {!opme.length && <p className="mt-1 text-xs text-muted-foreground">{LUMBAR_TEMPLATES[plan.package_code as LumbarCode]?.diagnosticBlock ? "Criada automaticamente após bloqueio positivo confirmado." : "Nenhuma solicitação."}</p>}
      {opme.map((o) => (
        <div key={o.id} className="mt-2 flex flex-wrap items-center gap-2 text-sm">
          <Input className="w-56" defaultValue={o.items ?? ""} placeholder="Itens" onBlur={(e) => e.target.value !== (o.items ?? "") && upd(o.id, { items: e.target.value })} />
          <Input className="w-40" defaultValue={o.supplier ?? ""} placeholder="Fornecedor" onBlur={(e) => e.target.value !== (o.supplier ?? "") && upd(o.id, { supplier: e.target.value })} />
          <Select value={o.payer} onValueChange={(v) => upd(o.id, { payer: v })}>
            <SelectTrigger className="w-32"><SelectValue /></SelectTrigger>
            <SelectContent><SelectItem value="particular">Particular</SelectItem><SelectItem value="convenio">Convênio</SelectItem></SelectContent>
          </Select>
          <Select value={o.status} onValueChange={(v) => upd(o.id, { status: v })}>
            <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
            <SelectContent>{Object.entries(OPME_STATUS).map(([k, l]) => <SelectItem key={k} value={k}>{l}</SelectItem>)}</SelectContent>
          </Select>
        </div>
      ))}
    </div>
  );
}

function TherapySection({ plan, therapies, onDone, userId }: { plan: Row; therapies: Row[]; onDone: () => void; userId: string | null | undefined }) {
  const [date, setDate] = useState("");
  const feitas = therapies.filter((t) => t.status === "presente").length;
  const alerta = therapyAlert(therapies as { session_date: string; status: string }[]);

  async function add() {
    if (!date) return;
    const { error } = await supabase.from("therapy_sessions").insert({ plan_id: plan.id, patient_id: plan.patient_id, session_date: date, location: "avante", status: "agendada", created_by: userId ?? null });
    if (error) return void toast.error("Não foi possível salvar", { description: error.message });
    setDate("");
    onDone();
  }
  async function upd(id: string, patch: Row) {
    if (patch.status) patch.attended = patch.status === "presente" ? true : patch.status === "faltou" ? false : null;
    const { error } = await supabase.from("therapy_sessions").update(patch).eq("id", id);
    if (error) toast.error("Não foi possível atualizar", { description: error.message });
    onDone();
  }

  return (
    <div className="mt-5 rounded-xl border border-border p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-sm font-semibold text-primary">Terapias físicas — consultório AVANTE</h3>
        <span className="text-sm font-semibold">{feitas} de {plan.therapies_total} sessões realizadas</span>
      </div>
      <p className="text-xs text-muted-foreground">Datas sugeridas (2/semana a partir do D7). A secretaria confirma ou ajusta cada horário.</p>
      {alerta && <p className={`mt-2 rounded-md px-2 py-1 text-sm ${TONE.late}`}>Alerta: {alerta}</p>}
      <ul className="mt-2 space-y-1 text-sm">
        {therapies.map((t, i) => (
          <li key={t.id} className="flex flex-wrap items-center gap-2">
            <span className="w-6 text-muted-foreground">{i + 1}.</span>
            <input type="date" className="rounded border border-input bg-background px-1 text-xs" value={t.session_date} onChange={(e) => upd(t.id, { session_date: e.target.value })} />
            <span className="text-xs text-muted-foreground">{THERAPY_STATUS[t.status] ?? t.status}</span>
            <span className="flex-1" />
            <Button size="sm" variant={t.status === "presente" ? "default" : "outline"} className="h-7 text-xs" onClick={() => upd(t.id, { status: "presente" })}>Presente</Button>
            <Button size="sm" variant={t.status === "faltou" ? "destructive" : "outline"} className="h-7 text-xs" onClick={() => upd(t.id, { status: "faltou" })}>Faltou</Button>
            <Button size="sm" variant={t.status === "remarcado" ? "secondary" : "outline"} className="h-7 text-xs" onClick={() => upd(t.id, { status: "remarcado" })}>Remarcado</Button>
          </li>
        ))}
      </ul>
      <div className="mt-2 flex items-end gap-2">
        <Input type="date" className="w-40" value={date} onChange={(e) => setDate(e.target.value)} />
        <Button size="sm" variant="outline" onClick={add}>Adicionar sessão</Button>
      </div>
    </div>
  );
}

function EvolutionSection({ patientId, plan, steps, isDoc, ladder }: { patientId: string; plan: Row; steps: Row[]; isDoc: boolean; ladder: { date: string; code: string }[] }) {
  const region = LUMBAR_TEMPLATES[plan.package_code as LumbarCode]?.region ?? "lombar";
  const names = REGION_SERIES[region];
  const AXES = region === "cervical" ? CERVICAL_AXES : LUMBAR_AXES;
  const { data: responses = [] } = useQuestionnaireResponses(patientId);
  const series = (name: string) =>
    (responses as Resp[])
      .filter((r) => r.questionnaire_name === name && res(r)?.score != null)
      .sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))
      .map((r) => ({ date: r.submitted_at.slice(0, 10), v: res(r)!.score as number, r }));

  const nrs = series(names.nrs);
  // Cervical: NDI com licença "verificar"; se desativado, entra PROMIS Função Física (não se misturam).
  const primary = series(names.func);
  const altS = names.alt ? series(names.alt.func) : [];
  const useAlt = !!names.alt && altS.length > 0 && (primary.length === 0 || altS[altS.length - 1]!.date > primary[primary.length - 1]!.date);
  const odi = useAlt ? altS : primary;
  const funcLabel = useAlt ? names.alt!.funcLabel : names.funcLabel;
  const funcMax = useAlt ? names.alt!.funcMax : names.funcMax;
  const funcName = useAlt ? names.alt!.func : names.func;
  const legacy = [...predecessorsOf(funcName), ...predecessorsOf("PROMIS Distúrbio do Sono")]
    .map((n) => ({ n, rows: series(n) }))
    .filter((x) => x.rows.length);
  const pgic = series("PGIC (percepção global de mudança)");
  const sessionMarks = ladder;
  const therapyStart = steps.find((s) => s.kind === "terapia")?.due_date;
  const lastSession = [...steps].filter((s) => s.kind === "sessao").pop()?.due_date ?? plan.session1_date;
  const months = Math.max(0, (Date.now() - Date.parse(lastSession)) / (30.4 * 86_400_000));

  const evalr = evaluateResponse({
    code: plan.package_code as LumbarCode,
    nrsBase: nrs[0]?.v ?? null,
    nrsNow: nrs.length > 1 ? nrs[nrs.length - 1]!.v : null,
    nrsPrev: nrs.length > 1 ? nrs[nrs.length - 2]!.v : null,
    odiBase: odi[0]?.v ?? null,
    odiNow: odi.length > 1 ? odi[odi.length - 1]!.v : null,
    monthsSinceLast: months,
    pgicWorse: (pgic[pgic.length - 1]?.v ?? 0) >= 6,
    funcKind: useAlt ? "promis" : null,
  });

  const eixos: HexAxisLike[] = useMemo(() => {
    const latestOf = (src: string | null) => {
      if (!src) return null;
      const [name, part] = src.split(":");
      const r = (responses as Resp[]).find((x) => x.questionnaire_name === name);
      if (!r) return null;
      const rr = res(r);
      if (part) return rr?.parts?.find((p) => p.key === part)?.score ?? null;
      return rr?.score ?? null;
    };
    return AXES.map((a) => {
      const alt = "alt" in a && useAlt ? a.alt : null;
      const src = alt ? alt.source : a.source;
      const raw = latestOf(src);
      const [f, c, r] = alt ? [alt.floor, alt.cut, alt.ref] : [a.floor, a.cut, a.ref];
      return { chave: a.key, rotulo: a.label, valor_bruto: raw, unidade: "", nota: raw === null || !src ? null : anchorScore(raw, f, c, r) };
    });
  }, [responses, AXES, useAlt]);

  const chart = (data: { date: string; v: number }[], max: number, label: string) => (
    <div className="h-40">
      <p className="text-xs font-semibold text-muted-foreground">{label}</p>
      <ResponsiveContainer width="100%" height="90%">
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" className="stroke-border" />
          <XAxis dataKey="date" tick={{ fontSize: 10 }} />
          <YAxis domain={[0, max]} tick={{ fontSize: 10 }} width={30} />
          <Tooltip />
          {sessionMarks.map((m, i) => <ReferenceLine key={m.date + i} x={m.date} stroke="var(--primary)" strokeDasharray="4 2" label={{ value: m.code, position: "top", fontSize: 10 }} />)}
          {therapyStart && <ReferenceLine x={therapyStart} stroke="var(--muted-foreground)" strokeDasharray="2 2" />}
          <Line type="monotone" dataKey="v" stroke="var(--primary)" strokeWidth={2} dot />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );

  return (
    <div className="mt-5 rounded-xl border border-border p-4">
      <h3 className="text-sm font-semibold text-primary">Evolução e resposta</h3>
      {isDoc && (
        <div className="mt-2 space-y-1 text-sm">
          <p>
            Status: <strong>{evalr.status === "respondedor" ? "Respondedor" : evalr.status === "nao_respondedor" ? "Não respondedor" : "Ainda sem dados suficientes"}</strong>
            {evalr.nrsDropPct !== null ? ` · dor ${evalr.nrsDropPct >= 0 ? "−" : "+"}${Math.abs(evalr.nrsDropPct)}%` : ""}
            {evalr.odiDrop !== null && !useAlt ? ` · ${region === "lombar" ? "Roland-Morris" : "NDI"} ${evalr.odiDrop >= 0 ? "−" : "+"}${Math.abs(evalr.odiDrop)} pts` : ""}
          </p>
          {evalr.cards.map((c) => <p key={c.text} className={`rounded-md px-2 py-1 ${TONE[c.tone]}`}>{c.text}</p>)}
        </div>
      )}
      <div className="mt-3 grid gap-4 md:grid-cols-2">
        <Hexagono eixos={eixos} cor="var(--group-spine)" vazio="não avaliado" zona="Zona de atenção" data_atual={new Date().toISOString()} />
        <div className="space-y-2">
          {chart(nrs, 10, "Dor média (NRS 0–10)")}
          {chart(odi, funcMax, funcLabel)}
        </div>
      </div>
      {legacy.map((l) => (
        <p key={l.n} className={`mt-2 rounded-md px-2 py-1 text-xs ${TONE.soon}`}>
          {l.n}: {l.rows.map((x) => `${x.v} (${formatDate(x.date)})`).join(", ")} — {INSTRUMENT_CHANGED}; não comparado com o instrumento atual.
        </p>
      ))}
      <p className="mt-2 text-[11px] text-muted-foreground">Âncoras do hexágono marcadas "revisar". {region === "cervical" ? "Força do pescoço e ombros: não avaliado até haver referência do módulo cervical." : "Força do tronco: não avaliado (força opcional na dor lombar)."} Linhas tracejadas = sessões de cada degrau.</p>
    </div>
  );
}
