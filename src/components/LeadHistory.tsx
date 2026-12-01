import { useState } from "react";
import { MessageSquarePlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { AuthorBadge } from "@/components/AuthorBadge";
import { useAddFollowUp, useLeadFollowUps } from "@/lib/data";

/** Histórico de interações de um lead: o que a equipe escreveu e o que a IA gerou. */
export function LeadHistory({ leadId }: { leadId: string }) {
  const { data: items = [] } = useLeadFollowUps(leadId);
  const addFollowUp = useAddFollowUp();
  const [channel, setChannel] = useState("whatsapp");
  const [note, setNote] = useState("");

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!note.trim()) return;
    try {
      await addFollowUp.mutateAsync({
        lead_id: leadId,
        channel,
        summary: note.trim(),
        author: "humano",
      });
      setNote("");
      toast.success("Interação registrada no histórico.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível registrar.");
    }
  }

  return (
    <div className="space-y-3">
      <h3 className="font-display text-sm font-bold text-primary">Histórico de interações</h3>

      <form onSubmit={submit} className="space-y-2 rounded-xl border border-border bg-card p-3">
        <Select value={channel} onValueChange={setChannel}>
          <SelectTrigger><SelectValue /></SelectTrigger>
          <SelectContent>
            <SelectItem value="whatsapp">WhatsApp</SelectItem>
            <SelectItem value="ligacao">Ligação</SelectItem>
            <SelectItem value="presencial">Presencial</SelectItem>
            <SelectItem value="email">E-mail</SelectItem>
          </SelectContent>
        </Select>
        <Textarea
          rows={2}
          placeholder="O que foi conversado com este lead"
          value={note}
          onChange={(e) => setNote(e.target.value)}
        />
        <Button type="submit" size="sm" variant="outline" className="w-full" disabled={addFollowUp.isPending}>
          <MessageSquarePlus className="size-4" /> Registrar interação
        </Button>
      </form>

      <ul className="max-h-64 space-y-2 overflow-y-auto">
        {items.map((f) => (
          <li key={f.id} className="rounded-lg border border-border bg-card p-3">
            <p className="flex flex-wrap items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              <AuthorBadge author={f.author} />
              {f.channel} · {new Date(f.created_at).toLocaleString("pt-BR")}
            </p>
            <p className="mt-1 whitespace-pre-wrap text-sm">{f.summary}</p>
          </li>
        ))}
        {items.length === 0 ? (
          <li className="text-sm text-muted-foreground">Nenhuma interação registrada ainda.</li>
        ) : null}
      </ul>
    </div>
  );
}
