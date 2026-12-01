import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { ClipboardCheck, Copy, Send } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import { usePatients, useQuestionnaires, useFunctionalTests } from "@/lib/data";
import { useScreeningLinks } from "@/lib/screening-data";
import { createScreeningLink } from "@/lib/screening.functions";
import {
  SCREENING_DEFAULT_QUESTIONNAIRE,
  SCREENING_ITEM_LABEL,
  SCREENING_STATE_LABEL,
  SCREENING_STATE_TONE,
  screeningUrl,
  screeningWhatsAppMessage,
  whatsappLink,
  type ScreeningItemKind,
  type ScreeningItemState,
} from "@/lib/screening";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/triagem")({
  head: () => ({
    meta: [
      { title: "Triagem — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Acompanhe, paciente por paciente, o que já foi enviado, respondido e o que ainda está pendente na triagem.",
      },
      { property: "og:title", content: "Triagem — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Questionário, teste funcional e bioimpedância de cada paciente em uma única visão.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Triagem,
});

const DONE_Q = ["concluido", "resultado_recebido", "encaminhado_medico", "revisado"];
const DONE_T = ["realizado", "resultado_registrado", "encaminhado_medico", "revisado"];
const SENT_Q = ["enviado", "em_preenchimento"];
const SENT_T = ["agendado"];

function Triagem() {
  const { data: patients = [] } = usePatients();
  const { data: questionnaires = [] } = useQuestionnaires();
  const { data: tests = [] } = useFunctionalTests();
  const { data: links = [] } = useScreeningLinks();
  const [busca, setBusca] = useState("");
  const [gerando, setGerando] = useState<string | null>(null);

  const linhas = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return patients
      .filter((p) => p.stage !== "encerrado")
      .filter((p) => !termo || p.full_name.toLowerCase().includes(termo))
      .map((p) => {
        const qs = questionnaires.filter((q) => q.patient_id === p.id);
        const ts = tests.filter((t) => t.patient_id === p.id && !/bioimped/i.test(t.name));
        const bio = tests.filter((t) => t.patient_id === p.id && /bioimped/i.test(t.name));
        const link = links.find((l) => l.patient_id === p.id);

        const estado = (
          items: { status: string }[],
          done: string[],
          sent: string[],
        ): ScreeningItemState => {
          if (!items.length) return "pendente";
          if (items.some((i) => done.includes(i.status))) return "concluido";
          if (items.some((i) => sent.includes(i.status))) return "enviado";
          return "pendente";
        };

        return {
          patient: p,
          link,
          itens: {
            questionario: estado(qs, DONE_Q, SENT_Q),
            teste_funcional: estado(ts, DONE_T, SENT_T),
            bioimpedancia: estado(bio, DONE_T, SENT_T),
          } as Record<ScreeningItemKind, ScreeningItemState>,
          nomes: {
            questionario: qs[0]?.name ?? "—",
            teste_funcional: ts[0]?.name ?? "—",
            bioimpedancia: bio[0]?.name ?? "—",
          } as Record<ScreeningItemKind, string>,
        };
      })
      .sort((a, b) => {
        const peso = (s: Record<ScreeningItemKind, ScreeningItemState>) =>
          Object.values(s).filter((v) => v !== "concluido").length;
        return peso(b.itens) - peso(a.itens);
      });
  }, [patients, questionnaires, tests, links, busca]);

  async function gerarLink(patientId: string, patientName: string, phone?: string | null) {
    setGerando(patientId);
    try {
      // Leva junto os questionários que o médico já pediu e ainda estão em aberto.
      const pendentes = questionnaires
        .filter((q) => q.patient_id === patientId && (q.status === "solicitado" || q.status === "enviado"))
        .map((q) => q.name);
      const res = await createScreeningLink({
        data: {
          patientId,
          questionnaireName: SCREENING_DEFAULT_QUESTIONNAIRE,
          instruments: pendentes,
        },
      });
      const url = screeningUrl(window.location.origin, res.token);
      const msg = screeningWhatsAppMessage({ patientName, link: url });
      window.open(whatsappLink(phone ?? res.whatsapp, msg), "_blank", "noopener");
      toast.success(res.reused ? "Link em aberto reaproveitado." : "Link do questionário criado.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível gerar o link.");
    } finally {
      setGerando(null);
    }
  }

  const pendentes = linhas.filter((l) => Object.values(l.itens).some((v) => v !== "concluido")).length;

  return (
    <AppShell>
      <header className="mb-6">
        <h1 className="font-display text-2xl font-bold text-primary">Triagem</h1>
        <p className="text-sm text-muted-foreground">
          {pendentes} paciente(s) com algum item ainda em aberto.
        </p>
      </header>

      <Input
        value={busca}
        onChange={(e) => setBusca(e.target.value)}
        placeholder="Buscar paciente"
        className="mb-4 max-w-sm"
      />

      <div className="space-y-3">
        {linhas.map((l) => (
          <article key={l.patient.id} className="rounded-xl border border-border bg-card p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-primary">{l.patient.full_name}</h2>
                <p className="text-xs text-muted-foreground">
                  Consulta em {formatDate(l.patient.consult_date)}
                  {l.link
                    ? ` · link ${l.link.answered_at ? "respondido" : `válido até ${formatDate(l.link.expires_at)}`}`
                    : ""}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="outline"
                  disabled={gerando === l.patient.id}
                  onClick={() => void gerarLink(l.patient.id, l.patient.full_name, l.patient.whatsapp)}
                >
                  <Send className="mr-1 size-4" />
                  Enviar questionário
                </Button>
                {l.link && !l.link.answered_at && (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      void navigator.clipboard.writeText(
                        screeningUrl(window.location.origin, l.link!.token),
                      );
                      toast.success("Link copiado.");
                    }}
                  >
                    <Copy className="mr-1 size-4" />
                    Copiar link
                  </Button>
                )}
                <Button asChild size="sm" variant="ghost">
                  <Link to="/perfil-clinico/$id" params={{ id: l.patient.id }}>
                    <ClipboardCheck className="mr-1 size-4" />
                    Perfil clínico
                  </Link>
                </Button>
              </div>
            </div>

            <div className="mt-3 grid gap-2 sm:grid-cols-3">
              {(Object.keys(SCREENING_ITEM_LABEL) as ScreeningItemKind[]).map((kind) => (
                <div key={kind} className="rounded-lg border border-border/60 p-3">
                  <p className="text-xs font-medium text-muted-foreground">
                    {SCREENING_ITEM_LABEL[kind]}
                  </p>
                  <p className="truncate text-sm text-foreground">{l.nomes[kind]}</p>
                  <span
                    className={`mt-2 inline-block rounded-full px-2 py-0.5 text-xs font-medium ${SCREENING_STATE_TONE[l.itens[kind]]}`}
                  >
                    {SCREENING_STATE_LABEL[l.itens[kind]]}
                  </span>
                </div>
              ))}
            </div>
          </article>
        ))}
        {!linhas.length && (
          <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            Nenhum paciente ativo encontrado.
          </p>
        )}
      </div>
    </AppShell>
  );
}
