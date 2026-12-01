import { useEffect, useMemo, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CalendarDays, Link2, Pill, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { whatsappLink } from "@/lib/screening";
import {
  MED_CLASSES,
  baselineStatus,
  classifyFrequency,
  mohFromDiary,
  mohFromSelfReport,
  monthlyMetrics,
  headacheResponse,
  headacheHexagon,
  midasGrade,
  worseningAlert,
  HEADACHE_REEVAL,
  PATTERN_CHANGE_QUESTION,
  type DiaryEntry,
  type HeadacheMed,
} from "@/lib/headache";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Hexagono } from "@/components/Hexagono";

type P = {
  id: string;
  full_name: string;
  whatsapp?: string | null;
  phone?: string | null;
  headache_phenotypes?: string[] | null;
  headache_meds?: Json | null;
  headache_diary_time?: string | null;
  headache_diary_token?: string | null;
  headache_baseline_waived?: boolean | null;
};

const TASK_TITLE = "Revisar uso de medicação";

export function HeadacheDiaryPanel({ patient, isDoc, midas = null, promisSono = null, phq9 = null, bni = null }: {
  patient: P; isDoc: boolean; midas?: number | null; promisSono?: number | null; phq9?: number | null; bni?: number | null;
}) {
  const qc = useQueryClient();
  const [meds, setMeds] = useState<HeadacheMed[]>(() => (patient.headache_meds as unknown as HeadacheMed[]) ?? []);
  const [hora, setHora] = useState(patient.headache_diary_time ?? "21:00");
  const refresh = () => qc.invalidateQueries();

  const { data: entries = [] } = useQuery({
    queryKey: ["headache_diary", patient.id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("headache_diary_entries")
        .select("entry_date, had_pain, attacks")
        .eq("patient_id", patient.id)
        .order("entry_date");
      if (error) throw error;
      return (data ?? []) as unknown as DiaryEntry[];
    },
  });

  const fen = patient.headache_phenotypes ?? [];
  const metrics = useMemo(() => monthlyMetrics(entries, meds), [entries, meds]);
  const freq = classifyFrequency(metrics);
  const base = baselineStatus(entries, fen, !!patient.headache_baseline_waived);
  const mohD0 = mohFromSelfReport(meds);
  const mohDiario = mohFromDiary(metrics);
  const moh = mohDiario.length ? mohDiario : mohD0;

  // Alerta ao médico + card "Revisar uso de medicação" (uma vez, enquanto houver tarefa aberta).
  const criado = useRef(false);
  useEffect(() => {
    if (!moh.length || criado.current) return;
    criado.current = true;
    (async () => {
      const { data: aberta } = await supabase
        .from("tasks").select("id").eq("patient_id", patient.id).eq("title", TASK_TITLE)
        .in("status", ["pendente", "em_andamento", "aguardando_externo"]).limit(1);
      if (aberta?.length) return;
      const due = new Date(Date.now() + 2 * 86400_000).toISOString().slice(0, 10);
      await supabase.from("tasks").insert({
        patient_id: patient.id, title: TASK_TITLE, details: `Risco de cefaleia por uso excessivo de medicação: ${moh.join("; ")}.`,
        type: "acompanhamento", priority: "alta", status: "pendente", due_date: due, needs_doctor_review: true,
      });
      await supabase.from("follow_ups").insert({
        patient_id: patient.id, channel: "sistema", summary: `Alerta ao médico: risco de uso excessivo de medicação (${moh.join("; ")}).`,
      });
      refresh();
    })();
  }, [moh.join("|")]); // eslint-disable-line react-hooks/exhaustive-deps

  const salvar = async (patch: import("@/integrations/supabase/types").TablesUpdate<"patients">) => {
    const { error } = await supabase.from("patients").update(patch).eq("id", patient.id);
    if (error) toast.error(error.message); else { toast.success("Salvo"); refresh(); }
  };

  const gerarLink = async () => {
    const token = patient.headache_diary_token ?? crypto.randomUUID();
    if (!patient.headache_diary_token) await salvar({ headache_diary_token: token });
    return `${window.location.origin}/cefaleia/${token}`;
  };
  const enviarWhats = async (lembrete: boolean) => {
    const url = await gerarLink();
    const nome = patient.full_name.split(" ")[0];
    const msg = lembrete
      ? `Bom dia, ${nome}! Ontem ficou sem registro no diário. Teve dor de cabeça ou dor na face? Responda aqui: ${url}`
      : `Boa noite, ${nome}! Teve dor de cabeça ou dor na face hoje? Registre aqui (menos de 1 minuto): ${url}`;
    window.open(whatsappLink(patient.whatsapp ?? patient.phone, msg), "_blank");
  };

  const ult = metrics[metrics.length - 1];
  const resp = headacheResponse(fen, metrics, entries, bni);
  const piora = worseningAlert(metrics);
  const hex = headacheHexagon(ult, midas, promisSono, phq9);
  const hexBase = metrics.length > 1 ? headacheHexagon(metrics.find((m) => !m.dado_insuficiente), null, null, null) : null;

  return (
    <div className="mt-4 space-y-4 border-t border-border pt-4">
      {moh.length > 0 && (
        <div className="rounded-lg bg-status-late-soft px-3 py-2 text-xs text-status-late">
          <p className="flex items-center gap-1 font-semibold"><AlertTriangle className="h-4 w-4" /> {TASK_TITLE}</p>
          <p>Risco de cefaleia por uso excessivo de medicação ({mohDiario.length ? "diário, > 3 meses" : "autorrelato D0, > 3 meses"}): {moh.join("; ")}.</p>
        </div>
      )}

      {piora && <div className="rounded-lg bg-status-late-soft px-3 py-2 text-xs text-status-late"><strong>Alerta de piora:</strong> {piora}.</div>}
      {/* 2.4 Medicação de crise */}
      <div>
        <h4 className="mb-2 flex items-center gap-1 text-sm font-semibold text-primary"><Pill className="h-4 w-4" /> Medicação de crise (autorrelato D0)</h4>
        <div className="space-y-2">
          {meds.map((m, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_80px_80px_32px] items-center gap-2 text-xs">
              <Input value={m.name} placeholder="Nome" onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
              <select className="h-9 rounded-md border border-input bg-background px-2" value={m.classe}
                onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, classe: e.target.value as HeadacheMed["classe"] } : x))}>
                {MED_CLASSES.map((c) => <option key={c}>{c}</option>)}
              </select>
              <Input type="number" min={0} max={31} placeholder="dias/mês" value={m.dias_mes ?? ""}
                onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, dias_mes: e.target.value === "" ? null : Number(e.target.value) } : x))} />
              <Input type="number" min={0} placeholder="há meses" value={m.meses ?? ""}
                onChange={(e) => setMeds(meds.map((x, j) => j === i ? { ...x, meses: e.target.value === "" ? null : Number(e.target.value) } : x))} />
              <Button variant="ghost" size="icon" onClick={() => setMeds(meds.filter((_, j) => j !== i))}><Trash2 className="h-4 w-4" /></Button>
            </div>
          ))}
        </div>
        <div className="mt-2 flex gap-2">
          <Button size="sm" variant="outline" onClick={() => setMeds([...meds, { name: "", classe: "analgésico simples", dias_mes: null, meses: null }])}>
            <Plus className="h-4 w-4" /> Medicação
          </Button>
          <Button size="sm" onClick={() => salvar({ headache_meds: meds.filter((m) => m.name.trim()) as unknown as Json })}>Salvar medicações</Button>
        </div>
      </div>

      {/* 3. Diário */}
      <div>
        <h4 className="mb-2 flex items-center gap-1 text-sm font-semibold text-primary"><CalendarDays className="h-4 w-4" /> Diário de cefaleia</h4>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <label className="flex items-center gap-1">Horário do paciente
            <Input type="time" className="h-8 w-28" value={hora} onChange={(e) => setHora(e.target.value)} onBlur={() => hora !== patient.headache_diary_time && salvar({ headache_diary_time: hora })} />
          </label>
          <Button size="sm" onClick={() => enviarWhats(false)}>Enviar pergunta do dia (WhatsApp)</Button>
          <Button size="sm" variant="outline" onClick={() => enviarWhats(true)}>Lembrete 10h (dia sem resposta)</Button>
          <Button size="sm" variant="ghost" onClick={async () => { await navigator.clipboard.writeText(await gerarLink()); toast.success("Link copiado"); }}>
            <Link2 className="h-4 w-4" /> Copiar link
          </Button>
        </div>
        <p className="mt-1 text-xs text-muted-foreground">
          O WhatsApp é aberto manualmente pela equipe (sem envio automático). Dia sem registro conta como "sem dado", nunca como dia sem dor.
        </p>

        <p className="mt-2 text-xs">
          Linha de base: <strong>{Math.min(base.dias, 30)}/30 dias</strong>
          {base.waived ? " — dispensada pelo médico" : base.completa ? " — completa" : ""}
          {isDoc && base.dispensavel && !base.completa && (
            <Button size="sm" variant="link" onClick={() => salvar({ headache_baseline_waived: true })}>Dispensar (trigêmeo/salvas ativa)</Button>
          )}
          {" · "}Classificação: <strong>{freq}</strong>
        </p>

        {ult && <ResumoMes metrics={metrics} />}
        {metrics.length > 0 && (
          <div className="mt-2 overflow-x-auto">
            <table className="w-full text-xs">
              <thead className="text-muted-foreground">
                <tr>{["Mês", "Cefaleia", "Forte ≥7", "Incapac.", "Medicação", "Intens. média", "Livres", "Sem dado", "Resposta"].map((h) => <th key={h} className="px-1 text-left font-medium">{h}</th>)}</tr>
              </thead>
              <tbody>
                {metrics.slice(-6).map((m) => (
                  <tr key={m.mes} className="border-t border-border">
                    <td className="px-1">{m.mes.split("-").reverse().join("/")}</td>
                    <td className="px-1">{m.dias_cefaleia}</td>
                    <td className="px-1">{m.dias_crise_forte}</td>
                    <td className="px-1">{m.dias_incapacitantes}</td>
                    <td className="px-1" title={Object.entries(m.dias_medicacao_por_classe).map(([k, v]) => `${k}: ${v}`).join(", ")}>{m.dias_medicacao_crise}</td>
                    <td className="px-1">{m.intensidade_media ?? "—"}</td>
                    <td className="px-1">{m.dias_livres}</td>
                    <td className="px-1">{m.dias_sem_dado}</td>
                    <td className={`px-1 ${m.dado_insuficiente ? "text-status-late" : ""}`}>{m.taxa_resposta_diario}%{m.dado_insuficiente ? " — dado insuficiente" : ""}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            {ult?.dado_insuficiente && <p className="mt-1 text-xs text-status-late">Resposta abaixo de 70%: resposta ao tratamento não é calculada neste mês.</p>}
          </div>
        )}
        {metrics.length > 0 && (
          <div className="mt-4 space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              {metrics[0] && <Calendario titulo={`Linha de base (${metrics[0].mes.split("-").reverse().join("/")})`} mes={metrics[0].mes} entries={entries} />}
              {ult && ult !== metrics[0] && <Calendario titulo={`Mês atual (${ult.mes.split("-").reverse().join("/")})`} mes={ult.mes} entries={entries} />}
            </div>
            <Barras titulo="Dias de cefaleia por mês" vals={metrics.slice(-12).map((m) => [m.mes, m.dias_cefaleia])} cls="bg-status-late" />
            <Barras titulo="Intensidade média por mês (0–10)" vals={metrics.slice(-12).map((m) => [m.mes, m.intensidade_media ?? 0])} cls="bg-status-soon" />
            <Barras titulo="Dias de medicação de crise por mês" vals={metrics.slice(-12).map((m) => [m.mes, m.dias_medicacao_crise])} cls="bg-primary" />
            <div className="rounded-lg border border-border p-3 text-xs">
              <p><strong>Resposta:</strong> {resp.resposta}{resp.queda_pct != null ? ` (queda de ${resp.queda_pct}%)` : ""} — {resp.detalhe}</p>
              {midas != null && <p>MIDAS: {midas} (grau {midasGrade(midas)})</p>}
              {resp.resposta === "não respondedor" && <p className="mt-1 font-semibold text-status-late">Voltar para revisão médica.</p>}
              {resp.resposta === "parcial" && <p className="mt-1 text-status-soon">Parcial: médico decide "Manter" ou "Ajustar pacote" (mudança de pacote exige confirmação médica).</p>}
            </div>
            <Hexagono eixos={hex} anterior={hexBase} data_atual={`${ult?.mes ?? ""}-01`} data_anterior={hexBase ? `${metrics[0]!.mes}-01` : null} tamanho={240} />
            <p className="text-[11px] text-muted-foreground">Âncoras do hexágono marcadas "revisar".</p>
          </div>
        )}
        <div className="mt-3 rounded-lg bg-muted/40 p-3 text-xs">
          <p className="font-semibold">Reavaliações</p>
          {HEADACHE_REEVAL.map((r) => <p key={r.mes}>Mês {r.mes}: {r.itens.join(" + ")}</p>)}
          <p className="mt-1">Em toda reavaliação perguntar: "{PATTERN_CHANGE_QUESTION}" — "sim" é nova bandeira vermelha.</p>
        </div>
      </div>
    </div>
  );
}

const corDia = (e: DiaryEntry | undefined) => {
  if (!e) return "border border-dashed border-muted-foreground/50";
  if (!e.had_pain) return "bg-muted";
  const m = Math.max(0, ...e.attacks.map((a) => a.intensidade ?? 0));
  return m >= 7 ? "bg-status-late text-primary-foreground" : m >= 4 ? "bg-status-soon text-primary-foreground" : m >= 1 ? "bg-status-soon-soft" : "bg-muted";
};

function Calendario({ titulo, mes, entries }: { titulo: string; mes: string; entries: DiaryEntry[] }) {
  const [y, m] = mes.split("-").map(Number) as [number, number];
  const dias = new Date(y, m, 0).getDate();
  const off = new Date(y, m - 1, 1).getDay();
  const by = new Map(entries.map((e) => [e.entry_date, e]));
  return (
    <div>
      <p className="mb-1 text-xs font-semibold">{titulo}</p>
      <div className="grid grid-cols-7 gap-1 text-[10px]">
        {["D", "S", "T", "Q", "Q", "S", "S"].map((d, i) => <span key={i} className="text-center text-muted-foreground">{d}</span>)}
        {Array.from({ length: off }).map((_, i) => <span key={`o${i}`} />)}
        {Array.from({ length: dias }).map((_, i) => {
          const k = `${mes}-${String(i + 1).padStart(2, "0")}`;
          const e = by.get(k);
          const med = e?.attacks.some((a) => a.remedios?.length);
          return (
            <span key={k} className={`relative flex h-7 items-center justify-center rounded ${corDia(e)}`} title={e ? (e.had_pain ? "com dor" : "sem dor") : "sem dado"}>
              {i + 1}{med && <span className="absolute right-0.5 top-0 text-[8px]">💊</span>}
            </span>
          );
        })}
      </div>
      <p className="mt-1 text-[10px] text-muted-foreground">cinza: sem dor · amarelo 1–3 · laranja 4–6 · vermelho 7–10 · tracejado: sem dado · 💊 medicação</p>
    </div>
  );
}

/** Resumo do mês atual comparado ao mês anterior e à média dos 3 meses anteriores. Sem dado = "—", nunca zero. */
function ResumoMes({ metrics }: { metrics: ReturnType<typeof monthlyMetrics> }) {
  const cur = metrics.at(-1)!;
  const prev = metrics.at(-2) ?? null;
  const tres = metrics.slice(-4, -1);
  const avg = (f: (m: (typeof metrics)[number]) => number | null) => {
    const v = tres.map(f).filter((x): x is number => x != null);
    return v.length ? Math.round((v.reduce((a, b) => a + b, 0) / v.length) * 10) / 10 : null;
  };
  const somaInt = (m: (typeof metrics)[number]) => (m.intensidade_media == null ? null : Math.round(m.intensidade_media * m.dias_cefaleia * 10) / 10);
  const linhas: [string, (m: (typeof metrics)[number]) => number | null][] = [
    ["Dias com dor de cabeça", (m) => m.dias_cefaleia],
    ["Dias sem dor", (m) => m.dias_livres],
    ["Intensidade média (0–10)", (m) => m.intensidade_media],
    ["Soma das intensidades", somaInt],
    ["Dias com crise forte (≥7)", (m) => m.dias_crise_forte],
  ];
  const diff = (a: number | null, b: number | null) => {
    if (a == null || b == null) return "—";
    const d = Math.round((a - b) * 10) / 10;
    return d === 0 ? "=" : d > 0 ? `+${d}` : `${d}`;
  };
  const fmt = (v: number | null) => (v == null ? "—" : String(v));
  const mes = (k: string) => k.split("-").reverse().join("/");
  return (
    <div className="mt-3 rounded-lg border border-border bg-background p-3">
      <p className="text-xs font-semibold text-primary">Resumo do mês {mes(cur.mes)} e comparação com os meses anteriores</p>
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-xs">
          <thead className="text-muted-foreground">
            <tr>
              <th className="px-1 text-left font-medium"></th>
              <th className="px-1 text-left font-medium">{mes(cur.mes)}</th>
              <th className="px-1 text-left font-medium">{prev ? mes(prev.mes) : "Mês anterior"}</th>
              <th className="px-1 text-left font-medium">Diferença</th>
              <th className="px-1 text-left font-medium">Média 3 meses anteriores</th>
            </tr>
          </thead>
          <tbody>
            {linhas.map(([rot, f]) => (
              <tr key={rot} className="border-t border-border">
                <td className="px-1">{rot}</td>
                <td className="px-1 font-semibold">{fmt(f(cur))}</td>
                <td className="px-1">{prev ? fmt(f(prev)) : "—"}</td>
                <td className="px-1">{prev ? diff(f(cur), f(prev)) : "—"}</td>
                <td className="px-1">{fmt(avg(f))}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">
        Mês atual ainda em andamento ({cur.dias_respondidos} de {cur.dias_periodo} dias respondidos). Dia sem resposta não conta como dia sem dor.
      </p>
    </div>
  );
}

function Barras({ titulo, vals, cls }: { titulo: string; vals: [string, number][]; cls: string }) {
  const max = Math.max(1, ...vals.map((v) => v[1]));
  return (
    <div>
      <p className="mb-1 text-xs font-semibold">{titulo}</p>
      <div className="flex h-24 items-end gap-1">
        {vals.map(([k, v]) => (
          <div key={k} className="flex flex-1 flex-col items-center gap-0.5 text-[10px]">
            <span>{v}</span>
            <div className={`w-full rounded-t ${cls}`} style={{ height: `${(v / max) * 64}px` }} />
            <span className="text-muted-foreground">{k.slice(5)}/{k.slice(2, 4)}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
