import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { FileText, MessageCircle, Printer, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { generatePlanGuide } from "@/lib/plan-guide.functions";
import type { PackageSale, Patient, TreatmentPackage } from "@/lib/data";
import { formatPrice } from "@/lib/packages";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";

function esc(s: string) {
  return s.replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" })[c]!);
}

function toHtml(text: string) {
  const out: string[] = [];
  let inList = false;
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    if (line.startsWith("- ")) {
      if (!inList) out.push("<ul>");
      inList = true;
      out.push(`<li>${esc(line.slice(2))}</li>`);
      continue;
    }
    if (inList) out.push("</ul>");
    inList = false;
    if (!line) continue;
    if (line.startsWith("## ")) out.push(`<h2>${esc(line.slice(3))}</h2>`);
    else out.push(`<p>${esc(line)}</p>`);
  }
  if (inList) out.push("</ul>");
  return out.join("");
}

type GuideProps = {
  sale: PackageSale;
  patient: Patient | undefined;
  pkg: TreatmentPackage | undefined;
};

export function PlanGuideButton(props: GuideProps) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="sm" className="mt-3 ml-2" onClick={() => setOpen(true)}>
        <FileText className="size-4" /> {props.sale.patient_guide ? "Guia empático salvo" : "Gerar guia empático"}
      </Button>
      <PlanGuideDialog {...props} open={open} onOpenChange={setOpen} />
    </>
  );
}

export function PlanGuideDialog({
  sale,
  patient,
  pkg,
  open,
  onOpenChange: setOpen,
}: GuideProps & { open: boolean; onOpenChange: (v: boolean) => void }) {
  const [text, setText] = useState(sale.patient_guide ?? "");
  const [saving, setSaving] = useState(false);
  const qc = useQueryClient();

  async function salvar(silent = false) {
    setSaving(true);
    const { error } = await supabase
      .from("package_sales")
      .update({ patient_guide: text, patient_guide_at: new Date().toISOString() })
      .eq("id", sale.id);
    setSaving(false);
    if (error) {
      toast.error("Não foi possível salvar o guia", { description: error.message });
      return false;
    }
    qc.invalidateQueries();
    if (!silent) toast.success("Guia salvo na proposta.");
    return true;
  }
  const [busy, setBusy] = useState(false);
  const run = useServerFn(generatePlanGuide);
  const firstName = patient?.full_name?.split(" ")[0] ?? "";

  async function gerar() {
    setBusy(true);
    try {
      const ctx = [
        `Nome do paciente: ${patient?.full_name ?? "—"}`,
        `Queixa principal: ${patient?.main_condition || "não informada"}`,
        `Objetivo do paciente: ${patient?.main_goal || "não informado"}`,
        `Leitura do médico: ${patient?.decision_notes || "não escrita"}`,
        patient?.consult_reasoning ? `Raciocínio clínico do médico: ${patient.consult_reasoning}` : "",
        patient?.consult_transcript ? `Transcrição da consulta (use só o que ajuda o paciente a entender o plano):\n${patient.consult_transcript.slice(0, 5000)}` : "",
        `Plano: ${sale.package_name}`,
        pkg?.summary ? `Resumo do plano: ${pkg.summary}` : "",
        pkg?.includes ? `O que o plano contempla:\n${pkg.includes}` : "",
        pkg?.duration_weeks ? `Duração: ${pkg.duration_weeks} semanas` : "",
        pkg?.therapy_sessions ? `Terapias físicas: ${pkg.therapy_sessions}` : "",
        pkg?.revisions ? `Reavaliações no consultório: ${pkg.revisions}` : "",
        `Investimento: ${sale.price_cents ? formatPrice(sale.price_cents) : "a combinar"}`,
        `Observações/forma de pagamento: ${sale.notes || "não informada"}`,
        sale.follow_up_date ? `Próximo contato: ${formatDate(sale.follow_up_date)}` : "",
      ]
        .filter(Boolean)
        .join("\n");
      const r = await run({ data: { context: ctx } });
      setText(r.text);
    } catch (e) {
      toast.error("Não foi possível gerar o guia", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  async function imprimir() {
    await salvar(true);
    const w = window.open("", "_blank");
    if (!w) {
      toast.error("Libere as janelas pop-up para gerar o PDF.");
      return;
    }
    w.document.write(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Plano de acompanhamento — ${esc(patient?.full_name ?? "")}</title>
<style>
body{font-family:Georgia,serif;color:#1f2937;max-width:720px;margin:40px auto;padding:0 24px;line-height:1.6}
header{border-bottom:3px solid #1e3a5f;padding-bottom:12px;margin-bottom:24px}
h1{font-family:Helvetica,Arial,sans-serif;color:#1e3a5f;margin:0;font-size:24px}
.sub{color:#6b7280;font-size:13px;margin-top:4px}
h2{font-family:Helvetica,Arial,sans-serif;color:#1e3a5f;font-size:16px;margin:24px 0 6px;border-left:4px solid #1e3a5f;padding-left:8px}
li{margin:4px 0} footer{margin-top:40px;border-top:1px solid #d1d5db;padding-top:10px;font-size:12px;color:#6b7280}
@media print{body{margin:0 auto}}
</style></head><body>
<header><h1>Seu plano de acompanhamento</h1>
<div class="sub">${esc(patient?.full_name ?? "")} · ${esc(sale.package_name ?? "")} · ${new Date().toLocaleDateString("pt-BR")}</div></header>
${toHtml(text)}
<footer>Dr. Charles Oliveira — Tratamento da dor. Em caso de dúvida, fale com a nossa equipe pelo WhatsApp.</footer>
<script>window.onload=()=>window.print()</script></body></html>`);
    w.document.close();
  }

  async function whatsapp() {
    await salvar(true);
    const phone = (patient?.whatsapp || patient?.phone || "").replace(/\D/g, "");
    const plain = text.replace(/^## /gm, "*").replace(/^\*(.+)$/gm, "*$1*").replace(/^- /gm, "• ");
    const msg = `Olá, ${firstName}! Segue o guia do seu plano de acompanhamento:\n\n${plain}`;
    const num = phone ? (phone.startsWith("55") ? phone : `55${phone}`) : "";
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, "_blank");
  }

  return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Guia do plano — {patient?.full_name ?? "paciente"}</DialogTitle>
          </DialogHeader>
          <p className="text-xs text-muted-foreground">
            A IA escreve um documento explicando ao paciente o que será feito, por que e como ele
            participa. Revise e ajuste o texto antes de enviar. Nenhum custo interno aparece.
          </p>
          <Button onClick={gerar} disabled={busy}>
            <Sparkles className="size-4" />
            {busy ? "Escrevendo..." : text ? "Gerar de novo" : "Gerar guia empático"}
          </Button>
          {text ? (
            <>
              <Textarea rows={18} value={text} onChange={(e) => setText(e.target.value)} />
              <p className="text-xs text-muted-foreground">Prévia editável: ajuste o texto antes de salvar ou enviar.</p>
              <div className="flex flex-wrap gap-2">
                <Button onClick={() => salvar()} disabled={saving}>
                  {saving ? "Salvando..." : "Salvar guia"}
                </Button>
                <Button variant="outline" onClick={imprimir}>
                  <Printer className="size-4" /> Imprimir / salvar PDF
                </Button>
                <Button variant="outline" onClick={whatsapp}>
                  <MessageCircle className="size-4" /> Enviar pelo WhatsApp
                </Button>
              </div>
            </>
          ) : null}
        </DialogContent>
      </Dialog>
  );
}
