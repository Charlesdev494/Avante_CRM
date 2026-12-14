import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ClipboardCheck, Copy, ExternalLink, RefreshCw, Send } from "lucide-react";
import { toast } from "sonner";
import {
  AVANTE_Q_DAYS,
  AVANTE_Q_TYPES,
  avanteQShort,
  avanteScoreInterpretation,
  avanteScoreText,
} from "@/lib/avante-questionario";
import {
  aplicarAvanteQuestionario,
  sincronizarAvanteQuestionario,
} from "@/lib/avante-questionario.functions";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const PADRAO = ["eva", "pain_map"];

/**
 * Ligação da ficha do CRM com o Avante Questionários: aplica protocolos,
 * mostra os links de resposta e a evolução dos escores (D0 → D30 → D90).
 */
export function AvanteQuestionarioPanel({
  patientId,
  canEdit,
}: {
  patientId: string;
  canEdit: boolean;
}) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);

  const sync = useQuery({
    queryKey: ["avante-questionario", patientId],
    queryFn: () => sincronizarAvanteQuestionario({ data: { patientId } }),
    staleTime: 60_000,
    retry: false,
  });

  const recarregar = async () => {
    await queryClient.invalidateQueries({ queryKey: ["avante-questionario", patientId] });
    await queryClient.invalidateQueries({ queryKey: ["questionnaires"] });
    await queryClient.invalidateQueries({ queryKey: ["tasks"] });
  };

  const dados = sync.data;
  const avaliacoes = dados?.assessments ?? [];
  const tipos = [...new Set(avaliacoes.map((a) => a.questionnaire_type))];
  const dias = [...new Set(avaliacoes.map((a) => a.day))].sort((a, b) => a - b);
  const pendentes = avaliacoes.filter((a) => !a.responded_at);

  function copiar(link: string) {
    void navigator.clipboard.writeText(link).then(
      () => toast.success("Link copiado"),
      () => toast.error("Não foi possível copiar"),
    );
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="flex items-center gap-2 font-display font-bold text-primary">
            <ClipboardCheck className="size-4" /> Avante Questionários
          </h3>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {sync.isLoading
              ? "Consultando o Avante Questionários..."
              : sync.isError
                ? "Não foi possível falar com o Avante Questionários."
                : dados?.ligado
                  ? `${avaliacoes.length - pendentes.length} de ${avaliacoes.length} avaliações respondidas. As respostas chegam sozinhas aqui.`
                  : "Paciente ainda sem protocolo no Avante Questionários."}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            variant="ghost"
            size="sm"
            aria-label="Atualizar"
            disabled={sync.isFetching}
            onClick={() => void sync.refetch().then(recarregar)}
          >
            <RefreshCw className={`size-4 ${sync.isFetching ? "animate-spin" : ""}`} />
          </Button>
          {canEdit && (
            <Button size="sm" onClick={() => setOpen(true)}>
              <Send className="size-4" /> Aplicar protocolo
            </Button>
          )}
        </div>
      </div>

      {sync.isError && (
        <p className="mt-2 text-xs text-status-late">
          {sync.error instanceof Error ? sync.error.message : "Erro desconhecido."}
        </p>
      )}

      {tipos.length > 0 && (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[420px] text-sm">
            <thead>
              <tr className="text-left text-xs text-muted-foreground">
                <th className="py-1.5 pr-3 font-medium">Instrumento</th>
                {dias.map((d) => (
                  <th key={d} className="py-1.5 pr-3 font-medium">
                    D{d}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {tipos.map((t) => (
                <tr key={t} className="border-t border-border align-top">
                  <td className="py-2 pr-3 font-medium text-foreground">{avanteQShort(t)}</td>
                  {dias.map((d) => {
                    const a = avaliacoes.find((x) => x.questionnaire_type === t && x.day === d);
                    if (!a) return <td key={d} className="py-2 pr-3 text-muted-foreground">—</td>;
                    if (a.responded_at) {
                      const interp = avanteScoreInterpretation(a.score);
                      return (
                        <td key={d} className="py-2 pr-3">
                          <span className="font-semibold text-primary">
                            {avanteScoreText(a.score)}
                          </span>
                          {interp && (
                            <span className="block max-w-[180px] text-xs text-muted-foreground">
                              {interp}
                            </span>
                          )}
                        </td>
                      );
                    }
                    return (
                      <td key={d} className="py-2 pr-3">
                        <span className="text-xs text-muted-foreground">
                          aguardando
                          {a.scheduled_date
                            ? ` · ${new Date(`${a.scheduled_date}T12:00:00`).toLocaleDateString("pt-BR")}`
                            : ""}
                        </span>
                        <span className="mt-1 flex gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            className="h-7 px-2 text-xs"
                            onClick={() => copiar(a.link)}
                          >
                            <Copy className="size-3" /> Copiar link
                          </Button>
                          <Button variant="ghost" size="sm" className="h-7 px-2" asChild>
                            <a href={a.link} target="_blank" rel="noopener noreferrer" aria-label="Abrir link">
                              <ExternalLink className="size-3" />
                            </a>
                          </Button>
                        </span>
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canEdit && (
        <AplicarDialog
          open={open}
          onOpenChange={setOpen}
          patientId={patientId}
          onDone={recarregar}
        />
      )}
    </section>
  );
}

function AplicarDialog({
  open,
  onOpenChange,
  patientId,
  onDone,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  patientId: string;
  onDone: () => Promise<void>;
}) {
  const [tipos, setTipos] = useState<string[]>(PADRAO);
  const [dias, setDias] = useState<number[]>([...AVANTE_Q_DAYS]);
  const [revisao, setRevisao] = useState(true);
  const [busy, setBusy] = useState(false);

  const toggle = <T,>(list: T[], v: T) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v];

  async function aplicar() {
    if (tipos.length === 0) {
      toast.error("Escolha ao menos um questionário.");
      return;
    }
    if (dias.length === 0) {
      toast.error("Escolha ao menos um dia.");
      return;
    }
    setBusy(true);
    try {
      const r = await aplicarAvanteQuestionario({
        data: { patientId, tipos, dias, revisaoMedica: revisao },
      });
      toast.success(
        r.criados > 0
          ? `${r.criados} questionário(s) criados. Copie os links e envie ao paciente.`
          : "Esses questionários já estavam aplicados.",
      );
      onOpenChange(false);
      await onDone();
    } catch (e) {
      toast.error("Não foi possível aplicar", {
        description: e instanceof Error ? e.message : undefined,
      });
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Aplicar no Avante Questionários</DialogTitle>
          <DialogDescription>
            O paciente é criado lá (se ainda não existir) e cada questionário ganha um link de
            resposta. Quando ele responder, o escore volta para esta ficha.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <div>
            <Label>Dias do protocolo</Label>
            <div className="mt-2 flex gap-4">
              {AVANTE_Q_DAYS.map((d) => (
                <label key={d} className="flex items-center gap-2 text-sm">
                  <Checkbox checked={dias.includes(d)} onCheckedChange={() => setDias(toggle(dias, d))} />
                  Dia {d}
                </label>
              ))}
            </div>
          </div>

          <div>
            <Label>Questionários</Label>
            <div className="mt-2 grid gap-2 sm:grid-cols-2">
              {AVANTE_Q_TYPES.map((t) => (
                <label key={t.id} className="flex items-start gap-2 text-sm">
                  <Checkbox
                    className="mt-0.5"
                    checked={tipos.includes(t.id)}
                    onCheckedChange={() => setTipos(toggle(tipos, t.id))}
                  />
                  <span>{t.name}</span>
                </label>
              ))}
            </div>
          </div>

          <label className="flex items-center gap-2 text-sm">
            <Checkbox checked={revisao} onCheckedChange={(v) => setRevisao(v === true)} />
            Criar tarefa de revisão médica quando o paciente responder
          </label>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Cancelar
          </Button>
          <Button onClick={() => void aplicar()} disabled={busy}>
            {busy ? "Aplicando..." : `Aplicar ${tipos.length * dias.length} avaliação(ões)`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
