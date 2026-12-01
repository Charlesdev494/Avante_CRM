import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Watch, Link2, Copy, RefreshCw, PlugZap } from "lucide-react";
import {
  useWearableConnections,
  useWearableNights,
  useSaveWearableConnection,
  useSaveWearableNight,
  useWearableEligibility,
  useSavePatient,
} from "@/lib/data";
import { requestWearableAuthLink } from "@/lib/wearables.functions";
import {
  WEARABLE_BRANDS,
  WEARABLE_AUTH_DAYS,
  brandIsSynced,
  brandLabel,
  statusMeta,
  authExpired,
  formatDuration,
  nightsSummary,
  type WearableConnection,
} from "@/lib/wearables";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

/**
 * Dispositivo vestível do plano premium. Fica ao lado do diário manual e do
 * ISI, nunca no lugar deles: se o agregador estiver fora do ar, o resto do
 * painel de sono continua funcionando normalmente.
 */
export function WearablePanel({ patientId, canEdit }: { patientId: string; canEdit: boolean }) {
  const { eligible, manual } = useWearableEligibility(patientId);
  const { data: conexoes = [] } = useWearableConnections(patientId);
  const { data: noites = [] } = useWearableNights(patientId);
  const salvarConexao = useSaveWearableConnection();
  const salvarPaciente = useSavePatient();
  const [marca, setMarca] = useState("oura");

  const resumo = nightsSummary(noites);

  if (!eligible) {
    return (
      <div className="mt-3 rounded-lg border border-dashed border-border p-4">
        <p className="text-sm font-medium text-foreground">Dispositivo vestível (premium)</p>
        <p className="mt-1 text-sm text-muted-foreground">
          Este recurso é do plano superior e tem custo por paciente conectado. Este paciente ainda
          não está liberado.
        </p>
        {canEdit && (
          <Button
            variant="outline"
            size="sm"
            className="mt-3"
            onClick={() =>
              salvarPaciente.mutate(
                { id: patientId, premium_wearable: true },
                {
                  onSuccess: () => toast.success("Plano premium liberado para este paciente"),
                  onError: () => toast.error("Não foi possível liberar"),
                },
              )
            }
          >
            Liberar plano premium
          </Button>
        )}
      </div>
    );
  }

  function adicionar() {
    salvarConexao.mutate(
      {
        patient_id: patientId,
        brand: marca,
        manual_only: !brandIsSynced(marca),
        status: "pendente",
      },
      {
        onSuccess: () => toast.success("Aparelho adicionado"),
        onError: () => toast.error("Não foi possível adicionar o aparelho"),
      },
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-primary">
          <Watch className="size-4" /> Dispositivo vestível (premium)
        </p>
        <p className="text-xs text-muted-foreground">
          {resumo.nights} noite(s) recebida(s)
          {resumo.avgTotal != null ? ` · média ${formatDuration(resumo.avgTotal)} dormidos` : ""}
          {resumo.avgLatency != null
            ? ` · ${Math.round(resumo.avgLatency)} min para adormecer`
            : ""}
        </p>
      </div>

      <p className="mt-2 text-xs text-muted-foreground">
        Complementa o diário manual e os questionários — nunca substitui.
        {manual ? " Liberado manualmente." : " Liberado pelo pacote premium fechado."}
      </p>

      {canEdit && (
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <div className="space-y-1">
            <Label className="text-[11px]">Marca do aparelho</Label>
            <Select value={marca} onValueChange={setMarca}>
              <SelectTrigger className="w-64">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {WEARABLE_BRANDS.map((b) => (
                  <SelectItem key={b.value} value={b.value}>
                    {b.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button variant="outline" onClick={adicionar} disabled={salvarConexao.isPending}>
            <PlugZap className="size-4" /> Adicionar aparelho
          </Button>
        </div>
      )}

      <div className="mt-3 grid gap-2">
        {conexoes.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum aparelho cadastrado.</p>
        ) : (
          conexoes.map((c) => <ConnectionRow key={c.id} conn={c} canEdit={canEdit} />)
        )}
      </div>

      {noites.length > 0 && (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="text-muted-foreground">
              <tr>
                <th className="py-1 pr-3">Noite</th>
                <th className="py-1 pr-3">Total</th>
                <th className="py-1 pr-3">Profundo</th>
                <th className="py-1 pr-3">REM</th>
                <th className="py-1 pr-3">Latência</th>
                <th className="py-1 pr-3">Despertares</th>
                <th className="py-1 pr-3">FC média</th>
                <th className="py-1">Origem</th>
              </tr>
            </thead>
            <tbody>
              {noites.map((n) => (
                <tr key={n.id} className="border-t border-border/60">
                  <td className="py-1 pr-3">{formatDate(n.night_date)}</td>
                  <td className="py-1 pr-3">{formatDuration(n.total_minutes)}</td>
                  <td className="py-1 pr-3">{formatDuration(n.deep_minutes)}</td>
                  <td className="py-1 pr-3">{formatDuration(n.rem_minutes)}</td>
                  <td className="py-1 pr-3">
                    {n.latency_minutes != null ? `${n.latency_minutes} min` : "—"}
                  </td>
                  <td className="py-1 pr-3">{n.awakenings ?? "—"}</td>
                  <td className="py-1 pr-3">{n.avg_heart_rate ?? "—"}</td>
                  <td className="py-1">{n.source === "manual" ? "Registro manual" : "Aparelho"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {canEdit && <ManualNightForm patientId={patientId} />}
    </div>
  );
}

function ConnectionRow({ conn, canEdit }: { conn: WearableConnection; canEdit: boolean }) {
  const meta = statusMeta(conn.status);
  const salvar = useSaveWearableConnection();
  const gerarLink = useServerFn(requestWearableAuthLink);
  const [busy, setBusy] = useState(false);
  const expirado = authExpired(conn);

  async function autorizar() {
    setBusy(true);
    try {
      const res = await gerarLink({ data: { connectionId: conn.id } });
      await navigator.clipboard.writeText(res.authUrl).catch(() => undefined);
      toast.success(`Link copiado. Vale ${WEARABLE_AUTH_DAYS} dias.`);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "O agregador não respondeu. Tente novamente.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="rounded-md border border-border/60 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="text-sm font-medium text-foreground">{brandLabel(conn.brand)}</p>
          <p className="text-xs text-muted-foreground">
            {conn.last_sync_at
              ? `Última sincronização em ${formatDate(conn.last_sync_at)}`
              : "Sem sincronização até agora"}
            {conn.manual_only ? " · só registro manual" : ""}
            {expirado ? " · link de autorização vencido" : ""}
          </p>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-xs ${meta.chip}`}>{meta.label}</span>
      </div>

      {conn.last_error && (
        <p className="mt-2 rounded bg-muted p-2 text-xs text-muted-foreground">
          Última tentativa falhou: {conn.last_error}
        </p>
      )}

      {canEdit && (
        <div className="mt-2 flex flex-wrap gap-2">
          {!conn.manual_only && conn.status !== "conectado" && (
            <Button size="sm" variant="outline" onClick={() => void autorizar()} disabled={busy}>
              {busy ? (
                <RefreshCw className="size-4 animate-spin" />
              ) : (
                <Link2 className="size-4" />
              )}
              {conn.auth_url && !expirado ? "Gerar novo link" : "Gerar link de autorização"}
            </Button>
          )}
          {conn.auth_url && !expirado && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                void navigator.clipboard.writeText(conn.auth_url as string);
                toast.success("Link copiado para enviar ao paciente");
              }}
            >
              <Copy className="size-4" /> Copiar link
            </Button>
          )}
          {conn.status === "conectado" && (
            <Button
              size="sm"
              variant="ghost"
              onClick={() =>
                salvar.mutate({
                  id: conn.id,
                  patient_id: conn.patient_id,
                  status: "desconectado",
                  disconnected_at: new Date().toISOString(),
                })
              }
            >
              Desconectar
            </Button>
          )}
        </div>
      )}
    </div>
  );
}

function ManualNightForm({ patientId }: { patientId: string }) {
  const salvar = useSaveWearableNight();
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [total, setTotal] = useState("");
  const [latency, setLatency] = useState("");
  const [awakenings, setAwakenings] = useState("");

  const num = (v: string) => (v === "" ? null : Number(v));

  return (
    <div className="mt-4 grid items-end gap-2 rounded-md border border-dashed border-border p-3 sm:grid-cols-5">
      <div className="space-y-1">
        <Label className="text-[11px]">Noite</Label>
        <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label className="text-[11px]">Dormiu (min)</Label>
        <Input type="number" min={0} value={total} onChange={(e) => setTotal(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label className="text-[11px]">Latência (min)</Label>
        <Input type="number" min={0} value={latency} onChange={(e) => setLatency(e.target.value)} />
      </div>
      <div className="space-y-1">
        <Label className="text-[11px]">Despertares</Label>
        <Input
          type="number"
          min={0}
          value={awakenings}
          onChange={(e) => setAwakenings(e.target.value)}
        />
      </div>
      <Button
        variant="outline"
        disabled={salvar.isPending}
        onClick={() =>
          salvar.mutate(
            {
              patient_id: patientId,
              night_date: date,
              total_minutes: num(total),
              latency_minutes: num(latency),
              awakenings: num(awakenings),
            },
            {
              onSuccess: () => {
                toast.success("Noite registrada");
                setTotal("");
                setLatency("");
                setAwakenings("");
              },
              onError: () => toast.error("Não foi possível registrar a noite"),
            },
          )
        }
      >
        Registrar noite manual
      </Button>
    </div>
  );
}
