import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Activity, CheckCircle2 } from "lucide-react";
import { loadJourney } from "@/lib/journey.functions";
import type { JourneyAnswers, JourneyQuestion } from "@/lib/journey";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/jornada/$token")({
  head: () => ({
    meta: [
      { title: "Acompanhamento rápido | AVANTE" },
      {
        name: "description",
        content:
          "Poucas perguntas rápidas sobre as suas atividades e o seu sono nas últimas duas semanas.",
      },
      { property: "og:title", content: "Acompanhamento rápido" },
      {
        property: "og:description",
        content: "Menos de um minuto para contar como você tem passado desde o último contato.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ params }) => loadJourney({ data: { token: params.token } }),
  errorComponent: () => (
    <Aviso titulo="Não conseguimos abrir o acompanhamento" texto="Tente novamente pelo link que você recebeu." />
  ),
  notFoundComponent: () => <Aviso titulo="Link não encontrado" texto="Peça um novo link à nossa equipe." />,
  component: JourneyPage,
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

function JourneyPage() {
  const info = Route.useLoaderData();
  const { token } = Route.useParams();
  const [answers, setAnswers] = useState<JourneyAnswers>({});
  const [sending, setSending] = useState(false);
  const [done, setDone] = useState(false);
  const [erro, setErro] = useState("");

  if (info.state === "invalido") {
    return <Aviso titulo="Link inválido" texto="Peça um novo link à nossa equipe pelo WhatsApp." />;
  }
  if (info.state === "pausado") {
    return (
      <Aviso
        titulo="Acompanhamento pausado"
        texto="Seu acompanhamento está pausado no momento. Fale com a nossa equipe se precisar de algo."
      />
    );
  }
  if (info.state === "em_dia" || done) {
    return (
      <Moldura>
        <div className="rounded-xl border border-border bg-card p-6 text-center">
          <CheckCircle2 className="mx-auto size-10 text-status-ok" />
          <h1 className="mt-3 font-display text-2xl font-bold text-primary">Você está em dia</h1>
          <p className="mt-2 text-muted-foreground">
            Obrigado! A equipe já recebeu suas respostas. O próximo acompanhamento chega em duas semanas.
          </p>
        </div>
      </Moldura>
    );
  }

  const primeiro = info.patientName.trim().split(/\s+/)[0] ?? "";
  const questions = info.questions as JourneyQuestion[];

  async function enviar() {
    const faltando = questions.filter((q) => q.type !== "text" && answers[q.id] === undefined);
    if (faltando.length) {
      setErro("Por favor, responda todas as perguntas antes de enviar.");
      return;
    }
    setErro("");
    setSending(true);
    try {
      const res = await fetch("/api/public/journey-submit", {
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
        {questions.length} {questions.length === 1 ? "pergunta rápida" : "perguntas rápidas"} sobre as últimas duas
        semanas. Leva menos de um minuto.
      </p>

      <div className="mt-5 space-y-3">
        {questions.map((q) => (
          <div key={q.id} className="rounded-lg border border-border bg-card px-4 py-3">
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
                {q.hint && (
                  <div className="mt-2 flex justify-between text-xs text-muted-foreground">
                    <span>{q.hint[0]}</span>
                    <span>{q.hint[1]}</span>
                  </div>
                )}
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

            {q.type === "text" && (
              <Textarea
                id={q.id}
                className="mt-3"
                rows={3}
                value={String(answers[q.id] ?? "")}
                onChange={(e) => setAnswers((a) => ({ ...a, [q.id]: e.target.value }))}
              />
            )}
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
