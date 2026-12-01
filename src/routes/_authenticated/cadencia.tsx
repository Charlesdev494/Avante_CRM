import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { CalendarClock, Save } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  useAutoFollowUps,
  useFollowupSettings,
  useSaveFollowupSettings,
  useSetFollowUpOutcome,
  usePatients,
} from "@/lib/data";
import {
  DEFAULT_NPS_DAYS,
  DEFAULT_REENGAGE_DAYS,
  FOLLOWUP_OUTCOMES,
  kindLabel,
  outcomeMeta,
  parseDays,
} from "@/lib/followup-rules";
import { formatDate } from "@/lib/domain";
import { useMyRoles } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/cadencia")({
  head: () => ({
    meta: [
      { title: "Cadência de follow-up — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Ajuste os intervalos de reengajamento e da pesquisa de satisfação e acompanhe o resultado de cada contato disparado.",
      },
      { property: "og:title", content: "Cadência de follow-up — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Intervalos configuráveis e histórico das ações automáticas da secretária IA.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Cadencia,
});

function Cadencia() {
  const { can } = useMyRoles();
  const { data: settings } = useFollowupSettings();
  const salvar = useSaveFollowupSettings();
  const { data: acoes = [] } = useAutoFollowUps();
  const { data: patients = [] } = usePatients();
  const marcar = useSetFollowUpOutcome();

  const [dias, setDias] = useState(DEFAULT_REENGAGE_DAYS.join(", "));
  const [nps, setNps] = useState(String(DEFAULT_NPS_DAYS));
  const [ativo, setAtivo] = useState(true);

  useEffect(() => {
    if (!settings) return;
    setDias((settings.reengage_days ?? DEFAULT_REENGAGE_DAYS).join(", "));
    setNps(String(settings.nps_days ?? DEFAULT_NPS_DAYS));
    setAtivo(settings.enabled);
  }, [settings]);

  const nomePaciente = useMemo(() => {
    const map = new Map(patients.map((p) => [p.id, p.full_name] as const));
    return (id: string | null) => (id ? map.get(id) ?? "Paciente" : "Paciente");
  }, [patients]);

  const podeEditar = can("admin.config");

  async function salvarAjustes() {
    const lista = parseDays(dias);
    const npsNum = Number(nps);
    if (lista.length === 0) {
      toast.error("Informe pelo menos um dia de reengajamento (ex.: 2, 7, 15, 30).");
      return;
    }
    if (!Number.isInteger(npsNum) || npsNum < 1) {
      toast.error("Informe em quantos dias após o procedimento a pesquisa deve sair.");
      return;
    }
    try {
      await salvar.mutateAsync({
        ...(settings?.id ? { id: settings.id } : {}),
        reengage_days: lista,
        nps_days: npsNum,
        enabled: ativo,
      });
      toast.success("Cadência atualizada.");
    } catch {
      toast.error("Não consegui salvar. Só o administrador pode alterar a cadência.");
    }
  }

  return (
    <AppShell>
      <header>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-primary">
          <CalendarClock className="size-6" />
          Cadência de follow-up
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Defina de quanto em quanto tempo a secretária IA cobra uma proposta parada e quando pedir
          a pesquisa de satisfação. Nenhum ajuste exige mexer no código.
        </p>
      </header>

      <section className="mt-6 rounded-xl border border-border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <Label htmlFor="dias">Dias sem resposta para reengajar</Label>
            <Input
              id="dias"
              value={dias}
              disabled={!podeEditar}
              onChange={(e) => setDias(e.target.value)}
              placeholder="2, 7, 15, 30"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Separe por vírgula. Padrão: 2, 7, 15 e 30 dias.
            </p>
          </div>
          <div>
            <Label htmlFor="nps">Pesquisa de satisfação (dias após o fechamento)</Label>
            <Input
              id="nps"
              value={nps}
              disabled={!podeEditar}
              onChange={(e) => setNps(e.target.value)}
              inputMode="numeric"
            />
            <p className="mt-1 text-xs text-muted-foreground">Padrão: 7 dias.</p>
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={ativo} disabled={!podeEditar} onCheckedChange={setAtivo} />
            Automação ligada
          </label>
          <Button onClick={salvarAjustes} disabled={!podeEditar || salvar.isPending}>
            <Save className="mr-2 size-4" />
            Salvar cadência
          </Button>
        </div>
        {!podeEditar ? (
          <p className="mt-2 text-xs text-muted-foreground">
            Só o administrador altera esses intervalos. Você pode acompanhar as ações abaixo.
          </p>
        ) : null}
      </section>

      <section className="mt-8">
        <h2 className="font-display text-lg font-semibold text-primary">Ações disparadas</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Anote o resultado de cada contato: respondeu, não respondeu ou remarcou.
        </p>

        {acoes.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Nenhuma ação automática registrada até agora.
          </p>
        ) : (
          <ul className="mt-4 space-y-3">
            {acoes.map((a) => {
              const meta = outcomeMeta(a.outcome);
              return (
                <li key={a.id} className="rounded-xl border border-border bg-card p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="font-medium text-primary">{nomePaciente(a.patient_id)}</p>
                      <p className="text-xs text-muted-foreground">
                        {kindLabel(a.kind)}
                        {a.step_day ? ` — dia ${a.step_day}` : ""} · {formatDate(a.created_at)}
                      </p>
                    </div>
                    {meta ? (
                      <span className={`rounded-full px-2 py-1 text-xs ${meta.chip}`}>
                        {meta.label}
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-sm text-muted-foreground">
                    {a.summary}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    {FOLLOWUP_OUTCOMES.map((o) => (
                      <Button
                        key={o.value}
                        size="sm"
                        variant={a.outcome === o.value ? "default" : "outline"}
                        onClick={async () => {
                          try {
                            await marcar.mutateAsync({ id: a.id, outcome: o.value });
                            toast.success("Resultado registrado.");
                          } catch {
                            toast.error("Não consegui registrar o resultado.");
                          }
                        }}
                      >
                        {o.label}
                      </Button>
                    ))}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </AppShell>
  );
}
