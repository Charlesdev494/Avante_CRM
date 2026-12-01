import { createFileRoute } from "@tanstack/react-router";
import {
  buildExecutiveDigest,
  buildGeneralDigest,
  buildOwnerDigest,
  sendDigestEmail,
  weekStart,
  type DigestScope,
} from "@/lib/digest.server";

/** Máximo de destinatários por execução. */
const BATCH = 40;

/**
 * Job semanal: envia o resumo por e-mail aos responsáveis que ativaram a opção.
 * Chamado pelo agendador com o cabeçalho x-cron-token.
 */
export const Route = createFileRoute("/api/public/hooks/weekly-digest")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const secret = process.env["CRON_TOKEN"] ?? process.env["IARA_WEBHOOK_TOKEN"];
        if (!secret) return new Response("Canal indisponível.", { status: 503 });
        if (request.headers.get("x-cron-token") !== secret) {
          return new Response("Não autorizado.", { status: 401 });
        }

        const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
        const semana = weekStart();

        const { data: destinatarios } = await supabaseAdmin
          .from("weekly_digest_settings")
          .select("user_id, email, scope, enabled")
          .eq("enabled", true)
          .limit(BATCH);

        let enviados = 0;
        let pendentes = 0;
        let geralCache: { subject: string; html: string } | null = null;
        let execCache: { subject: string; html: string } | null = null;

        for (const d of destinatarios ?? []) {
          const scope = (d.scope as DigestScope) ?? "meus_pacientes";

          // Não repete o envio da mesma semana para o mesmo destinatário.
          const { data: jaEnviado } = await supabaseAdmin
            .from("weekly_digest_log")
            .select("id")
            .eq("recipient", d.email)
            .eq("week_start", semana)
            .eq("scope", scope)
            .maybeSingle();
          if (jaEnviado) continue;

          let conteudo: { subject: string; html: string };
          if (scope === "executivo") {
            execCache = execCache ?? (await buildExecutiveDigest(supabaseAdmin));
            conteudo = execCache;
          } else if (scope === "geral") {
            geralCache = geralCache ?? (await buildGeneralDigest(supabaseAdmin));
            conteudo = geralCache;
          } else {
            conteudo = await buildOwnerDigest(supabaseAdmin, d.user_id);
          }

          const resultado = await sendDigestEmail(d.email, conteudo.subject, conteudo.html);
          if (resultado.sent) enviados += 1;
          else pendentes += 1;

          await supabaseAdmin.from("weekly_digest_log").insert({
            recipient: d.email,
            week_start: semana,
            scope,
            status: resultado.sent ? "enviado" : "pendente",
            detail: resultado.sent ? null : resultado.reason,
          });
        }

        return Response.json({ ok: true, semana, enviados, pendentes });
      },
    },
  },
});
