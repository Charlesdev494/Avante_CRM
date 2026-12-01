import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";
import { WEARABLE_AUTH_DAYS } from "@/lib/wearables";

const Input = z.object({ connectionId: z.string().uuid() });

/** Nunca deixa a dependência externa travar a tela: tempo limite curto e erro tratado. */
async function fetchWithTimeout(url: string, init: RequestInit, ms = 8000) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  try {
    return await fetch(url, { ...init, signal: ctrl.signal });
  } finally {
    clearTimeout(timer);
  }
}

function aggregatorConfig() {
  const terra = process.env["TERRA_API_KEY"];
  const terraDev = process.env["TERRA_DEV_ID"];
  const spike = process.env["SPIKE_API_KEY"];
  if (terra && terraDev) return { name: "terra" as const, key: terra, devId: terraDev };
  if (spike) return { name: "spike" as const, key: spike, devId: null };
  return null;
}

/**
 * Pede ao agregador um link de autorização de uso único para o paciente.
 * O paciente abre o link no celular e autoriza na tela do próprio fabricante:
 * nenhuma senha passa pela clínica.
 */
export const requestWearableAuthLink = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => Input.parse(input))
  .handler(async ({ data, context }) => {
    const { supabase } = context;

    const { data: conn, error } = await supabase
      .from("wearable_connections")
      .select("id, patient_id, brand, manual_only")
      .eq("id", data.connectionId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    if (!conn) throw new Error("Conexão não encontrada.");
    if (conn.manual_only) {
      throw new Error("Esta marca não tem sincronização automática: use o registro manual.");
    }

    const cfg = aggregatorConfig();
    if (!cfg) {
      throw new Error(
        "A sincronização automática ainda não está ligada: falta a chave do agregador. Enquanto isso, use o registro manual das noites.",
      );
    }

    const expiresAt = new Date(Date.now() + WEARABLE_AUTH_DAYS * 86_400_000).toISOString();

    try {
      const url =
        cfg.name === "terra"
          ? "https://api.tryterra.co/v2/auth/generateWidgetSession"
          : "https://app-api.spikeapi.com/v3/auth/link";

      const headers: Record<string, string> =
        cfg.name === "terra"
          ? { "x-api-key": cfg.key, "dev-id": cfg.devId ?? "", "Content-Type": "application/json" }
          : { Authorization: `Bearer ${cfg.key}`, "Content-Type": "application/json" };

      const res = await fetchWithTimeout(url, {
        method: "POST",
        headers,
        body: JSON.stringify({ reference_id: conn.patient_id, language: "pt" }),
      });

      const body = await res.text();
      if (!res.ok) throw new Error(`Agregador respondeu ${res.status}: ${body}`);

      const parsed = JSON.parse(body) as { url?: string; auth_url?: string; user_id?: string };
      const authUrl = parsed.url ?? parsed.auth_url;
      if (!authUrl) throw new Error("O agregador não devolveu o link de autorização.");

      await supabase
        .from("wearable_connections")
        .update({
          status: "pendente",
          aggregator: cfg.name,
          auth_url: authUrl,
          auth_expires_at: expiresAt,
          external_user_id: parsed.user_id ?? null,
          last_error: null,
        })
        .eq("id", conn.id);

      return { authUrl, expiresAt };
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao falar com o agregador.";
      await supabase
        .from("wearable_connections")
        .update({ last_error: message })
        .eq("id", conn.id);
      throw new Error(message);
    }
  });
