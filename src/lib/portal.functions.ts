import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const norm = (s: string) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Equipe clínica gera o código de convite do paciente (vale até ser usado). */
export const createPortalInvite = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ patientId: z.string().uuid() }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: ok } = await context.supabase.rpc("can_access_patient" as never, { _patient_id: data.patientId } as never);
    if (!ok) throw new Error("Sem acesso a este paciente.");
    const code = Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("") +
      "-" + Array.from(crypto.getRandomValues(new Uint8Array(4)), (b) => "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"[b % 32]).join("");
    const { error } = await context.supabase.from("patients").update({ portal_invite_code: code } as never).eq("id", data.patientId);
    if (error) throw new Error(error.message);
    return { code };
  });

/** O paciente, já com conta, digita o código e a conta fica ligada à ficha dele. */
export const linkPatientAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((i: unknown) => z.object({ code: z.string().trim().min(6).max(20) }).parse(i))
  .handler(async ({ data, context }) => {
    const { data: staff } = await context.supabase.rpc("is_staff" as never, { _user_id: context.userId } as never);
    if (staff) throw new Error("Contas da equipe não podem ser ligadas a um paciente.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: p } = await supabaseAdmin
      .from("patients")
      .select("id")
      .eq("portal_invite_code" as never, data.code.toUpperCase())
      .maybeSingle();
    if (!p) throw new Error("Código inválido ou já usado. Peça um novo à clínica.");
    const { error } = await supabaseAdmin.from("patient_accounts" as never).insert({ user_id: context.userId, patient_id: p.id } as never);
    if (error) throw new Error(/duplicate/i.test(error.message) ? "Esta conta ou ficha já está ligada." : error.message);
    await supabaseAdmin.from("patients").update({ portal_invite_code: null } as never).eq("id", p.id);
    return { ok: true };
  });

type Rep = { id: string; kind?: string; status: string; patient_md: string | null; edited_md: string | null; approved_at: string | null; created_at: string };

/** Tudo o que o paciente pode ver — sempre só da ficha ligada à conta dele e só o que foi liberado. */
export const getPortalData = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: acc } = await context.supabase
      .from("patient_accounts" as never)
      .select("patient_id")
      .eq("user_id", context.userId)
      .maybeSingle();
    const pid = (acc as { patient_id: string } | null)?.patient_id;
    if (!pid) return { linked: false as const };

    const { supabaseAdmin: db } = await import("@/integrations/supabase/client.server");
    const today = new Date().toISOString().slice(0, 10);
    const [pat, links, steps, sessions, sleep, spine, integ, musc, guides] = await Promise.all([
      db.from("patients").select("full_name, main_condition, headache_diary_token").eq("id", pid).maybeSingle(),
      db.from("screening_links").select("token, questionnaire_name, expires_at").eq("patient_id", pid).is("answered_at", null).gt("expires_at", new Date().toISOString()),
      db.from("lumbar_plan_steps").select("label, due_date, status").eq("patient_id", pid).gte("due_date", today).order("due_date").limit(20),
      db.from("therapy_sessions").select("session_date, status").eq("patient_id", pid).gte("session_date", today).order("session_date").limit(20),
      db.from("sleep_reports" as never).select("id, kind, status, patient_md, edited_md, approved_at, created_at").eq("patient_id", pid).in("status", ["liberado", "aprovado", "enviado"]),
      db.from("spine_reports" as never).select("id, kind, status, patient_md, edited_md, approved_at, created_at").eq("patient_id", pid).in("status", ["liberado", "aprovado", "enviado"]),
      db.from("integrated_reports" as never).select("id, status, patient_md, edited_md, approved_at, created_at").eq("patient_id", pid).in("status", ["liberado", "enviado"]),
      db.from("muscular_assessments").select("id, assessed_on, status, edited_report_json, report_json, approved_at").eq("patient_id", pid).in("status", ["aprovado", "enviado"]),
      db.from("condition_guides" as never).select("condition, keywords, title, body_md, sort").eq("active", true).order("sort"),
    ]);

    // Relatórios da coluna/sono não bloqueados por alerta crítico já passaram pelas guardas do banco.
    const reports = [
      ...((integ.data ?? []) as unknown as Rep[]).map((r) => ({ titulo: "Relatório final — função, sono e força", data: r.approved_at ?? r.created_at, texto: r.edited_md ?? r.patient_md ?? "" })),
      ...((sleep.data ?? []) as unknown as Rep[]).map((r) => ({ titulo: `Relatório do sono (${r.kind})`, data: r.approved_at ?? r.created_at, texto: r.edited_md ?? r.patient_md ?? "" })),
      ...((spine.data ?? []) as unknown as Rep[]).map((r) => ({ titulo: `Relatório da coluna (${r.kind})`, data: r.approved_at ?? r.created_at, texto: r.edited_md ?? r.patient_md ?? "" })),
      ...(musc.data ?? []).map((m) => {
        const j = (m.edited_report_json ?? m.report_json) as import("@/lib/muscular").MuscularReport | null;
        const texto = j
          ? [j.introducao, ...j.testes.map((t) => `**${t.teste}:** ${t.resultado} — ${t.interpretacao}`), j.evolucao, j.conclusao,
             j.metas_60_dias.length ? `**Metas para 60 dias:**\n${j.metas_60_dias.map((x) => `- ${x}`).join("\n")}` : null, j.mensagem_ao_paciente]
              .filter(Boolean).join("\n\n")
          : "";
        return { titulo: "Relatório de saúde muscular", data: m.approved_at ?? m.assessed_on, texto };
      }),
    ].filter((r) => r.texto).sort((a, b) => String(b.data).localeCompare(String(a.data)));

    const p = pat.data as { full_name: string; main_condition: string | null; headache_diary_token: string | null } | null;
    const cond = norm(p?.main_condition ?? "");
    const allGuides = (guides.data ?? []) as unknown as { condition: string; keywords: string[]; title: string; body_md: string }[];
    const myGuides = allGuides.filter((g) => !g.body_md.trim().startsWith("[") && g.keywords.some((k) => cond.includes(norm(k))));

    return {
      linked: true as const,
      nome: p?.full_name.split(/\s+/)[0] ?? "",
      pendentes: (links.data ?? []).map((l) => ({ nome: l.questionnaire_name, url: `/q/${l.token}`, ate: l.expires_at })),
      diarioCefaleia: p?.headache_diary_token ? `/cefaleia/${p.headache_diary_token}` : null,
      agenda: [
        ...(steps.data ?? []).filter((s) => s.status !== "cancelado").map((s) => ({ data: s.due_date as string, o_que: s.label as string })),
        ...(sessions.data ?? []).filter((s) => s.status !== "cancelado").map((s) => ({ data: s.session_date as string, o_que: "Terapia no consultório AVANTE" })),
      ].sort((a, b) => a.data.localeCompare(b.data)),
      relatorios: reports,
      orientacoes: myGuides.map((g) => ({ titulo: g.title, texto: g.body_md })),
    };
  });
