import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { approveSpineReport, generateSpineReport } from "@/lib/spine-report.functions";
import { SPINE_REPORT_LABEL, type SpineReportKind } from "@/lib/spine-report";
import { whatsappLink } from "@/lib/screening";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const STATUS: Record<string, { label: string; tone: string }> = {
  rascunho: { label: "Rascunho", tone: "bg-muted text-muted-foreground" },
  aguardando_aprovacao: { label: "Aguardando aprovação médica", tone: "bg-status-soon-soft text-status-soon" },
  liberado: { label: "Liberado (sem alertas)", tone: "bg-status-ok-soft text-status-ok" },
  aprovado: { label: "Aprovado", tone: "bg-status-ok-soft text-status-ok" },
  enviado: { label: "Enviado", tone: "bg-primary/10 text-primary" },
};

export function SpineReportsPanel({
  planId,
  patient,
  hasBlock,
  isDoc,
}: {
  planId: string;
  patient: { id: string; whatsapp?: string | null; phone?: string | null };
  hasBlock: boolean;
  isDoc: boolean;
}) {
  const qc = useQueryClient();
  const gen = useServerFn(generateSpineReport);
  const approve = useServerFn(approveSpineReport);
  const [busy, setBusy] = useState<string | null>(null);
  const [edits, setEdits] = useState<Record<string, string>>({});
  const { data: reports = [] } = useQuery({
    queryKey: ["spine_reports", planId],
    queryFn: async () => {
      const { data, error } = await supabase.from("spine_reports").select("*").eq("plan_id", planId).order("created_at", { ascending: false });
      if (error) throw error;
      return data ?? [];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["spine_reports", planId] });

  async function gerar(kind: SpineReportKind) {
    setBusy(kind);
    try {
      const r = await gen({ data: { planId, kind } });
      if (r.error) toast.info(r.error);
      else toast.success(r.needsApproval ? "Gerado — aguardando aprovação médica" : "Gerado e liberado");
      refresh();
    } catch (e) {
      toast.error("Não foi possível gerar", { description: e instanceof Error ? e.message : "" });
    } finally {
      setBusy(null);
    }
  }

  async function aprovar(id: string, text: string) {
    try {
      await approve({ data: { id, text } });
      toast.success("Relatório aprovado");
      refresh();
    } catch (e) {
      toast.error("Não foi possível aprovar", { description: e instanceof Error ? e.message : "" });
    }
  }

  async function enviar(r: { id: string; edited_md: string | null; patient_md: string | null }) {
    const text = r.edited_md ?? r.patient_md ?? "";
    const { error } = await supabase.from("spine_reports").update({ status: "enviado", sent_at: new Date().toISOString() }).eq("id", r.id);
    if (error) return void toast.error("Envio bloqueado", { description: error.message });
    window.open(whatsappLink(patient.whatsapp ?? patient.phone, text.replace(/^#+\s*/gm, "")), "_blank");
    refresh();
  }

  const kinds: SpineReportKind[] = hasBlock ? ["L1", "L2", "L3", "RM"] : ["L1", "L3", "RM"];

  return (
    <div className="mt-5 rounded-xl border border-border p-4">
      <h3 className="text-sm font-semibold text-primary">Relatórios</h3>
      <p className="text-xs text-muted-foreground">
        Números calculados pelo sistema; a IA só redige. Envio automático só com evolução positiva e sem alertas — o resto vai para a sua aprovação.
      </p>
      <div className="mt-2 flex flex-wrap gap-2">
        {kinds.map((k) => (
          <Button key={k} size="sm" variant="outline" disabled={!!busy} onClick={() => gerar(k)}>
            {busy === k ? "Gerando..." : `Gerar ${SPINE_REPORT_LABEL[k]}`}
          </Button>
        ))}
      </div>
      <ul className="mt-3 space-y-3">
        {reports.map((r) => {
          const st = STATUS[r.status] ?? STATUS["rascunho"]!;
          const text = edits[r.id] ?? r.edited_md ?? r.patient_md ?? "";
          const locked = r.status === "aprovado" || r.status === "enviado";
          return (
            <li key={r.id} className="rounded-lg border border-border p-3 text-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-semibold">{SPINE_REPORT_LABEL[r.kind as SpineReportKind]} · {formatDate(r.created_at)}</span>
                <span className={`rounded px-2 py-0.5 text-xs ${st.tone}`}>{st.label}</span>
              </div>
              {r.approval_reasons?.length ? <p className="mt-1 text-xs text-muted-foreground">Motivos: {r.approval_reasons.join("; ")}</p> : null}
              {r.approved_at && <p className="text-xs text-muted-foreground">Aprovado por {r.approved_label ?? "médico"} em {formatDate(r.approved_at)}</p>}
              {r.kind !== "RM" && (
                <Textarea className="mt-2 min-h-40 font-mono text-xs" value={text} readOnly={locked && !isDoc} onChange={(e) => setEdits((s) => ({ ...s, [r.id]: e.target.value }))} />
              )}
              {isDoc && r.doctor_summary && (
                <details className="mt-2" open={r.kind === "RM"}>
                  <summary className="cursor-pointer text-xs font-semibold text-primary">Resumo técnico (somente médico)</summary>
                  <pre className="mt-1 whitespace-pre-wrap text-xs">{r.doctor_summary}</pre>
                </details>
              )}
              <div className="mt-2 flex flex-wrap gap-2">
                {isDoc && r.kind !== "RM" && r.status !== "enviado" && (
                  <Button size="sm" onClick={() => aprovar(r.id, text)}>Aprovar</Button>
                )}
                {r.kind !== "RM" && (r.status === "aprovado" || r.status === "liberado") && (
                  <Button size="sm" variant="outline" onClick={() => enviar(r)}>Enviar por WhatsApp</Button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
