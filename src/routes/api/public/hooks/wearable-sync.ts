import { createFileRoute } from "@tanstack/react-router";

/**
 * Recebe do agregador (Terra/Spike) a autorização concluída e as noites de sono.
 * A tela nunca chama o agregador ao carregar: os dados chegam por aqui e ficam
 * gravados no nosso banco, então uma queda do agregador não trava o painel.
 */
export const Route = createFileRoute("/api/public/hooks/wearable-sync")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["WEARABLE_WEBHOOK_SECRET"];
        if (!secret) return new Response("Webhook não configurado", { status: 503 });

        const provided =
          request.headers.get("x-webhook-secret") ??
          request.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ??
          "";
        if (provided !== secret) return new Response("Assinatura inválida", { status: 401 });

        let payload: {
          reference_id?: string;
          patient_id?: string;
          status?: string;
          external_user_id?: string;
          nights?: {
            night_date: string;
            total_minutes?: number | null;
            deep_minutes?: number | null;
            light_minutes?: number | null;
            rem_minutes?: number | null;
            awake_minutes?: number | null;
            latency_minutes?: number | null;
            awakenings?: number | null;
            avg_heart_rate?: number | null;
          }[];
        };
        try {
          payload = await request.json();
        } catch {
          return new Response("Corpo inválido", { status: 400 });
        }

        const patientId = payload.patient_id ?? payload.reference_id;
        if (!patientId) return new Response("Paciente não informado", { status: 400 });

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

        const { data: conn } = await supabaseAdmin
          .from("wearable_connections")
          .select("id")
          .eq("patient_id", patientId)
          .neq("status", "desconectado")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        if (!conn) return new Response("Conexão não encontrada", { status: 404 });

        const now = new Date().toISOString();
        await supabaseAdmin
          .from("wearable_connections")
          .update({
            status: payload.status === "desconectado" ? "desconectado" : "conectado",
            connected_at: now,
            last_sync_at: now,
            external_user_id: payload.external_user_id ?? null,
            last_error: null,
          })
          .eq("id", conn.id);

        const nights = payload.nights ?? [];
        if (nights.length) {
          const rows = nights.map((n) => ({
            ...n,
            patient_id: patientId,
            connection_id: conn.id,
            source: "dispositivo",
          }));
          const { error } = await supabaseAdmin
            .from("wearable_sleep_nights")
            .upsert(rows, { onConflict: "patient_id,night_date,source" });
          if (error) return new Response(error.message, { status: 500 });
        }

        return new Response(JSON.stringify({ ok: true, nights: nights.length }), {
          headers: { "content-type": "application/json" },
        });
      },
    },
  },
});
