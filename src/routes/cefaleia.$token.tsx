import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { CheckCircle2, Plus } from "lucide-react";
import { loadHeadacheDiary, submitHeadacheDiary } from "@/lib/headache-diary.functions";
import { DIARY_DURATIONS, SHOCK_COUNTS, type Attack } from "@/lib/headache";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/cefaleia/$token")({
  head: () => ({
    meta: [
      { title: "Diário de cefaleia | AVANTE" },
      { name: "description", content: "Registro diário rápido da sua dor de cabeça ou dor na face." },
      { property: "og:title", content: "Diário de cefaleia AVANTE" },
      { property: "og:description", content: "Leva menos de um minuto por dia." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ params }) => loadHeadacheDiary({ data: { token: params.token } }),
  errorComponent: () => <Box><p>Não conseguimos abrir o diário. Tente de novo pelo link recebido.</p></Box>,
  notFoundComponent: () => <Box><p>Link não encontrado.</p></Box>,
  component: DiaryPage,
});

function Box({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-screen bg-background px-4 py-8">
      <div className="mx-auto max-w-md space-y-4 rounded-2xl border border-border bg-card p-5 text-sm">{children}</div>
    </main>
  );
}

const novo = (): Attack => ({ intensidade: 5, duracao: null, remedios: [], parou: false, choques: null });

function DiaryPage() {
  const d = Route.useLoaderData();
  const { token } = Route.useParams();
  const [date, setDate] = useState(() =>
    d && !d.respondidos.includes(d.ontem) && d.respondidos.includes(d.hoje) ? d.ontem : d?.hoje ?? "",
  );
  const [dor, setDor] = useState<boolean | null>(null);
  const [crises, setCrises] = useState<Attack[]>([novo()]);
  const [ok, setOk] = useState(false);
  const [busy, setBusy] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  if (!d) return <Box><p>Link não encontrado. Peça um novo à nossa equipe.</p></Box>;
  const salvas = d.phenotypes.includes("salvas");
  const trig = d.phenotypes.includes("neuralgia_trigemeo");
  const fmt = (s: string) => s.split("-").reverse().slice(0, 2).join("/");

  const enviar = async (had: boolean) => {
    setBusy(true); setErro(null);
    try {
      await submitHeadacheDiary({ data: { token, date, had_pain: had, attacks: had ? crises : [] } });
      setOk(true);
    } catch (e) { setErro(e instanceof Error ? e.message : "Erro ao salvar"); }
    setBusy(false);
  };
  const upd = (i: number, p: Partial<Attack>) => setCrises((c) => c.map((x, j) => (j === i ? { ...x, ...p } : x)));

  if (ok) return (
    <Box>
      <CheckCircle2 className="h-8 w-8 text-status-ok" />
      <p className="font-medium">Obrigado{d.firstName ? `, ${d.firstName}` : ""}! Registro salvo.</p>
    </Box>
  );

  const opt = (active: boolean) =>
    `rounded-lg border px-3 py-2 text-left ${active ? "border-primary bg-primary/10 font-medium" : "border-border"}`;

  return (
    <Box>
      <h1 className="font-display text-lg font-semibold text-primary">Diário de cefaleia</h1>
      <div className="flex gap-2">
        {[d.hoje, d.ontem].map((x) => (
          <button key={x} className={opt(date === x)} onClick={() => setDate(x)}>
            {x === d.hoje ? "Hoje" : "Ontem"} ({fmt(x)}){d.respondidos.includes(x) ? " ✓" : ""}
          </button>
        ))}
      </div>
      <p className="font-medium">Teve dor de cabeça ou dor na face {date === d.hoje ? "hoje" : "ontem"}?</p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" disabled={busy} onClick={() => enviar(false)}>Não</Button>
        <Button variant={dor ? "default" : "outline"} onClick={() => setDor(true)}>Sim</Button>
      </div>

      {dor && (
        <div className="space-y-4">
          {crises.map((c, i) => (
            <div key={i} className="space-y-3 rounded-xl border border-border p-3">
              {crises.length > 1 && <p className="text-xs font-semibold">Crise {i + 1}</p>}
              <div>
                <p className="mb-1">Intensidade máxima: <strong>{c.intensidade}</strong>/10</p>
                <input type="range" min={0} max={10} value={c.intensidade} className="w-full"
                  onChange={(e) => upd(i, { intensidade: Number(e.target.value) })} />
              </div>
              {trig ? (
                <div>
                  <p className="mb-1">Quantos choques, mais ou menos?</p>
                  <div className="grid grid-cols-3 gap-2">
                    {SHOCK_COUNTS.map((s) => <button key={s} className={opt(c.choques === s)} onClick={() => upd(i, { choques: s })}>{s}</button>)}
                  </div>
                </div>
              ) : (
                <div>
                  <p className="mb-1">Quanto tempo durou?</p>
                  <div className="grid grid-cols-2 gap-2">
                    {DIARY_DURATIONS.map((s) => <button key={s} className={opt(c.duracao === s)} onClick={() => upd(i, { duracao: s })}>{s}</button>)}
                  </div>
                </div>
              )}
              <div>
                <p className="mb-1">Tomou remédio?</p>
                <div className="grid grid-cols-2 gap-2">
                  {[...d.meds, "outro"].map((m) => (
                    <button key={m} className={opt(c.remedios.includes(m))}
                      onClick={() => upd(i, { remedios: c.remedios.includes(m) ? c.remedios.filter((x) => x !== m) : [...c.remedios, m] })}>{m}</button>
                  ))}
                  <button className={opt(c.remedios.length === 0)} onClick={() => upd(i, { remedios: [] })}>não</button>
                </div>
              </div>
              <div>
                <p className="mb-1">Precisou parar ou reduzir atividades?</p>
                <div className="grid grid-cols-2 gap-2">
                  <button className={opt(c.parou)} onClick={() => upd(i, { parou: true })}>Sim</button>
                  <button className={opt(!c.parou)} onClick={() => upd(i, { parou: false })}>Não</button>
                </div>
              </div>
            </div>
          ))}
          {salvas && (
            <Button variant="outline" size="sm" onClick={() => setCrises((c) => [...c, novo()])}>
              <Plus className="h-4 w-4" /> Registrar outra crise neste dia
            </Button>
          )}
          <Button className="w-full" disabled={busy} onClick={() => enviar(true)}>Salvar</Button>
        </div>
      )}
      {erro && <p className="text-destructive">{erro}</p>}
    </Box>
  );
}
