import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Copy, Play, Pause, Send } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { usePatients } from "@/lib/data";
import { formatDate } from "@/lib/domain";
import { JOURNEY_CYCLE_DAYS, journeyMessage } from "@/lib/journey";
import { startJourney, setJourneyPaused, setHipervigilante } from "@/lib/journey.functions";
import { whatsappLink } from "@/lib/screening";
import { useQuestionnaireResponses } from "@/lib/screening-data";
import { OtherInstruments, hasNewResponse, markSeen } from "@/components/JourneyPanel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/jornada")({
  head: () => ({
    meta: [
      { title: "Jornada do paciente — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Pulso a cada 14 dias respondido pelo próprio paciente: PSFS, PGIC e sono, sem perguntas de dor.",
      },
      { property: "og:title", content: "Jornada do paciente — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Acompanhe quem respondeu, quem está em aberto e a evolução das notas de cada paciente.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Jornada,
});

type Checkin = {
  id: string;
  patient_id: string;
  cycle_no: number;
  status: string;
  due_on: string;
  answered_at: string | null;
  answers: Record<string, string | number> | null;
};

function useCheckins() {
  return useQuery({
    queryKey: ["journey_checkins"],
    queryFn: async (): Promise<Checkin[]> => {
      const { data, error } = await supabase
        .from("journey_checkins")
        .select("id, patient_id, cycle_no, status, due_on, answered_at, answers")
        .order("cycle_no", { ascending: false });
      if (error) throw error;
      return (data ?? []) as unknown as Checkin[];
    },
  });
}

function Jornada() {
  const { data: patients = [] } = usePatients();
  const { data: checkins = [] } = useCheckins();
  const { data: responses = [] } = useQuestionnaireResponses();
  const qc = useQueryClient();
  const [busca, setBusca] = useState("");
  const [ocupado, setOcupado] = useState<string | null>(null);

  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return patients
      .filter((p) => p.stage !== "encerrado")
      .filter((p) => !termo || p.full_name.toLowerCase().includes(termo))
      .map((p) => {
        const meus = checkins.filter((c) => c.patient_id === p.id);
        const aberto = meus.find((c) => c.status === "pendente") ?? null;
        const ultimo = meus.find((c) => c.status === "respondido") ?? null;
        const anterior = meus.filter((c) => c.status === "respondido")[1] ?? null;
        const minhasRespostas = responses.filter((r) => r.patient_id === p.id);
        return {
          p: p as typeof p & Record<string, unknown>,
          meus,
          aberto,
          ultimo,
          anterior,
          respostas: minhasRespostas,
          novidade: hasNewResponse(minhasRespostas, p.id),
        };
      })
      .sort((a, b) => {
        const rank = (x: typeof a) => (x.aberto ? 0 : x.p["journey_started_at"] ? 1 : 2);
        return rank(a) - rank(b) || a.p.full_name.localeCompare(b.p.full_name);
      });
  }, [patients, checkins, responses, busca]);

  function recarregar() {
    qc.invalidateQueries({ queryKey: ["journey_checkins"] });
    qc.invalidateQueries({ queryKey: ["patients"] });
  }

  async function iniciar(patientId: string) {
    setOcupado(patientId);
    try {
      await startJourney({ data: { patientId } });
      recarregar();
      toast.success("Jornada iniciada. O link já pode ser enviado ao paciente.");
    } catch {
      toast.error("Não foi possível iniciar a jornada agora.");
    } finally {
      setOcupado(null);
    }
  }

  async function pausar(patientId: string, paused: boolean) {
    setOcupado(patientId);
    try {
      await setJourneyPaused({ data: { patientId, paused } });
      recarregar();
      toast.success(paused ? "Acompanhamento pausado." : "Acompanhamento retomado.");
    } finally {
      setOcupado(null);
    }
  }

  async function alternarHiper(patientId: string, value: boolean) {
    setOcupado(patientId);
    try {
      await setHipervigilante({ data: { patientId, value } });
      recarregar();
      toast.success(
        value
          ? "Check-in deste paciente passa a vir sem as perguntas de intensidade da dor."
          : "Check-in completo, com as perguntas de dor.",
      );
    } finally {
      setOcupado(null);
    }
  }

  const url = (token: string) =>
    `${typeof window !== "undefined" ? window.location.origin : ""}/jornada/${token}`;

  return (
    <AppShell>
      <div className="mx-auto max-w-7xl px-4 py-6">
        <h1 className="font-display text-2xl font-bold text-primary">Jornada do paciente</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          A cada {JOURNEY_CYCLE_DAYS} dias o sistema abre um check-in e prepara a mensagem. O paciente responde pelo
          link; a enfermagem só confere se ficou alguma dúvida.
        </p>

        <Input
          className="mt-4 max-w-sm"
          placeholder="Buscar paciente"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
        />

        <div className="mt-4 space-y-3">
          {linhas.map(({ p, meus, aberto, ultimo, anterior, respostas, novidade }) => {
            const token = p["journey_token"] as string | null;
            const iniciada = Boolean(p["journey_started_at"]);
            const pausada = Boolean(p["journey_paused"]);
            const hiper = Boolean(p["hipervigilante"]);
            const respondidos = meus.filter((c) => c.status === "respondido").length;

            return (
              <div key={p.id} className="rounded-xl border border-border bg-card p-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 font-semibold text-primary">
                      {p.full_name}
                      {novidade && (
                        <Link
                          to="/perfil-clinico/$id"
                          params={{ id: p.id }}
                          onClick={() => markSeen(p.id)}
                          className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-800"
                        >
                          Novo questionário respondido
                        </Link>
                      )}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {!iniciada
                        ? "Jornada não iniciada"
                        : pausada
                          ? "Acompanhamento pausado"
                          : aberto
                            ? `Ciclo ${aberto.cycle_no} em aberto · responder até ${formatDate(aberto.due_on)}`
                            : ultimo
                              ? `Último check-in em ${formatDate(ultimo.answered_at ?? ultimo.due_on)}`
                              : "Aguardando primeiro check-in"}
                      {respondidos > 0 && ` · ${respondidos} respondido(s)`}
                      {hiper && " · hipervigilante"}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {!iniciada ? (
                      <Button size="sm" disabled={ocupado === p.id} onClick={() => iniciar(p.id)}>
                        <Play className="size-4" /> Iniciar jornada
                      </Button>
                    ) : (
                      <>
                        {token && (
                          <>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => {
                                void navigator.clipboard.writeText(url(token));
                                toast.success("Link copiado.");
                              }}
                            >
                              <Copy className="size-4" /> Copiar link
                            </Button>
                            <Button size="sm" variant="outline" asChild>
                              <a
                                href={whatsappLink(
                                  p.whatsapp ?? p.phone ?? "",
                                  journeyMessage(p.full_name, url(token)),
                                )}
                                target="_blank"
                                rel="noreferrer"
                              >
                                <Send className="size-4" /> WhatsApp
                              </a>
                            </Button>
                          </>
                        )}
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={ocupado === p.id}
                          onClick={() => pausar(p.id, !pausada)}
                        >
                          {pausada ? <Play className="size-4" /> : <Pause className="size-4" />}
                          {pausada ? "Retomar" : "Pausar"}
                        </Button>
                      </>
                    )}
                    <Button
                      size="sm"
                      variant={hiper ? "secondary" : "ghost"}
                      disabled={ocupado === p.id}
                      onClick={() => alternarHiper(p.id, !hiper)}
                    >
                      {hiper ? "Sem perguntas de dor" : "Marcar hipervigilante"}
                    </Button>
                  </div>
                </div>

                {ultimo?.answers && (
                  <div className="mt-3 flex flex-wrap gap-2 border-t border-border pt-3">
                    {Object.entries(ultimo.answers)
                      .filter(([, v]) => typeof v === "number")
                      .map(([k, v]) => {
                        const antes = anterior?.answers?.[k];
                        const delta = typeof antes === "number" ? Number(v) - antes : null;
                        return (
                          <span
                            key={k}
                            className="rounded-full border border-border px-2.5 py-1 text-xs text-muted-foreground"
                          >
                            {k.replace(/_/g, " ")}: <strong className="text-primary">{String(v)}</strong>
                            {delta !== null && delta !== 0 && (
                              <span className="ml-1">{delta > 0 ? `+${delta}` : delta}</span>
                            )}
                          </span>
                        );
                      })}
                  </div>
                )}

                <OtherInstruments patientId={p.id} responses={respostas} />
              </div>
            );
          })}
          {linhas.length === 0 && (
            <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
              Nenhum paciente encontrado.
            </p>
          )}
        </div>
      </div>
    </AppShell>
  );
}
