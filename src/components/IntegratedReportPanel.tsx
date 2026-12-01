import { useEffect, useRef, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, Printer, Send, ShieldCheck } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { generateIntegratedReport, releaseIntegratedReport } from "@/lib/integrated-report.functions";
import { useMyRoles } from "@/lib/auth";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";

interface Report {
  id: string;
  created_at: string;
  status: "aguardando_revisao" | "liberado" | "enviado";
  patient_md: string | null;
  edited_md: string | null;
  approved_label: string | null;
  approved_at: string | null;
}

const esc = (s: string) => s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
const mdToHtml = (md: string) =>
  esc(md)
    .replace(/^### (.*)$/gm, "<h3>$1</h3>")
    .replace(/^## (.*)$/gm, "<h2>$1</h2>")
    .replace(/^# (.*)$/gm, "<h1>$1</h1>")
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/^- (.*)$/gm, "• $1<br>")
    .replace(/\n\n/g, "<br><br>");

function printReport(r: Report) {
  const w = window.open("", "_blank");
  if (!w) return;
  w.document.write(`<html><head><title>Relatório AVANTE</title><style>
body{font-family:Georgia,serif;max-width:720px;margin:24px auto;color:#1e293b;line-height:1.5}
h1,h2,h3{color:#1e3a5f}.brand{font-weight:bold;letter-spacing:2px;color:#1e3a5f;border-bottom:2px solid #1e3a5f;padding-bottom:6px}
.foot{margin-top:24px;font-size:11px;color:#64748b}</style></head><body>
<div class="brand">AVANTE</div>${mdToHtml(r.edited_md ?? r.patient_md ?? "")}
<div class="foot">Revisado por ${esc(r.approved_label ?? "")} em ${formatDate(r.approved_at!)}.</div>
<script>window.onload=()=>window.print()</script></body></html>`);
  w.document.close();
}

export function IntegratedReportPanel({ patientId }: { patientId: string }) {
  const qc = useQueryClient();
  const { hasRole } = useMyRoles();
  const canRelease = hasRole("medico") || hasRole("enfermeira") || hasRole("admin");
  const gerar = useServerFn(generateIntegratedReport);
  const liberar = useServerFn(releaseIntegratedReport);
  const [state, setState] = useState<{ status: string; missing: string[] } | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const ran = useRef(false);

  const key = ["integrated_reports", patientId];
  const { data: reports = [] } = useQuery({
    queryKey: key,
    queryFn: async () =>
      ((await supabase.from("integrated_reports" as never).select("*").eq("patient_id", patientId).order("created_at", { ascending: false }))
        .data ?? []) as unknown as Report[],
  });
  const { data: patient } = useQuery({
    queryKey: ["patient-phone", patientId],
    queryFn: async () => (await supabase.from("patients").select("whatsapp, phone").eq("id", patientId).maybeSingle()).data,
  });

  // Gera sozinho sempre que houver uma nova aplicação com as três áreas completas.
  useEffect(() => {
    if (ran.current) return;
    ran.current = true;
    gerar({ data: { patientId } })
      .then((r) => {
        setState(r);
        if (r.status === "gerado") {
          toast.success("Relatório final integrado gerado — aguardando revisão");
          void qc.invalidateQueries({ queryKey: key });
        }
      })
      .catch(() => setState({ status: "erro", missing: [] }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  if (!reports.length && (!state || state.status === "nao_solicitado" || state.status === "sem_paciente")) return null;

  async function release(r: Report) {
    const text = drafts[r.id] ?? r.edited_md ?? r.patient_md ?? "";
    try {
      await liberar({ data: { id: r.id, text } });
      toast.success("Relatório liberado ao paciente");
      void qc.invalidateQueries({ queryKey: key });
    } catch (e) {
      toast.error("Não foi possível liberar", { description: e instanceof Error ? e.message : undefined });
    }
  }

  function whatsapp(r: Report) {
    const phone = (patient?.whatsapp ?? patient?.phone ?? "").replace(/\D/g, "");
    const text = (r.edited_md ?? r.patient_md ?? "").replace(/^#+ /gm, "");
    window.open(`https://wa.me/${phone ? (phone.startsWith("55") ? phone : "55" + phone) : ""}?text=${encodeURIComponent(text)}`, "_blank");
  }

  return (
    <section className="grid gap-3">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
        <FileText className="size-5" /> Relatório final integrado — função, sono e força
      </h2>
      {state?.status === "aguardando_dados" && (
        <p className="rounded-xl border border-dashed border-border p-4 text-sm text-muted-foreground">
          As três áreas foram pedidas. O relatório sai sozinho quando chegar: {state.missing.join(", ")}.
        </p>
      )}
      {reports.map((r) => (
        <article key={r.id} className="rounded-xl border border-border bg-card p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm text-muted-foreground">Gerado em {formatDate(r.created_at)}</p>
            {r.status === "aguardando_revisao" ? (
              <Badge variant="outline">Aguardando revisão da enfermeira ou do médico</Badge>
            ) : (
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="size-3" /> Liberado por {r.approved_label ?? "—"} em {formatDate(r.approved_at!)}
              </Badge>
            )}
          </div>
          {r.status === "aguardando_revisao" ? (
            <>
              <Textarea
                className="mt-3 min-h-64 font-mono text-xs"
                value={drafts[r.id] ?? r.edited_md ?? r.patient_md ?? ""}
                placeholder="A IA não redigiu o texto. Escreva aqui antes de liberar."
                disabled={!canRelease}
                onChange={(e) => setDrafts((d) => ({ ...d, [r.id]: e.target.value }))}
              />
              {canRelease ? (
                <Button className="mt-3" onClick={() => void release(r)}>
                  <ShieldCheck className="size-4" /> Revisei — liberar ao paciente
                </Button>
              ) : (
                <p className="mt-2 text-xs text-muted-foreground">Só a enfermeira ou o médico liberam este relatório.</p>
              )}
            </>
          ) : (
            <>
              <div className="mt-3 whitespace-pre-wrap text-sm">{r.edited_md ?? r.patient_md}</div>
              <div className="mt-3 flex gap-2">
                <Button size="sm" variant="outline" onClick={() => printReport(r)}>
                  <Printer className="size-4" /> PDF
                </Button>
                <Button size="sm" variant="outline" onClick={() => whatsapp(r)}>
                  <Send className="size-4" /> WhatsApp
                </Button>
              </div>
            </>
          )}
        </article>
      ))}
    </section>
  );
}
