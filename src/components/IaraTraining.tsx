import { useMemo, useState } from "react";
import { GraduationCap, Loader2, Sparkles, Trash2, Wand2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  useDeleteIaraTraining,
  useIaraTraining,
  useSaveIaraTraining,
  useSaveMessageTemplate,
} from "@/lib/data";
import {
  iaraTemplatesFromTraining,
  nextIaraQuestions,
  type ModeloGerado,
  type PerguntaIara,
} from "@/lib/iara-training.functions";

type Props = { onContexto: (texto: string) => void; unitId?: string | null };

export function IaraTraining({ onContexto, unitId = null }: Props) {
  const { data: todos = [] } = useIaraTraining();
  const treino = todos.filter((t) => (t.unit_id ?? null) === unitId);
  const salvar = useSaveIaraTraining();
  const excluir = useDeleteIaraTraining();
  const salvarModelo = useSaveMessageTemplate();

  const [perguntas, setPerguntas] = useState<PerguntaIara[]>([]);
  const [respostas, setRespostas] = useState<Record<number, string>>({});
  const [foco, setFoco] = useState("");
  const [carregando, setCarregando] = useState(false);
  const [gerando, setGerando] = useState(false);
  const [modelos, setModelos] = useState<ModeloGerado[]>([]);

  const respondidas = useMemo(
    () => treino.filter((t) => t.resposta.trim()).map((t) => ({ pergunta: t.pergunta, resposta: t.resposta })),
    [treino],
  );

  const resumo = useMemo(
    () => respondidas.map((r) => `${r.pergunta}\n${r.resposta}`).join("\n\n"),
    [respondidas],
  );

  async function proximasPerguntas() {
    setCarregando(true);
    try {
      const novas = await nextIaraQuestions({
        data: { respondidas, ...(foco.trim() ? { foco: foco.trim() } : {}) },
      });
      setPerguntas(novas);
      setRespostas({});
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui buscar as perguntas.");
    } finally {
      setCarregando(false);
    }
  }

  async function responder(indice: number) {
    const pergunta = perguntas[indice];
    const resposta = (respostas[indice] ?? "").trim();
    if (!pergunta || !resposta) return;
    await salvar.mutateAsync({
      tema: pergunta.tema,
      pergunta: pergunta.pergunta,
      resposta,
      sort_order: treino.length + indice,
      unit_id: unitId,
    });
    setPerguntas((p) => p.filter((_, i) => i !== indice));
    setRespostas((r) => {
      const { [indice]: _drop, ...resto } = r;
      return resto;
    });
    toast.success("Resposta guardada. A IARA já passa a usar isso.");
  }

  async function gerarModelos() {
    if (!respondidas.length) return;
    setGerando(true);
    try {
      const novos = await iaraTemplatesFromTraining({ data: { respondidas } });
      setModelos(novos);
      toast.success("Modelos prontos para revisar e enviar para Mensagens e corretor.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não consegui gerar os modelos.");
    } finally {
      setGerando(false);
    }
  }

  async function enviarModelo(m: ModeloGerado, i: number) {
    await salvarModelo.mutateAsync({
      title: m.title,
      channel: m.channel || "whatsapp",
      body: m.body,
      unit_id: unitId,
    });
    setModelos((lista) => lista.filter((_, idx) => idx !== i));
    toast.success(`"${m.title}" já está em Mensagens e corretor.`);
  }

  return (
    <section className="space-y-4">
      <article className="rounded-xl border border-border bg-card p-4">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
          <GraduationCap className="size-4" /> Treinar a IARA por perguntas
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          A IARA pergunta, você responde. Cada resposta entra no conhecimento dela e depois vira
          modelo de mensagem para a equipe usar no WhatsApp.
        </p>

        <div className="mt-3 flex flex-wrap items-center gap-2">
          <input
            value={foco}
            onChange={(e) => setFoco(e.target.value)}
            placeholder="Assunto do dia (opcional): valores, Unimed, objeções..."
            className="min-w-[240px] flex-1 rounded-lg border border-border bg-background px-3 py-2 text-sm"
          />
          <Button size="sm" onClick={proximasPerguntas} disabled={carregando}>
            {carregando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Sparkles className="mr-1 size-4" />}
            {perguntas.length ? "Outras perguntas" : "Começar a entrevista"}
          </Button>
        </div>

        <div className="mt-4 space-y-3">
          {perguntas.map((p, i) => (
            <div key={`${p.pergunta}-${i}`} className="rounded-lg border border-border p-3">
              <p className="text-xs uppercase tracking-wide text-muted-foreground">{p.tema}</p>
              <p className="mt-1 text-sm font-medium text-foreground">{p.pergunta}</p>
              <p className="mt-1 text-xs text-muted-foreground">{p.porque}</p>
              <textarea
                value={respostas[i] ?? ""}
                onChange={(e) => setRespostas((r) => ({ ...r, [i]: e.target.value }))}
                rows={3}
                placeholder="Responda com suas palavras..."
                className="mt-2 w-full rounded-lg border border-border bg-background p-2 text-sm"
              />
              <div className="mt-2 flex justify-end">
                <Button size="sm" onClick={() => responder(i)} disabled={!(respostas[i] ?? "").trim()}>
                  Guardar resposta
                </Button>
              </div>
            </div>
          ))}
          {!perguntas.length && (
            <p className="text-xs text-muted-foreground">
              Clique em “{treino.length ? "Outras perguntas" : "Começar a entrevista"}” para a IARA
              trazer as próximas perguntas.
            </p>
          )}
        </div>
      </article>

      <article className="rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-primary">
            O que a IARA já aprendeu ({respondidas.length})
          </h2>
          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                onContexto(resumo);
                toast.success("Conhecimento aplicado ao teste da IARA abaixo.");
              }}
              disabled={!respondidas.length}
            >
              Usar no teste da IARA
            </Button>
            <Button size="sm" onClick={gerarModelos} disabled={gerando || !respondidas.length}>
              {gerando ? <Loader2 className="mr-1 size-4 animate-spin" /> : <Wand2 className="mr-1 size-4" />}
              Gerar modelos de mensagem
            </Button>
          </div>
        </div>

        <ul className="mt-3 space-y-2">
          {treino.map((t) => (
            <li key={t.id} className="rounded-lg border border-border p-3">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">{t.tema}</p>
                  <p className="text-sm font-medium text-foreground">{t.pergunta}</p>
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Apagar resposta"
                  onClick={() => excluir.mutate(t.id)}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
              <textarea
                defaultValue={t.resposta}
                rows={2}
                onBlur={(e) => {
                  if (e.target.value !== t.resposta) {
                    salvar.mutate({ id: t.id, resposta: e.target.value });
                  }
                }}
                className="mt-2 w-full rounded-lg border border-border bg-background p-2 text-sm"
              />
            </li>
          ))}
          {!treino.length && (
            <li className="text-xs text-muted-foreground">Ainda não há respostas guardadas.</li>
          )}
        </ul>
      </article>

      {modelos.length > 0 && (
        <article className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold text-primary">
            Modelos sugeridos a partir do seu treinamento
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Revise o texto e envie para “Mensagens e corretor”, onde a secretária usa no dia a dia.
          </p>
          <ul className="mt-3 space-y-3">
            {modelos.map((m, i) => (
              <li key={`${m.title}-${i}`} className="rounded-lg border border-border p-3">
                <input
                  value={m.title}
                  onChange={(e) =>
                    setModelos((lista) =>
                      lista.map((x, idx) => (idx === i ? { ...x, title: e.target.value } : x)),
                    )
                  }
                  className="w-full rounded-lg border border-border bg-background px-2 py-1 text-sm font-medium"
                />
                <textarea
                  value={m.body}
                  onChange={(e) =>
                    setModelos((lista) =>
                      lista.map((x, idx) => (idx === i ? { ...x, body: e.target.value } : x)),
                    )
                  }
                  rows={4}
                  className="mt-2 w-full rounded-lg border border-border bg-background p-2 text-sm"
                />
                <div className="mt-2 flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setModelos((lista) => lista.filter((_, idx) => idx !== i))}
                  >
                    Descartar
                  </Button>
                  <Button size="sm" onClick={() => enviarModelo(m, i)}>
                    Enviar para Mensagens
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        </article>
      )}
    </section>
  );
}
