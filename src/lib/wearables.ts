/**
 * Dispositivo vestível (plano premium).
 *
 * A clínica não integra cada fabricante: usa um agregador (Terra ou Spike) que
 * já conecta anel Oura, Fitbit, Garmin, Apple Watch e Samsung Health por uma
 * única porta de entrada. Como o agregador cobra por paciente ativo, o recurso
 * fica preso ao plano premium.
 *
 * Xiaomi/Amazfit não têm suporte nesses agregadores: entram apenas como
 * registro manual, sem sincronização automática.
 */

export type WearableStatus = "pendente" | "conectado" | "desconectado";

export const WEARABLE_STATUSES: { value: WearableStatus; label: string; chip: string }[] = [
  { value: "conectado", label: "Conectado", chip: "bg-emerald-100 text-emerald-800" },
  { value: "pendente", label: "Pendente", chip: "bg-amber-100 text-amber-900" },
  { value: "desconectado", label: "Desconectado", chip: "bg-muted text-muted-foreground" },
];

export function statusMeta(status: string) {
  return (
    WEARABLE_STATUSES.find((s) => s.value === status) ?? {
      value: "pendente" as WearableStatus,
      label: status,
      chip: "bg-muted text-muted-foreground",
    }
  );
}

export interface WearableBrand {
  value: string;
  label: string;
  /** false = só registro manual (o agregador não cobre a marca). */
  synced: boolean;
}

export const WEARABLE_BRANDS: WearableBrand[] = [
  { value: "oura", label: "Anel Oura", synced: true },
  { value: "fitbit", label: "Fitbit", synced: true },
  { value: "garmin", label: "Garmin", synced: true },
  { value: "apple", label: "Apple Watch", synced: true },
  { value: "samsung", label: "Samsung Health", synced: true },
  { value: "xiaomi", label: "Xiaomi / Amazfit (só registro manual)", synced: false },
  { value: "outro", label: "Outro aparelho (só registro manual)", synced: false },
];

export function brandLabel(value: string) {
  return WEARABLE_BRANDS.find((b) => b.value === value)?.label ?? value;
}

export function brandIsSynced(value: string) {
  return WEARABLE_BRANDS.find((b) => b.value === value)?.synced ?? false;
}

/** Agregadores possíveis. A escolha final é do administrador. */
export const WEARABLE_AGGREGATORS = [
  { value: "terra", label: "Terra" },
  { value: "spike", label: "Spike" },
];

/** Validade do link de autorização enviado ao paciente. */
export const WEARABLE_AUTH_DAYS = 7;

export interface WearableConnection {
  id: string;
  patient_id: string;
  brand: string;
  aggregator: string | null;
  status: WearableStatus;
  manual_only: boolean;
  external_user_id: string | null;
  auth_url: string | null;
  auth_expires_at: string | null;
  last_sync_at: string | null;
  last_error: string | null;
  connected_at: string | null;
  disconnected_at: string | null;
  notes: string | null;
  created_at: string;
}

export interface WearableNight {
  id: string;
  connection_id: string | null;
  patient_id: string;
  night_date: string;
  total_minutes: number | null;
  deep_minutes: number | null;
  light_minutes: number | null;
  rem_minutes: number | null;
  awake_minutes: number | null;
  latency_minutes: number | null;
  awakenings: number | null;
  avg_heart_rate: number | null;
  source: string;
  created_at: string;
}

export function minutesToHours(min: number | null | undefined) {
  if (min == null) return null;
  return min / 60;
}

export function formatDuration(min: number | null | undefined) {
  if (min == null) return "—";
  const h = Math.floor(min / 60);
  const m = Math.round(min % 60);
  return h ? `${h}h${String(m).padStart(2, "0")}` : `${m}min`;
}

/** Médias das noites trazidas pelo aparelho, para leitura rápida. */
export function nightsSummary(nights: WearableNight[]) {
  const avg = (list: (number | null)[]) => {
    const nums = list.filter((n): n is number => typeof n === "number");
    return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
  };
  return {
    nights: nights.length,
    avgTotal: avg(nights.map((n) => n.total_minutes)),
    avgDeep: avg(nights.map((n) => n.deep_minutes)),
    avgRem: avg(nights.map((n) => n.rem_minutes)),
    avgLatency: avg(nights.map((n) => n.latency_minutes)),
    avgAwakenings: avg(nights.map((n) => n.awakenings)),
    avgHeartRate: avg(nights.map((n) => n.avg_heart_rate)),
  };
}

/** O link de autorização venceu e precisa ser reenviado. */
export function authExpired(c: WearableConnection) {
  return (
    c.status === "pendente" && !!c.auth_expires_at && new Date(c.auth_expires_at) < new Date()
  );
}
