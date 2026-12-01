import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Moon, Printer, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/lib/auth";
import { usePatient } from "@/lib/data";
import { approveSleepReport, generateSleepReport } from "@/lib/sleep-report.functions";
import {
  SLEEP_CONDUTAS,
  SLEEP_REPORT_TITLES,
  type SleepPayload,
  type SleepReportKind,
} from "@/lib/sleep-report";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Hexagono, hexagonPng, hexagonSvgString } from "@/components/Hexagono";
import type { SleepAxis } from "@/lib/sleep-hexagon";

const SLEEP_COLOR = "#3730a3";

/** Eixos com rótulo do paciente (relatório) ou técnico (prontuário). */
function toAxes(ax: SleepAxis[] | null | undefined, patient: boolean) {
  return (ax ?? []).map((a) => ({ ...a, rotulo: patient ? a.rotulo_paciente : a.rotulo }));
}

function sleepHexSvg(p: SleepPayload, date: string, prevDate: string | null) {
  return hexagonSvgString({
    eixos: toAxes(p.hexagono_detalhe, true),
    anterior: p.hexagono_anterior ? toAxes(p.hexagono_anterior, true) : null,
    data_atual: date,
    data_anterior: prevDate,
    cor: SLEEP_COLOR,
    vazio: "não avaliado",
    zona: "Zona de atenção",
  });
}

function TriageBars({ bars }: { bars: NonNullable<SleepPayload["barras_triagem"]> }) {
  return (
    <div className="mt-2 space-y-2">
      {bars.map((b) => (
        <div key={b.rotulo} className="text-xs">
          <div className="flex justify-between"><span>{b.rotulo}</span><span className={b.nota < 50 ? "font-semibold text-destructive" : ""}>{b.nota}</span></div>
          <div className="relative h-2.5 rounded bg-muted">
            <div className="h-2.5 rounded" style={{ width: `${b.nota}%`, background: SLEEP_COLOR }} />
            <div className="absolute inset-y-[-3px] left-1/2 border-l-2 border-dashed border-destructive" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface SleepReport {
  id: string;
  kind: SleepReportKind;
  payload: SleepPayload;
  patient_md: string | null;
  edited_md: string | null;
  doctor_summary: string | null;
  needs_approval: boolean;
  approval_reasons: string[];
  status: "rascunho" | "aguardando_aprovacao" | "liberado" | "aprovado" | "enviado";
  approved_label: string | null;
  approved_at: string | null;
  sent_at: string | null;
  created_at: string;
}

const STATUS: Record<SleepReport["status"], string> = {
  rascunho: "Rascunho",
  aguardando_aprovacao: "Aguardando aprovação médica",
  liberado: "Liberado (sem alertas)",
  aprovado: "Aprovado",
  enviado: "Enviado",
};

const COR: Record<string, string> = { verde: "#16a34a", amarelo: "#eab308", laranja: "#f97316", vermelho: "#dc2626" };

function useSleepReports(patientId: string) {
  return useQuery({
    queryKey: ["sleep_reports", patientId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("sleep_reports" as never)
        .select("*")
        .eq("patient_id", patientId)
        .order("created_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as SleepReport[];
    },
  });
}

function esc(t: string) {
  return t.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
/** Markdown simples → HTML para a impressão. */
function mdToHtml(md: string) {
  return esc(md)
    .split("\n")
    .map((l) =>
      l.startsWith("## ") ? `<h2>${l.slice(3)}</h2>` :
      l.startsWith("# ") ? `<h1>${l.slice(2)}</h1>` :
      /^[-*] /.test(l) ? `<li>${l.slice(2)}</li>` :
      l.trim() ? `<p>${l}</p>` : "",
    )
    .join("")
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
}

function painChip(v: number | null) {
  if (v == null) return `<span class="chip" style="background:#e5e7eb">—</span>`;
  const c = v <= 4 ? "#16a34a" : v <= 6 ? "#eab308" : "#dc2626";
  return `<span class="chip" style="background:${c};color:#fff">${v}</span>`;
}

function seuSono(p: SleepPayload, date: string, prevDate: string | null) {
  if (!p.hexagono_detalhe) return "";
  const noites = (p.diario?.noites_detalhe ?? [])
    .map((n) => `<div class="n"><small>${n.tts_h ?? "—"} h</small><div class="col" style="height:${Math.min(110, ((n.tts_h ?? 0) / 10) * 110)}px;background:${(n.eficiencia ?? 0) >= 85 ? "#16a34a" : "#f97316"}"></div>${painChip(n.dor_ao_acordar)}<small>${n.data.slice(8, 10)}/${n.data.slice(5, 7)}</small></div>`)
    .join("");
  const psqi = p.psqi
    ? `<div class="card"><strong>Qualidade do sono no último mês (PSQI)</strong><br/>Resultado global: ${p.psqi.total} — ${p.psqi.total > 5 ? "qualidade ruim" : "qualidade boa"}${p.anterior?.psqi ? ` · antes ${p.anterior.psqi.antes} → agora ${p.anterior.psqi.agora}` : ""}</div>`
    : "";
  return `<h1>Seu sono</h1><p class="muted">Avaliação de ${formatDate(date)}</p>
  <div style="text-align:center">${sleepHexSvg(p, date, prevDate)}</div>
  <h2>Suas 7 noites</h2><p class="muted">Barras: horas dormidas (verde = noite bem aproveitada, laranja = abaixo de 85%). Círculo: dor ao acordar (0–10).</p>
  <div class="nights">${noites}</div>${psqi}`;
}

function bars(p: SleepPayload) {
  const items = [
    ["Distúrbio do sono (PROMIS, T)", p.isi],
    ["Risco de apneia (STOP-Bang)", p.stopbang],
    ["Prejuízo diurno (PROMIS, T)", p.epworth],
    ["Qualidade do sono (PSQI)", p.psqi],
  ] as const;
  const inst = items
    .filter(([, b]) => b)
    .map(([l, b]) => `<div class="bar"><span>${l}: ${b!.total}/${b!.max} — ${esc(b!.faixa)}</span><div class="track"><div style="width:${Math.round((b!.total / b!.max) * 100)}%;background:${COR[b!.cor]}"></div></div></div>`)
    .join("");
  let noites = "";
  if (!p.hexagono_detalhe && p.tipo === "R2" && p.diario?.noites_detalhe.length) {
    noites = `<h2>Suas 7 noites</h2><div class="nights">${p.diario.noites_detalhe
      .map((n) => `<div class="n"><div class="col" style="height:${Math.min(100, ((n.tts_h ?? 0) / 10) * 100)}px"></div><small>${n.tts_h ?? "—"} h · dor ${n.dor_ao_acordar ?? "—"}</small><small>${n.data.slice(8, 10)}/${n.data.slice(5, 7)}</small></div>`)
      .join("")}</div>`;
  }
  let evo = "";
  if (p.tipo === "R4" && p.anterior) {
    const rows = Object.entries(p.anterior)
      .map(([k, v]) => `<tr><td>${k.toUpperCase()}</td><td>${v!.antes}</td><td>${v!.agora}</td><td>${v!.delta > 0 ? "+" : ""}${v!.delta}</td></tr>`)
      .join("");
    evo = `<h2>Sua evolução</h2><table><tr><th>Instrumento</th><th>Antes</th><th>Agora</th><th>Variação</th></tr>${rows}</table>`;
  }
  return inst + noites + evo;
}

function printReport(r: SleepReport, prevDate: string | null) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<html><head><title>${SLEEP_REPORT_TITLES[r.kind]}</title><style>
body{font-family:Georgia,serif;max-width:720px;margin:24px auto;color:#1e293b;line-height:1.5}
h1{color:#1e3a5f}h2{color:#1e3a5f;font-size:16px;margin-top:18px}
.brand{font-weight:bold;letter-spacing:2px;color:#1e3a5f;border-bottom:2px solid #1e3a5f;padding-bottom:6px}
.bar{margin:6px 0;font-size:13px}.track{background:#e2e8f0;height:10px;border-radius:5px}.track div{height:10px;border-radius:5px}
.nights{display:flex;gap:10px;align-items:flex-end}.n{display:flex;flex-direction:column;align-items:center;font-size:11px}.col{width:26px;background:#1e3a5f;border-radius:3px}
table{border-collapse:collapse;font-size:13px}td,th{border:1px solid #cbd5e1;padding:4px 10px}
.foot{margin-top:24px;font-size:11px;color:#64748b}.muted{color:#64748b;font-size:12px}
.chip{display:inline-block;min-width:18px;border-radius:9px;padding:0 4px;margin:3px 0;text-align:center;font-size:11px}
.card{border:1px solid #cbd5e1;border-radius:8px;padding:8px 12px;margin:14px 0;font-size:13px}
*{-webkit-print-color-adjust:exact;print-color-adjust:exact}</style></head><body>
<div class="brand">AVANTE</div>${r.payload.hexagono_detalhe ? seuSono(r.payload, r.created_at, prevDate) : bars(r.payload)}${mdToHtml(r.edited_md ?? r.patient_md ?? "")}
${r.payload.hexagono_detalhe ? `<p class="foot">Quanto maior a área do hexágono, melhor o seu sono. A linha vermelha marca a zona que merece atenção. Respiração no sono: ${esc(r.payload.fonte_respiracao ?? "")}.</p>` : ""}
<div class="foot">${r.approved_label ? `Revisado por ${esc(r.approved_label)} em ${formatDate(r.approved_at!)}.` : ""}</div>
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

export function SleepReportsPanel({ patientId }: { patientId: string }) {
  const { data: reports = [] } = useSleepReports(patientId);
  const { data: patient } = usePatient(patientId);
  const { hasRole } = useMyRoles();
  const isDoctor = hasRole("medico") || hasRole("admin");
  const qc = useQueryClient();
  const gerar = useServerFn(generateSleepReport);
  const aprovar = useServerFn(approveSleepReport);
  const [busy, setBusy] = useState<string | null>(null);
  const [conduta, setConduta] = useState<string[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});

  const refresh = () => qc.invalidateQueries({ queryKey: ["sleep_reports", patientId] });

  async function onGenerate(kind: SleepReportKind) {
    setBusy(kind);
    try {
      const r = await gerar({ data: { patientId, kind, conduta: kind === "R3" ? conduta : [] } });
      if (r.error) {
        toast.info(r.error);
        return;
      }
      toast.success(r.needsApproval ? "Relatório gerado e enviado para aprovação médica" : "Relatório gerado e liberado para envio");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar o relatório");
    } finally {
      setBusy(null);
    }
  }

  async function onApprove(r: SleepReport) {
    try {
      await aprovar({ data: { id: r.id, text: drafts[r.id] ?? r.edited_md ?? r.patient_md ?? "" } });
      toast.success("Relatório aprovado");
      refresh();
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível aprovar");
    }
  }

  async function onSend(r: SleepReport) {
    const text = r.edited_md ?? r.patient_md ?? "";
    const phone = (patient?.whatsapp ?? patient?.phone ?? "").replace(/\D/g, "");
    const url = `https://wa.me/${phone ? (phone.startsWith("55") ? phone : "55" + phone) : ""}?text=${encodeURIComponent(text.replace(/^#+ /gm, ""))}`;
    window.open(url, "_blank");
    const { error } = await supabase
      .from("sleep_reports" as never)
      .update({ status: "enviado", sent_at: new Date().toISOString() } as never)
      .eq("id", r.id);
    if (error) toast.error(error.message);
    refresh();
  }

  async function saveDraft(r: SleepReport) {
    const { error } = await supabase
      .from("sleep_reports" as never)
      .update({ edited_md: drafts[r.id] } as never)
      .eq("id", r.id);
    if (error) toast.error(error.message);
    else toast.success("Texto salvo");
    refresh();
  }

  const fila = reports.filter((r) => r.status === "aguardando_aprovacao").length;
  const latestHex = reports.find((r) => r.payload.hexagono_detalhe);
  const prevDateOf = (r: SleepReport) =>
    r.payload.hexagono_anterior
      ? reports.find((x) => x.created_at < r.created_at && x.payload.hexagono_detalhe)?.created_at ?? null
      : null;
  const { data: force } = useQuery({
    queryKey: ["muscular_latest_hex", patientId],
    queryFn: async () => {
      const { data } = await supabase
        .from("muscular_assessments" as never)
        .select("assessed_on, hexagon_scores")
        .eq("patient_id", patientId)
        .not("hexagon_scores", "is", null)
        .order("assessed_on", { ascending: false })
        .limit(1);
      return (data?.[0] ?? null) as unknown as { assessed_on: string; hexagon_scores: SleepAxis[] } | null;
    },
  });
  const [psg, setPsg] = useState<{ iah: string; cpap: boolean; res: string } | null>(null);
  const pp = patient as unknown as { psg_iah?: number | null; cpap_adherent?: boolean; psg_iah_residual?: number | null } | undefined;
  const psgView = psg ?? {
    iah: pp?.psg_iah?.toString() ?? "",
    cpap: pp?.cpap_adherent ?? false,
    res: pp?.psg_iah_residual?.toString() ?? "",
  };
  async function savePsg() {
    const n = (v: string) => (v.trim() === "" ? null : Number(v.replace(",", ".")));
    const { error } = await supabase
      .from("patients")
      .update({ psg_iah: n(psgView.iah), cpap_adherent: psgView.cpap, psg_iah_residual: n(psgView.res) } as never)
      .eq("id", patientId);
    if (error) toast.error(error.message);
    else {
      toast.success("Polissonografia salva. Vale para os próximos relatórios.");
      setPsg(null);
      void qc.invalidateQueries({ queryKey: ["patients", patientId] });
    }
  }
  async function pngPaciente(r: SleepReport) {
    const blob = await hexagonPng(sleepHexSvg(r.payload, r.created_at, prevDateOf(r)));
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `hexagono-sono-${r.created_at.slice(0, 10)}.png`;
    a.click();
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-display text-base font-bold text-primary">
          <Moon className="size-4" /> Relatórios de sono
        </h2>
        {fila > 0 && <Badge variant="destructive">{fila} aguardando aprovação médica</Badge>}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Os escores são calculados pelo sistema; a IA só redige. Resultados normais ou leves sem
        alerta ficam liberados para envio; moderados, graves ou com alerta só saem após sua aprovação.
      </p>

      {(latestHex || force) && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          {latestHex && (
            <div className="rounded-lg border border-border p-2">
              <p className="text-xs font-semibold text-primary">Hexágono do Sono</p>
              <Hexagono
                eixos={toAxes(latestHex.payload.hexagono_detalhe, false)}
                anterior={latestHex.payload.hexagono_anterior ? toAxes(latestHex.payload.hexagono_anterior, false) : null}
                data_atual={latestHex.created_at}
                data_anterior={prevDateOf(latestHex)}
                cor={SLEEP_COLOR}
                vazio="não avaliado"
                zona="Zona de atenção"
                tamanho={260}
              />
              <p className="text-[11px] text-muted-foreground">Respiração: {latestHex.payload.fonte_respiracao}</p>
            </div>
          )}
          {force && (
            <div className="rounded-lg border border-border p-2">
              <p className="text-xs font-semibold text-primary">Hexágono da Força Funcional</p>
              <Hexagono eixos={force.hexagon_scores} data_atual={force.assessed_on} tamanho={260} />
            </div>
          )}
        </div>
      )}

      {isDoctor && (
        <div className="mt-3 grid items-end gap-2 rounded-lg border border-border p-3 sm:grid-cols-4">
          <p className="text-xs font-semibold text-primary sm:col-span-4">Polissonografia (troca o eixo Respiração do STOP-Bang para o IAH)</p>
          <label className="text-xs">IAH (eventos/h)
            <Input value={psgView.iah} inputMode="decimal" onChange={(e) => setPsg({ ...psgView, iah: e.target.value })} />
          </label>
          <label className="flex items-center gap-2 text-xs">
            <Switch checked={psgView.cpap} onCheckedChange={(v) => setPsg({ ...psgView, cpap: v })} />
            CPAP com adesão ≥ 4 h em ≥ 70% das noites
          </label>
          <label className="text-xs">IAH residual (CPAP)
            <Input value={psgView.res} inputMode="decimal" onChange={(e) => setPsg({ ...psgView, res: e.target.value })} />
          </label>
          <Button size="sm" variant="outline" disabled={!psg} onClick={() => void savePsg()}>Salvar</Button>
        </div>
      )}

      <div className="mt-3 flex flex-wrap gap-2">
        {(["R1", "R2", "R4"] as const).map((k) => (
          <Button key={k} size="sm" variant="outline" disabled={!!busy} onClick={() => onGenerate(k)}>
            {busy === k ? "Gerando..." : `${k} · ${SLEEP_REPORT_TITLES[k]}`}
          </Button>
        ))}
      </div>

      {isDoctor && (
        <div className="mt-3 rounded-lg border border-border p-3">
          <p className="text-xs font-semibold text-primary">R3 · Conduta do retorno</p>
          <div className="mt-2 grid gap-1 sm:grid-cols-2">
            {SLEEP_CONDUTAS.map((c) => (
              <label key={c.key} className="flex items-center gap-2 text-xs">
                <Checkbox
                  checked={conduta.includes(c.key)}
                  onCheckedChange={(v) =>
                    setConduta((prev) => (v ? [...prev, c.key] : prev.filter((x) => x !== c.key)))
                  }
                />
                {c.label}
              </label>
            ))}
          </div>
          <Button size="sm" className="mt-2" disabled={!!busy || !conduta.length} onClick={() => onGenerate("R3")}>
            {busy === "R3" ? "Gerando..." : "Gerar R3 · Plano de cuidado do sono"}
          </Button>
        </div>
      )}

      <div className="mt-4 space-y-3">
        {reports.map((r) => {
          const locked = r.status === "aprovado" || r.status === "enviado";
          const canSend = r.status === "aprovado" || r.status === "liberado" || r.status === "enviado";
          return (
            <details key={r.id} className="rounded-lg border border-border p-3" open={r.status === "aguardando_aprovacao"}>
              <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm">
                <strong className="text-primary">{r.kind} · {SLEEP_REPORT_TITLES[r.kind]}</strong>
                <Badge variant={r.status === "aguardando_aprovacao" ? "destructive" : "secondary"}>{STATUS[r.status]}</Badge>
                <span className="text-xs text-muted-foreground">{formatDate(r.created_at)}</span>
              </summary>

              {r.approval_reasons.length > 0 && (
                <p className="mt-2 text-xs text-destructive">Precisa de aprovação: {r.approval_reasons.join("; ")}</p>
              )}
              {r.payload.alertas.length > 0 && (
                <p className="mt-1 text-xs font-medium text-destructive">Alertas: {r.payload.alertas.join(" ")}</p>
              )}

              {r.payload.barras_triagem && <TriageBars bars={r.payload.barras_triagem} />}

              {isDoctor && r.doctor_summary && (
                <div className="mt-2 rounded-md bg-muted/50 p-2 text-xs whitespace-pre-wrap">
                  <p className="mb-1 font-semibold text-primary">Resumo técnico (só para o médico)</p>
                  {r.doctor_summary}
                </div>
              )}

              <Textarea
                className="mt-2 font-mono text-xs"
                rows={12}
                disabled={locked && !isDoctor}
                value={drafts[r.id] ?? r.edited_md ?? r.patient_md ?? ""}
                onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
              />

              <div className="mt-2 flex flex-wrap gap-2">
                {drafts[r.id] !== undefined && (!locked || isDoctor) && (
                  <Button size="sm" variant="outline" onClick={() => saveDraft(r)}>Salvar texto</Button>
                )}
                {isDoctor && r.status !== "aprovado" && r.status !== "enviado" && (
                  <Button size="sm" onClick={() => onApprove(r)}>
                    <ShieldCheck className="size-4" /> Aprovar
                  </Button>
                )}
                {canSend && (
                  <>
                    {r.payload.hexagono_detalhe && (
                      <Button size="sm" variant="outline" onClick={() => void pngPaciente(r)}>Hexágono PNG</Button>
                    )}
                    <Button size="sm" variant="outline" onClick={() => printReport(r, prevDateOf(r))}>
                      <Printer className="size-4" /> PDF
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => onSend(r)}>
                      <Send className="size-4" /> WhatsApp
                    </Button>
                  </>
                )}
              </div>
              {r.approved_label && (
                <p className="mt-1 text-[11px] text-muted-foreground">
                  Aprovado por {r.approved_label} em {formatDate(r.approved_at!)}
                  {r.sent_at ? ` · enviado em ${formatDate(r.sent_at)}` : ""}
                </p>
              )}
            </details>
          );
        })}
      </div>
    </section>
  );
}
