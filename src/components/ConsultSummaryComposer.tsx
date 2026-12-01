import { useEffect, useState } from "react";
import { Copy, MessageCircle, Sparkles, Star } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { generateConsultMessage } from "@/lib/consult-summary.functions";
import { supabase } from "@/integrations/supabase/client";
import { useAddFollowUp, useTeam, type Patient, type Task } from "@/lib/data";
import { formatDate } from "@/lib/domain";

const REVIEW_LINK_KEY = "avante.google-review-link";
const CLINIC_KEY = "avante.clinic-name";

/** Monta o link do WhatsApp com o número em formato internacional. */
function whatsappLink(raw: string | null | undefined, text: string) {
  const digits = (raw ?? "").replace(/\D/g, "");
  if (!digits) return null;
  const withCountry = digits.length <= 11 ? `55${digits}` : digits;
  return `https://wa.me/${withCountry}?text=${encodeURIComponent(text)}`;
}

export function ConsultSummaryComposer({ patient, tasks }: { patient: Patient; tasks: Task[] }) {
  const [history, setHistory] = useState(patient.consult_transcript ?? "");
  const [reasoning, setReasoning] = useState(patient.consult_reasoning ?? "");

  async function saveNotes() {
    const { error } = await supabase
      .from("patients")
      .update({ consult_transcript: history.trim() || null, consult_reasoning: reasoning.trim() || null })
      .eq("id", patient.id);
    if (error) toast.error("Não foi possível salvar a consulta", { description: error.message });
  }

  const [tone, setTone] = useState<"acolhedor" | "objetivo" | "motivacional">("acolhedor");
  const [askReview, setAskReview] = useState(false);
  const [reviewLink, setReviewLink] = useState("");
  const [clinicName, setClinicName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const addFollowUp = useAddFollowUp();
  const { data: team = [] } = useTeam();

  useEffect(() => {
    setReviewLink(localStorage.getItem(REVIEW_LINK_KEY) ?? "");
    setClinicName(localStorage.getItem(CLINIC_KEY) ?? "");
  }, []);

  const openTasks = tasks.filter((t) => t.status !== "concluida" && t.status !== "cancelada");
  const decisions = openTasks
    .map((t) => `- ${t.title}${t.due_date ? ` (prazo ${formatDate(t.due_date)})` : ""}${t.assignee_label ? ` — ${t.assignee_label}` : ""}`)
    .join("\n");

  /** Primeira ação em aberto do plano, ordenada pelo prazo mais próximo. */
  const nextTask = [...openTasks]
    .sort((a, b) => (a.due_date ?? "9999-12-31").localeCompare(b.due_date ?? "9999-12-31"))[0];

  const ownerName = team.find((m) => m.id === patient.owner_id)?.full_name ?? null;

  /** Próximo passo já com prazo e responsável, vindo do plano de cuidados ou da 1ª ação do painel. */
  const nextStepText = (() => {
    const title = patient.next_step ?? nextTask?.title ?? "";
    if (!title) return "";
    const due = patient.next_step ? patient.next_step_due : (nextTask?.due_date ?? null);
    const who = patient.next_step ? ownerName : (nextTask?.assignee_label ?? ownerName);
    return [
      title,
      due ? `prazo ${formatDate(due)}` : null,
      who ? `responsável ${who}` : null,
    ]
      .filter(Boolean)
      .join(" — ");
  })();

  async function generate() {
    if (!history.trim() && openTasks.length === 0) {
      toast.error("Cole a história da consulta antes de gerar.");
      return;
    }
    setLoading(true);
    try {
      await saveNotes();
      localStorage.setItem(REVIEW_LINK_KEY, reviewLink);
      localStorage.setItem(CLINIC_KEY, clinicName);
      const res = await generateConsultMessage({
        data: {
          patientName: patient.full_name,
          doctorName: patient.doctor_name ?? "",
          consultDate: formatDate(patient.consult_date) ?? "",
          history: history.trim(),
          reasoning: reasoning.trim(),
          decisions,

          nextStep: nextStepText,
          clinicName,
          tone,
          askReview,
          reviewLink: askReview ? reviewLink.trim() : "",
        },
      });
      setMessage(res.message);
      toast.success("Mensagem gerada. Revise antes de enviar.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível gerar a mensagem.");
    } finally {
      setLoading(false);
    }
  }

  async function register(channel: string) {
    await addFollowUp.mutateAsync({
      patient_id: patient.id,
      channel,
      summary: `Resumo da consulta enviado ao paciente${askReview ? " (com convite de avaliação no Google)" : ""}: ${message.slice(0, 400)}`,
    });
  }

  async function send() {
    const link = whatsappLink(patient.whatsapp ?? patient.phone, message);
    if (!link) {
      toast.error("Cadastre o WhatsApp do paciente para enviar.");
      return;
    }
    window.open(link, "_blank", "noopener");
    await register("whatsapp");
    toast.success("WhatsApp aberto e envio registrado no histórico.");
  }

  async function copy() {
    await navigator.clipboard.writeText(message);
    await register("outro");
    toast.success("Mensagem copiada e registrada no histórico.");
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-lg font-bold text-primary">Resumo da consulta para o paciente</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Cole a história da consulta e o seu raciocínio. A IA explica ao paciente, de forma técnica e empática, o que foi
        encontrado, por que você pensa assim e o que será feito.
      </p>

      <Label className="mt-3 block text-xs">Consulta gravada (cole aqui o texto do Voa) — fica salva na ficha</Label>
      <Textarea
        className="mt-1 min-h-32"
        placeholder="Cole a história, o exame físico e os achados da consulta..."
        value={history}
        onChange={(e) => setHistory(e.target.value)}
        onBlur={saveNotes}
      />

      <Label className="mt-3 block text-xs">Seu raciocínio clínico (por que você chegou a esta conclusão)</Label>
      <Textarea
        className="mt-1 min-h-24"
        placeholder="Ex.: dor de origem facetária lombar, confirmada pelo padrão de irradiação e piora à extensão; proposta de bloqueio diagnóstico antes da radiofrequência..."
        value={reasoning}
        onChange={(e) => setReasoning(e.target.value)}
        onBlur={saveNotes}
      />


      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <div>
          <Label className="text-xs">Tom da mensagem</Label>
          <Select value={tone} onValueChange={(v) => setTone(v as typeof tone)}>
            <SelectTrigger className="mt-1"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="acolhedor">Acolhedor</SelectItem>
              <SelectItem value="objetivo">Objetivo</SelectItem>
              <SelectItem value="motivacional">Motivacional</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div>
          <Label className="text-xs">Nome da clínica (opcional)</Label>
          <Input className="mt-1" value={clinicName} onChange={(e) => setClinicName(e.target.value)} placeholder="Clínica Avante" />
        </div>
      </div>

      <div className="mt-3 rounded-lg border border-border p-3">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="ask-review" className="flex items-center gap-2 text-sm">
            <Star className="size-4 text-status-soon" /> Pedir avaliação no Google Meu Negócio
          </Label>
          <Switch id="ask-review" checked={askReview} onCheckedChange={setAskReview} />
        </div>
        {askReview ? (
          <Input
            className="mt-3"
            value={reviewLink}
            onChange={(e) => setReviewLink(e.target.value)}
            placeholder="Link de avaliação do Google (https://g.page/r/...)"
          />
        ) : null}
      </div>

      {openTasks.length > 0 ? (
        <p className="mt-3 text-xs text-muted-foreground">
          {openTasks.length} ação(ões) do plano serão incluídas como “o que combinamos”.
        </p>
      ) : null}

      <p className="mt-1 text-xs text-muted-foreground">
        {nextStepText
          ? `Próximo passo que entrará na mensagem: ${nextStepText}.`
          : "Sem próximo passo definido: defina o próximo passo, o prazo e o responsável para a mensagem sair com data."}
      </p>

      <Button className="mt-3" onClick={generate} disabled={loading}>
        <Sparkles className="size-4" /> {loading ? "Gerando..." : "Gerar mensagem"}
      </Button>

      {message ? (
        <div className="mt-4">
          <Label className="text-xs">Mensagem (edite antes de enviar)</Label>
          <Textarea className="mt-1 min-h-48" value={message} onChange={(e) => setMessage(e.target.value)} />
          <div className="mt-3 flex flex-wrap gap-2">
            <Button onClick={send}>
              <MessageCircle className="size-4" /> Enviar no WhatsApp
            </Button>
            <Button variant="outline" onClick={copy}>
              <Copy className="size-4" /> Copiar
            </Button>
          </div>
        </div>
      ) : null}
    </section>
  );
}
