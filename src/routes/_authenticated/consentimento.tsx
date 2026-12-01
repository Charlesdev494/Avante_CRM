import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { ShieldCheck, Save, Eye } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { usePatients } from "@/lib/data";
import { useMyRoles } from "@/lib/auth";
import { formatDate } from "@/lib/domain";
import {
  CONSENT_METHODS,
  CONSENT_PURPOSES,
  consentMethodLabel,
  consentStatus,
  usePatientConsents,
  useSaveConsent,
  useClinicalAccessLog,
} from "@/lib/lgpd";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Checkbox } from "@/components/ui/checkbox";

export const Route = createFileRoute("/_authenticated/consentimento")({
  head: () => ({
    meta: [
      { title: "Consentimento LGPD — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Registre por paciente a data, a forma do consentimento e a finalidade dos dados coletados, e acompanhe quem abriu dados clínicos.",
      },
      { property: "og:title", content: "Consentimento LGPD — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Consentimento por paciente e registro de acesso a dados clínicos.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Consentimento,
});

const STATUS_STYLE: Record<string, string> = {
  ativo: "bg-status-ok/15 text-status-ok",
  revogado: "bg-status-late/15 text-status-late",
  ausente: "bg-status-soon/15 text-status-soon",
};

const STATUS_LABEL: Record<string, string> = {
  ativo: "Consentimento ativo",
  revogado: "Revogado",
  ausente: "Sem registro",
};

function Consentimento() {
  const { can, hasRole } = useMyRoles();
  const podeEditar = can("patients.create") || can("admin.config");
  const podeVerAcessos = hasRole("medico") || hasRole("admin");

  const { data: patients = [] } = usePatients();
  const { data: consents = [] } = usePatientConsents();
  const { data: acessos = [] } = useClinicalAccessLog(100);
  const salvar = useSaveConsent();

  const [busca, setBusca] = useState("");
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [data, setData] = useState(() => new Date().toISOString().slice(0, 10));
  const [forma, setForma] = useState<string>(CONSENT_METHODS[0].value);
  const [finalidades, setFinalidades] = useState<string[]>([...CONSENT_PURPOSES.slice(0, 3)]);
  const [observacao, setObservacao] = useState("");

  const porPaciente = useMemo(() => {
    const mapa = new Map<string, typeof consents>();
    for (const c of consents) {
      const lista = mapa.get(c.patient_id) ?? [];
      lista.push(c);
      mapa.set(c.patient_id, lista);
    }
    return mapa;
  }, [consents]);

  const lista = useMemo(() => {
    const termo = busca.trim().toLowerCase();
    return patients
      .filter((p) => !termo || p.full_name.toLowerCase().includes(termo))
      .map((p) => ({ paciente: p, status: consentStatus(porPaciente.get(p.id) ?? []) }));
  }, [patients, busca, porPaciente]);

  const pacienteAtual = patients.find((p) => p.id === selecionado) ?? null;

  function alternarFinalidade(valor: string) {
    setFinalidades((atual) =>
      atual.includes(valor) ? atual.filter((f) => f !== valor) : [...atual, valor],
    );
  }

  async function registrar() {
    if (!selecionado) return;
    if (finalidades.length === 0) {
      toast.error("Escolha ao menos uma finalidade dos dados.");
      return;
    }
    try {
      await salvar.mutateAsync({
        patient_id: selecionado,
        granted_on: data,
        method: forma,
        purposes: finalidades,
        notes: observacao.trim() || null,
      });
      toast.success("Consentimento registrado.");
      setObservacao("");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível registrar.");
    }
  }

  async function revogar(id: string, patientId: string) {
    try {
      await salvar.mutateAsync({
        id,
        patient_id: patientId,
        revoked_on: new Date().toISOString().slice(0, 10),
      });
      toast.success("Consentimento revogado.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Não foi possível revogar.");
    }
  }

  return (
    <AppShell>
      <header className="mb-5">
        <h1 className="flex items-center gap-2 font-display text-xl font-bold text-primary">
          <ShieldCheck className="size-5" />
          Consentimento LGPD
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Guarde por paciente a data, como o consentimento foi dado e para que os dados podem ser
          usados.
        </p>
      </header>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
        <section className="rounded-xl border border-border bg-card p-4">
          <Input
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar paciente pelo nome"
            className="mb-3"
          />
          <ul className="divide-y divide-border">
            {lista.map(({ paciente, status }) => {
              const registros = porPaciente.get(paciente.id) ?? [];
              return (
                <li key={paciente.id} className="py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-primary">{paciente.full_name}</p>
                      <p className="text-xs text-muted-foreground">
                        {status.consent
                          ? `${consentMethodLabel(status.consent.method)} · ${formatDate(status.consent.granted_on)}`
                          : "Nenhum consentimento registrado"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[11px] font-semibold ${STATUS_STYLE[status.kind]}`}
                      >
                        {STATUS_LABEL[status.kind]}
                      </span>
                      {podeEditar ? (
                        <Button
                          size="sm"
                          variant={selecionado === paciente.id ? "default" : "outline"}
                          onClick={() => setSelecionado(paciente.id)}
                        >
                          Registrar
                        </Button>
                      ) : null}
                    </div>
                  </div>
                  {registros.length > 0 ? (
                    <ul className="mt-2 space-y-1 text-xs text-muted-foreground">
                      {registros.map((c) => (
                        <li key={c.id} className="flex flex-wrap items-center gap-2">
                          <span>
                            {formatDate(c.granted_on)} · {consentMethodLabel(c.method)} ·{" "}
                            {c.purposes.join("; ")}
                          </span>
                          {c.revoked_on ? (
                            <span className="text-status-late">
                              revogado em {formatDate(c.revoked_on)}
                            </span>
                          ) : podeEditar ? (
                            <button
                              type="button"
                              className="underline"
                              onClick={() => void revogar(c.id, c.patient_id)}
                            >
                              revogar
                            </button>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </li>
              );
            })}
            {lista.length === 0 ? (
              <li className="py-6 text-sm text-muted-foreground">Nenhum paciente encontrado.</li>
            ) : null}
          </ul>
        </section>

        <aside className="space-y-4">
          {podeEditar ? (
            <section className="rounded-xl border border-border bg-card p-4">
              <h2 className="mb-3 font-display text-base font-semibold text-primary">
                Novo consentimento
              </h2>
              {pacienteAtual ? (
                <div className="space-y-3">
                  <p className="text-sm font-semibold">{pacienteAtual.full_name}</p>
                  <div>
                    <Label htmlFor="data">Data do consentimento</Label>
                    <Input
                      id="data"
                      type="date"
                      value={data}
                      onChange={(e) => setData(e.target.value)}
                    />
                  </div>
                  <div>
                    <Label htmlFor="forma">Forma do consentimento</Label>
                    <select
                      id="forma"
                      value={forma}
                      onChange={(e) => setForma(e.target.value)}
                      className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                    >
                      {CONSENT_METHODS.map((m) => (
                        <option key={m.value} value={m.value}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <Label>Finalidade dos dados</Label>
                    <div className="mt-2 space-y-2">
                      {CONSENT_PURPOSES.map((p) => (
                        <label key={p} className="flex items-start gap-2 text-sm">
                          <Checkbox
                            checked={finalidades.includes(p)}
                            onCheckedChange={() => alternarFinalidade(p)}
                          />
                          <span>{p}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                  <div>
                    <Label htmlFor="obs">Observação</Label>
                    <Textarea
                      id="obs"
                      value={observacao}
                      onChange={(e) => setObservacao(e.target.value)}
                      placeholder="Ex.: consentimento verbal registrado por telefone às 14h."
                      rows={3}
                    />
                  </div>
                  <Button onClick={() => void registrar()} disabled={salvar.isPending}>
                    <Save className="size-4" />
                    Salvar consentimento
                  </Button>
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Escolha um paciente na lista para registrar o consentimento.
                </p>
              )}
            </section>
          ) : null}

          {podeVerAcessos ? (
            <section className="rounded-xl border border-border bg-card p-4">
              <h2 className="mb-3 flex items-center gap-2 font-display text-base font-semibold text-primary">
                <Eye className="size-4" />
                Quem abriu dados clínicos
              </h2>
              <ul className="space-y-2 text-xs text-muted-foreground">
                {acessos.map((a) => (
                  <li key={a.id} className="border-b border-border pb-2 last:border-0">
                    <span className="font-semibold text-foreground">
                      {a.user_label ?? "Usuário"}
                    </span>{" "}
                    abriu {a.resource} de {a.patient_label ?? "paciente"} em{" "}
                    {new Date(a.created_at).toLocaleString("pt-BR")}
                  </li>
                ))}
                {acessos.length === 0 ? <li>Nenhum acesso registrado ainda.</li> : null}
              </ul>
            </section>
          ) : null}
        </aside>
      </div>
    </AppShell>
  );
}
