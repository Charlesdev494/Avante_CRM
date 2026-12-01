import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Activity, CheckCircle2 } from "lucide-react";
import { loadScreening } from "@/lib/screening.functions";
import { SCREENING_QUESTIONS, type ScreeningAnswers } from "@/lib/screening";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { InstrumentForm } from "@/components/InstrumentForm";
import { missingItems, type Instrument, type InstrumentAnswers } from "@/lib/instruments";

export const Route = createFileRoute("/q/$token")({
  head: () => ({
    meta: [
      { title: "Questionário antes da sua consulta | AVANTE" },
      {
        name: "description",
        content:
          "Poucas perguntas sobre a sua dor para que o médico chegue à consulta já sabendo o que mais te incomoda.",
      },
      { property: "og:title", content: "Questionário antes da sua consulta" },
      {
        property: "og:description",
        content: "Responda em três minutos e ajude a equipe a preparar o seu atendimento.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ params }) => loadScreening({ data: { token: params.token } }),
  errorComponent: () => (
    <Aviso titulo="Não conseguimos abrir o questionário" texto="Tente novamente pelo link que você recebeu." />
  ),
  notFoundComponent: () => <Aviso titulo="Link não encontrado" texto="Peça um novo link à nossa equipe." />,
  component: ScreeningPage,
});

function Moldura({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-2xl items-center gap-2 px-4 py-4">
          <Activity className="size-5" />
          <span className="font-display font-bold">AVANTE</span>
        </div>
      </header>
      <main className="mx-auto max-w-2xl px-4 py-8">{children}</main>
    </div>
  );
}

function Aviso({ titulo, texto }: { titulo: string; texto: string }) {
  return (
    <Moldura>
      <h1 className="font-display text-2xl font-bold text-primary">{titulo}</h1>
      <p className="mt-2 text-muted-foreground">{texto}</p>
    </Moldura>
  );
}

function ScreeningPage() {
  const info = Route.useLoaderData();
  const { token } = Route.useParams();
  const [answers, setAnswers] = useState<ScreeningAnswers>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [erro, setErro] = useState("");

  if (info.state === "invalido") {
    return <Aviso titulo="Link inválido" texto="Peça um novo link à nossa equipe pelo WhatsApp." />;
  }
  if (info.state === "expirado") {
    return (
      <Aviso
        titulo="Este link expirou"
        texto="Fale com a nossa equipe pelo WhatsApp que enviamos um novo agora mesmo."
      />
    );
  }
  if (info.state === "respondido" || done) {
    return (
      <Moldura>
        <div className="rounded-xl border border-border bg-card p-6 text-center">
          <CheckCircle2 className="mx-auto size-10 text-status-ok" />
          <h1 className="mt-3 font-display text-2xl font-bold text-primary">Recebemos suas respostas</h1>
          <p className="mt-2 text-muted-foreground">
            Obrigado por dedicar esse tempo. A equipe já tem essas informações e vamos usá-las na sua consulta.
          </p>
        </div>
      </Moldura>
    );
  }

  const primeiro = info.patientName.trim().split(/\s+/)[0] ?? "";

  const pendentes = (info.instruments ?? []).filter(
    (i) => !(info.answered ?? []).includes(i.name),
  ) as Instrument[];
  if (pendentes.length) {
    return <Instrumentos token={token} primeiro={primeiro} lista={pendentes} onFim={() => setDone(true)} />;
  }

  async function enviar() {
    const faltando = SCREENING_QUESTIONS.filter(
      (q) => q.type === "text" && "required" in q && q.required && !String(answers[q.id] ?? "").trim(),
    );
    if (faltando.length) {
      setErro("Por favor, responda onde dói antes de enviar.");
      return;
    }
    setErro("");
    setSending(true);
    try {
      const res = await fetch("/api/public/screening-submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, answers }),
      });
      if (!res.ok) throw new Error("falhou");
      setDone(true);
    } catch {
      setErro("Não conseguimos enviar agora. Tente novamente em alguns instantes.");
    } finally {
      setSending(false);
    }
  }

  return (
    <Moldura>
      <h1 className="font-display text-2xl font-bold text-primary">Olá, {primeiro}!</h1>
      <p className="mt-2 text-muted-foreground">
        São poucas perguntas sobre a sua dor. Leva cerca de três minutos e ajuda muito o seu atendimento.
      </p>

      <div className="mt-6 space-y-5">
        {SCREENING_QUESTIONS.map((q) => (
          <div key={q.id} className="rounded-xl border border-border bg-card p-4">
            <Label htmlFor={q.id} className="text-sm font-semibold text-primary">
              {q.label}
            </Label>
            {q.help && <p className="mt-1 text-xs text-muted-foreground">{q.help}</p>}

            {q.type === "scale" && (
              <div className="mt-3">
                <div className="flex flex-wrap gap-1">
                  {Array.from({ length: q.max - q.min + 1 }, (_, i) => q.min + i).map((n) => (
                    <button
                      key={n}
                      type="button"
                      aria-label={`${q.label}: ${n}`}
                      onClick={() => setAnswers((a) => ({ ...a, [q.id]: n }))}
                      className={`size-9 rounded-md border text-sm font-medium transition ${
                        answers[q.id] === n
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input bg-background hover:bg-muted"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {q.type === "choice" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {q.options.map((o) => (
                  <button
                    key={o}
                    type="button"
                    onClick={() => setAnswers((a) => ({ ...a, [q.id]: o }))}
                    className={`rounded-full border px-3 py-1.5 text-sm transition ${
                      answers[q.id] === o
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background hover:bg-muted"
                    }`}
                  >
                    {o}
                  </button>
                ))}
              </div>
            )}

            {q.type === "text" &&
              (q.id === "local" ? (
                <Input
                  id={q.id}
                  className="mt-3"
                  value={String(answers[q.id] ?? "")}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                  placeholder="Ex.: lombar direita, com dor descendo pela perna"
                />
              ) : (
                <Textarea
                  id={q.id}
                  className="mt-3"
                  rows={3}
                  value={String(answers[q.id] ?? "")}
                  onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
                />
              ))}
          </div>
        ))}
      </div>

      {erro && <p className="mt-4 text-sm text-status-late">{erro}</p>}

      <Button className="mt-6 w-full" size="lg" disabled={sending} onClick={enviar}>
        {sending ? "Enviando..." : "Enviar respostas"}
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Suas respostas ficam disponíveis apenas para a equipe que cuida de você.
      </p>
    </Moldura>
  );
}

/** Fluxo em etapas: um instrumento por vez, salvando conforme o paciente avança. */
function Instrumentos({
  token,
  primeiro,
  lista,
  onFim,
}: {
  token: string;
  primeiro: string;
  lista: Instrument[];
  onFim: () => void;
}) {
  const [passo, setPasso] = useState(0);
  const [answers, setAnswers] = useState<InstrumentAnswers>({});
  const [sending, setSending] = useState(false);
  const [erro, setErro] = useState("");
  const [urgente, setUrgente] = useState(false);
  const [parado, setParado] = useState(false);

  const atual = lista[passo]!;
  const ultimo = passo === lista.length - 1;

  async function enviar() {
    if (missingItems(atual.items, answers).length) {
      setErro("Por favor, responda todas as perguntas desta etapa antes de continuar.");
      return;
    }
    setErro("");
    setSending(true);
    try {
      const res = await fetch("/api/public/screening-submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, instrument: atual.name, answers }),
      });
      if (!res.ok) throw new Error("falhou");
      const out = (await res.json().catch(() => ({}))) as { urgent?: boolean; stop?: boolean };
      if (out.urgent) setUrgente(true);
      if (out.stop) {
        setParado(true);
        return;
      }
      if (ultimo) {
        onFim();
      } else {
        setAnswers({});
        setPasso((p) => p + 1);
        window.scrollTo({ top: 0 });
      }
    } catch {
      setErro("Não conseguimos enviar agora. Tente novamente em alguns instantes.");
    } finally {
      setSending(false);
    }
  }

  if (parado) {
    return (
      <Moldura>
        <h1 className="font-display text-2xl font-bold text-primary">Obrigado, {primeiro}.</h1>
        <div className="mt-4 rounded-xl border border-status-late bg-status-late-soft p-4 text-sm text-status-late">
          Pelas suas respostas, o médico já foi avisado e nossa equipe vai entrar em contato hoje. Se a dor for súbita e
          muito forte, ou surgirem fraqueza, fala enrolada, alteração da visão, confusão, convulsão ou febre com rigidez
          na nuca, procure imediatamente um pronto-atendimento.
        </div>
        <p className="mt-4 text-sm text-muted-foreground">O restante do questionário será enviado depois da avaliação do médico.</p>
      </Moldura>
    );
  }

  return (
    <Moldura>
      <h1 className="font-display text-2xl font-bold text-primary">Olá, {primeiro}!</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Etapa {passo + 1} de {lista.length} · {atual.name}
      </p>
      <div className="mt-3 h-1.5 w-full rounded-full bg-muted">
        <div
          className="h-1.5 rounded-full bg-primary transition-all"
          style={{ width: `${((passo + 1) / lista.length) * 100}%` }}
        />
      </div>

      {urgente && (
        <div className="mt-4 rounded-xl border border-status-late bg-status-late-soft p-4 text-sm text-status-late">
          Pelas suas respostas, o médico já foi avisado e nossa equipe vai entrar em contato. Se os sintomas
          piorarem (perda de força, dificuldade para urinar, febre, fala enrolada, visão dupla ou dor de cabeça súbita e forte), procure um pronto-atendimento.
        </div>
      )}

      <div className="mt-6">
        <InstrumentForm instrument={atual} answers={answers} onChange={setAnswers} />
      </div>

      {erro && <p className="mt-4 text-sm text-status-late">{erro}</p>}

      <Button className="mt-6 w-full" size="lg" disabled={sending} onClick={enviar}>
        {sending ? "Enviando..." : ultimo ? "Enviar respostas" : "Salvar e continuar"}
      </Button>
      <p className="mt-3 text-center text-xs text-muted-foreground">
        Cada etapa fica salva. Você pode fechar e voltar pelo mesmo link para continuar.
      </p>
    </Moldura>
  );
}
