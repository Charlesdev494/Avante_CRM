import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, HeartPulse, ClipboardList, FlaskConical, FileText } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  usePatient,
  useQuestionnaires,
  useFunctionalTests,
  usePackageSales,
  useSavePackageSale,
  type PackageSale,
} from "@/lib/data";
import { generateProposalDraft } from "@/lib/proposal-draft.functions";
import { formatPrice, saleStatusMeta } from "@/lib/packages";
import { useQuestionnaireResponses } from "@/lib/screening-data";
import { useMyRoles } from "@/lib/auth";
import { useLogClinicalAccess } from "@/lib/lgpd";
import { SCREENING_QUESTIONS } from "@/lib/screening";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/_authenticated/perfil-clinico/$id")({
  head: () => ({
    meta: [
      { title: "Perfil clínico consolidado — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Resumo único com respostas de questionário, testes funcionais e bioimpedância do paciente, visível apenas para médico e administrador.",
      },
      { property: "og:title", content: "Perfil clínico consolidado — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Tudo o que já foi colhido sobre o paciente em uma leitura só.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PerfilClinico,
});

function Secao({
  icone,
  titulo,
  children,
}: {
  icone: React.ReactNode;
  titulo: string;
  children: React.ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-primary">
        {icone}
        {titulo}
      </h2>
      {children}
    </section>
  );
}

function PerfilClinico() {
  const { id } = Route.useParams();
  const { roles, isLoading: loadingRoles } = useMyRoles();
  const permitido = roles.includes("medico") || roles.includes("admin");

  const { data: patient } = usePatient(id);
  const { data: questionnaires = [] } = useQuestionnaires(id);
  const { data: tests = [] } = useFunctionalTests(id);
  const { data: responses = [] } = useQuestionnaireResponses(id);

  useLogClinicalAccess({
    patientId: permitido ? id : undefined,
    patientLabel: patient?.full_name ?? null,
    resource: "perfil clínico consolidado",
    enabled: permitido,
  });

  const bio = useMemo(() => tests.filter((t) => /bioimped/i.test(t.name)), [tests]);
  const funcionais = useMemo(() => tests.filter((t) => !/bioimped/i.test(t.name)), [tests]);

  if (loadingRoles) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">Carregando…</p>
      </AppShell>
    );
  }

  if (!permitido) {
    return (
      <AppShell>
        <h1 className="font-display text-xl font-bold text-primary">Acesso restrito</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Este resumo reúne dados clínicos e está disponível apenas para o médico e para o administrador.
        </p>
      </AppShell>
    );
  }

  const label = (qid: string) => SCREENING_QUESTIONS.find((q) => q.id === qid)?.label ?? qid;

  return (
    <AppShell>
      <div className="mb-4 flex items-center gap-2">
        <Button asChild size="sm" variant="ghost">
          <Link to="/triagem">
            <ArrowLeft className="mr-1 size-4" />
            Voltar
          </Link>
        </Button>
      </div>

      <header className="mb-6">
        <h1 className="font-display text-2xl font-bold text-primary">
          {patient?.full_name ?? "Paciente"}
        </h1>
        <p className="text-sm text-muted-foreground">
          Perfil clínico consolidado
          {patient?.consult_date ? ` · consulta em ${formatDate(patient.consult_date)}` : ""}
          {patient?.main_condition ? ` · ${patient.main_condition}` : ""}
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-2">
        <Secao icone={<ClipboardList className="size-4" />} titulo="Respostas de questionário">
          {responses.length ? (
            <div className="space-y-4">
              {responses.map((r) => (
                <div key={r.id} className="rounded-lg border border-border/60 p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-medium text-foreground">{r.questionnaire_name}</p>
                    <span className="text-xs text-muted-foreground">
                      {formatDate(r.submitted_at)}
                      {r.score != null ? ` · gravidade ${r.score}/10` : ""}
                    </span>
                  </div>
                  <dl className="mt-2 space-y-1 text-sm">
                    {Object.entries(r.payload ?? {}).map(([k, v]) => (
                      <div key={k} className="grid gap-0.5">
                        <dt className="text-xs text-muted-foreground">{label(k)}</dt>
                        <dd className="text-foreground">{String(v)}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">
              Nenhuma resposta recebida pelo link até agora.
            </p>
          )}

          {questionnaires.length > 0 && (
            <ul className="mt-4 space-y-1 text-xs text-muted-foreground">
              {questionnaires.map((q) => (
                <li key={q.id}>
                  {q.name} — {q.status.replace(/_/g, " ")}
                  {q.result_link ? " · resultado anexado" : ""}
                </li>
              ))}
            </ul>
          )}
        </Secao>

        <div className="space-y-4">
          <Secao icone={<FlaskConical className="size-4" />} titulo="Testes funcionais">
            {funcionais.length ? (
              <ul className="space-y-2 text-sm">
                {funcionais.map((t) => (
                  <li key={t.id} className="rounded-lg border border-border/60 p-3">
                    <p className="font-medium text-foreground">{t.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {t.status.replace(/_/g, " ")}
                      {t.elapsed_seconds ? ` · ${t.elapsed_seconds}s` : ""}
                    </p>
                    {t.result_text && <p className="mt-1 text-sm">{t.result_text}</p>}
                    {t.ai_report && (
                      <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">
                        {t.ai_report}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhum teste funcional registrado.</p>
            )}
          </Secao>

          <Secao icone={<HeartPulse className="size-4" />} titulo="Bioimpedância">
            {bio.length ? (
              <ul className="space-y-2 text-sm">
                {bio.map((t) => (
                  <li key={t.id} className="rounded-lg border border-border/60 p-3">
                    <p className="text-xs text-muted-foreground">{t.status.replace(/_/g, " ")}</p>
                    {t.result_file_path && <p className="mt-1 text-xs">Laudo anexado.</p>}
                    {t.ai_report && (
                      <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted p-2 text-xs">
                        {t.ai_report}
                      </p>
                    )}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">Nenhuma bioimpedância registrada.</p>
            )}
          </Secao>
        </div>
      </div>

      <div className="mt-4">
        <PropostaPanel patientId={id} />
      </div>
    </AppShell>
  );
}

function PropostaPanel({ patientId }: { patientId: string }) {
  const { data: sales = [] } = usePackageSales(patientId);
  const salvar = useSavePackageSale();
  const gerar = useServerFn(generateProposalDraft);
  const [busy, setBusy] = useState(false);

  const relevantes = sales.filter((s) => s.status === "rascunho" || s.status === "aprovada_medico");

  async function gerarRascunho() {
    setBusy(true);
    try {
      await gerar({ data: { patientId } });
      toast.success("Rascunho gerado. Revise antes de aprovar.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Não foi possível gerar o rascunho.");
    } finally {
      setBusy(false);
    }
  }

  async function aprovar(sale: PackageSale) {
    await salvar.mutateAsync({
      id: sale.id,
      patient_id: sale.patient_id,
      package_name: sale.package_name,
      status: "aprovada_medico",
      doctor_approved: true,
      sent_to_commercial_at: new Date().toISOString(),
    });
    toast.success("Proposta aprovada e liberada para o comercial.");
  }

  return (
    <Secao icone={<FileText className="size-4" />} titulo="Proposta de tratamento">
      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={gerarRascunho} disabled={busy}>
          {busy ? "Gerando…" : "Gerar rascunho de proposta"}
        </Button>
        <p className="text-xs text-muted-foreground">
          A IA apenas sugere. A proposta só vai para o comercial quando você clicar em “Aprovar
          proposta”.
        </p>
      </div>

      {relevantes.length === 0 ? (
        <p className="mt-4 text-sm text-muted-foreground">Nenhum rascunho gerado ainda.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {relevantes.map((sale) => {
            const meta = saleStatusMeta(sale.status);
            return (
              <li key={sale.id} className="rounded-lg border border-border/60 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="font-medium text-foreground">{sale.package_name}</p>
                  <span className={`rounded-full px-2 py-0.5 text-xs ${meta.chip}`}>
                    {meta.label}
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">{formatPrice(sale.price_cents)}</p>
                {sale.ai_draft && (
                  <p className="mt-2 whitespace-pre-wrap rounded-md bg-muted p-2 text-sm">
                    {sale.ai_draft}
                  </p>
                )}
                {sale.status === "rascunho" && (
                  <Button
                    className="mt-3"
                    size="sm"
                    onClick={() => aprovar(sale)}
                    disabled={salvar.isPending}
                  >
                    Aprovar proposta
                  </Button>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </Secao>
  );
}
