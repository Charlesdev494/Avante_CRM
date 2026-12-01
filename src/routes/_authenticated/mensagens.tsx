import { useEffect, useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation } from "@tanstack/react-query";
import {
  CheckCircle2,
  Copy,
  GraduationCap,
  MessageSquareText,
  SpellCheck2,
  Send,
} from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { SectionTabs, IA_TABS } from "@/components/SectionTabs";
import { Button } from "@/components/ui/button";
import { useMessageTemplates } from "@/lib/data";
import { reviewMessage, type RevisaoMensagem } from "@/lib/message-review.functions";

const TONS = [
  { value: "acolhedor", label: "Acolhedor" },
  { value: "objetivo", label: "Objetivo" },
  { value: "formal", label: "Formal" },
] as const;

/** Trilha de 6 meses para a secretária assumir todo o atendimento. */
const TRILHA = [
  {
    mes: "Mês 1",
    titulo: "Fundamentos e escrita",
    itens: [
      "Usar somente modelos prontos nas mensagens ao paciente",
      "Revisar 100% das mensagens livres no corretor",
      "Conhecer unidades, valores de consulta e regras da Unimed",
    ],
  },
  {
    mes: "Mês 2",
    titulo: "Agenda e primeiro contato",
    itens: [
      "Registrar todo lead no CRM no mesmo dia",
      "Fazer o primeiro contato sem falar de valores",
      "Confirmar consultas na véspera",
    ],
  },
  {
    mes: "Mês 3",
    titulo: "Jornada pós-consulta",
    itens: [
      "Conduzir a régua de contatos dos dias 1, 3, 5 e 7",
      "Ajudar o paciente a agendar exames pedidos",
      "Registrar objeções no CRM",
    ],
  },
  {
    mes: "Mês 4",
    titulo: "Proposta e objeções",
    itens: [
      "Apresentar os planos de acompanhamento com segurança",
      "Responder às três objeções mais comuns sem pressionar",
      "Usar o Consultor IA antes de conversas difíceis",
    ],
  },
  {
    mes: "Mês 5",
    titulo: "Financeiro e organização",
    itens: [
      "Acompanhar parcelas e vencimentos",
      "Fazer a cobrança gentil dentro do prazo",
      "Manter as etapas do funil sempre atualizadas",
    ],
  },
  {
    mes: "Mês 6",
    titulo: "Autonomia",
    itens: [
      "Assumir integralmente o atendimento antes feito pela Aline",
      "Escrever mensagens livres com poucas correções",
      "Revisar os indicadores da unidade toda semana",
    ],
  },
];

export const Route = createFileRoute("/_authenticated/mensagens")({
  head: () => ({
    meta: [
      { title: "Mensagens e corretor | AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Modelos prontos e corretor obrigatório de português para as mensagens enviadas aos pacientes da clínica.",
      },
      { property: "og:title", content: "Mensagens e corretor" },
      {
        property: "og:description",
        content: "Toda mensagem sai revisada: modelo pronto ou correção da plataforma.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: MensagensPage,
});

function MensagensPage() {
  const { data: templates = [] } = useMessageTemplates();
  const [texto, setTexto] = useState("");
  const [tom, setTom] = useState<(typeof TONS)[number]["value"]>("acolhedor");
  const [contexto, setContexto] = useState("");
  const [revisao, setRevisao] = useState<RevisaoMensagem | null>(null);
  const [telefone, setTelefone] = useState("");
  const [feitos, setFeitos] = useState<string[]>([]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem("trilha-secretaria");
      if (raw) setFeitos(JSON.parse(raw) as string[]);
    } catch {
      /* ignora */
    }
  }, []);

  function alternar(item: string) {
    setFeitos((atual) => {
      const proximo = atual.includes(item) ? atual.filter((i) => i !== item) : [...atual, item];
      try {
        localStorage.setItem("trilha-secretaria", JSON.stringify(proximo));
      } catch {
        /* ignora */
      }
      return proximo;
    });
  }

  const revisar = useServerFn(reviewMessage);
  const revisarMut = useMutation({
    mutationFn: async () =>
      revisar({
        data: { texto: texto.trim(), canal: "whatsapp" as const, tom, contexto: contexto.trim() },
      }),
    onSuccess: (r) => setRevisao(r),
    onError: (e: Error) =>
      toast.error("Não foi possível revisar agora", { description: e.message }),
  });

  const pendencias = useMemo(() => {
    const restante = texto.match(/\[[^\]]+\]/g) ?? [];
    return restante;
  }, [texto]);

  const finalPronto = revisao?.corrigido ?? "";
  const liberado = Boolean(finalPronto) && (revisao?.corrigido ?? "").trim() !== "";

  function usarModelo(body: string) {
    setTexto(body);
    setRevisao(null);
  }

  function copiar() {
    void navigator.clipboard.writeText(finalPronto);
    toast.success("Mensagem revisada copiada");
  }

  function enviarWhatsapp() {
    const digitos = telefone.replace(/\D/g, "");
    if (digitos.length < 10) {
      toast.error("Informe o WhatsApp do paciente com DDD.");
      return;
    }
    const numero = digitos.startsWith("55") ? digitos : `55${digitos}`;
    window.open(`https://wa.me/${numero}?text=${encodeURIComponent(finalPronto)}`, "_blank");
  }

  return (
    <AppShell>
      <SectionTabs tabs={IA_TABS} />
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary">
            <SpellCheck2 className="size-6" /> Mensagens e corretor
          </h1>
          <p className="text-sm text-muted-foreground">
            Nenhuma mensagem sai sem revisão: use um modelo pronto ou passe o texto pelo corretor da
            plataforma antes de copiar ou enviar.
          </p>
        </header>

        <div className="grid gap-4 lg:grid-cols-[320px_minmax(0,1fr)]">
          <aside className="rounded-xl border border-border bg-card p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <MessageSquareText className="size-4" /> Modelos prontos
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              Clique para usar. Troque os campos entre colchetes pelos dados do paciente.
            </p>
            <ul className="mt-3 max-h-[52vh] space-y-2 overflow-y-auto">
              {templates.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => usarModelo(t.body)}
                    className="w-full rounded-lg border border-border px-3 py-2 text-left hover:border-primary"
                  >
                    <span className="block text-xs font-medium text-foreground">{t.title}</span>
                    <span className="mt-1 block line-clamp-2 text-[11px] text-muted-foreground">
                      {t.body}
                    </span>
                  </button>
                </li>
              ))}
              {templates.length === 0 ? (
                <li className="text-xs text-muted-foreground">Nenhum modelo cadastrado ainda.</li>
              ) : null}
            </ul>
          </aside>

          <section className="space-y-4">
            <article className="rounded-xl border border-border bg-card p-4">
              <label className="text-xs font-medium text-foreground" htmlFor="texto">
                Escreva ou ajuste a mensagem
              </label>
              <textarea
                id="texto"
                value={texto}
                onChange={(e) => {
                  setTexto(e.target.value);
                  setRevisao(null);
                }}
                rows={7}
                placeholder="Escreva do seu jeito. A plataforma corrige antes de enviar."
                className="mt-2 w-full rounded-lg border border-border bg-background p-3 text-sm"
              />

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="text-xs font-medium text-foreground" htmlFor="contexto">
                    Contexto (opcional)
                  </label>
                  <input
                    id="contexto"
                    value={contexto}
                    onChange={(e) => setContexto(e.target.value)}
                    placeholder="Ex.: paciente da Unimed, consulta remarcada"
                    className="mt-1 w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <span className="text-xs font-medium text-foreground">Tom</span>
                  <div className="mt-1 flex gap-2">
                    {TONS.map((t) => (
                      <Button
                        key={t.value}
                        size="sm"
                        variant={tom === t.value ? "default" : "outline"}
                        onClick={() => {
                          setTom(t.value);
                          setRevisao(null);
                        }}
                      >
                        {t.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-2">
                <Button
                  onClick={() => revisarMut.mutate()}
                  disabled={!texto.trim() || revisarMut.isPending}
                >
                  <SpellCheck2 className="size-4" />
                  {revisarMut.isPending ? "Revisando..." : "Revisar português"}
                </Button>
                {pendencias.length > 0 ? (
                  <span className="text-xs text-status-soon">
                    Preencha antes de enviar: {pendencias.join(" ")}
                  </span>
                ) : null}
              </div>
            </article>

            {revisao ? (
              <article className="rounded-xl border border-border bg-card p-4">
                <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
                  <CheckCircle2 className="size-4" /> Mensagem revisada
                </h2>
                <textarea
                  value={revisao.corrigido}
                  onChange={(e) => setRevisao({ ...revisao, corrigido: e.target.value })}
                  rows={5}
                  className="mt-2 w-full rounded-lg border border-border bg-background p-3 text-sm text-foreground"
                />
                <p className="mt-1 text-xs text-muted-foreground">
                  Pode ajustar o texto acima antes de copiar ou enviar.
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <input
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    placeholder="WhatsApp do paciente (com DDD)"
                    className="w-56 rounded-lg border border-border bg-background px-3 py-2 text-sm"
                  />
                  <Button size="sm" onClick={enviarWhatsapp} disabled={!liberado}>
                    <Send className="size-4" /> Abrir no WhatsApp
                  </Button>
                  <Button size="sm" variant="outline" onClick={copiar} disabled={!liberado}>
                    <Copy className="size-4" /> Copiar
                  </Button>
                </div>

                <h3 className="mt-4 text-xs font-semibold text-foreground">
                  O que foi corrigido ({revisao.correcoes.length})
                </h3>
                {revisao.correcoes.length === 0 ? (
                  <p className="mt-1 text-xs text-status-ok">
                    Parabéns: o texto já estava correto, só ajustamos o tom.
                  </p>
                ) : (
                  <ul className="mt-2 space-y-2">
                    {revisao.correcoes.map((c, i) => (
                      <li key={i} className="rounded-lg border border-border p-2 text-xs">
                        <span className="text-status-late line-through">{c.original}</span>{" "}
                        <span className="text-status-ok">{c.correto}</span>
                        <p className="mt-1 text-muted-foreground">{c.motivo}</p>
                      </li>
                    ))}
                  </ul>
                )}
                <p className="mt-3 rounded-lg bg-muted p-2 text-xs text-foreground">
                  <strong>Dica para lembrar:</strong> {revisao.dica}
                </p>
              </article>
            ) : (
              <p className="rounded-xl border border-dashed border-border p-4 text-xs text-muted-foreground">
                Os botões de copiar e enviar só aparecem depois da revisão.
              </p>
            )}
          </section>
        </div>

        <article className="rounded-xl border border-border bg-card p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
            <GraduationCap className="size-4" /> Trilha de 6 meses — autonomia no atendimento
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Marque cada objetivo concluído. Ao final, a secretária assume todo o atendimento hoje
            feito pela central.
          </p>
          <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
            {TRILHA.map((etapa) => {
              const concluidos = etapa.itens.filter((i) => feitos.includes(i)).length;
              return (
                <div key={etapa.mes} className="rounded-lg border border-border p-3">
                  <p className="text-xs font-semibold text-primary">
                    {etapa.mes} — {etapa.titulo}
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    {concluidos} de {etapa.itens.length} concluídos
                  </p>
                  <ul className="mt-2 space-y-1">
                    {etapa.itens.map((item) => (
                      <li key={item}>
                        <label className="flex items-start gap-2 text-xs text-foreground">
                          <input
                            type="checkbox"
                            checked={feitos.includes(item)}
                            onChange={() => alternar(item)}
                            className="mt-0.5"
                          />
                          <span>{item}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </div>
              );
            })}
          </div>
        </article>
      </div>
    </AppShell>
  );
}
