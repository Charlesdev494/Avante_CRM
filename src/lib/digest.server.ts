/**
 * Monta o resumo semanal enviado por e-mail aos responsáveis.
 * Server-only: usa o cliente administrativo.
 */

export type DigestScope = "meus_pacientes" | "geral" | "executivo";

export type DigestRecipient = {
  userId: string;
  email: string;
  scope: DigestScope;
  name: string;
};

export function weekStart(date = new Date()) {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay(); // 0 = domingo
  d.setUTCDate(d.getUTCDate() - ((day + 6) % 7)); // volta para segunda
  return d.toISOString().slice(0, 10);
}

function esc(s: string) {
  return s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
}

function layout(titulo: string, blocos: string[]) {
  return `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#f5f7fa;font-family:Arial,Helvetica,sans-serif;color:#1f2937">
  <div style="max-width:640px;margin:0 auto;padding:24px">
    <div style="background:#0f2c52;color:#fff;padding:20px 24px;border-radius:12px 12px 0 0">
      <div style="font-size:13px;letter-spacing:2px;text-transform:uppercase;opacity:.75">AVANTE Dashboard</div>
      <h1 style="margin:6px 0 0;font-size:20px">${esc(titulo)}</h1>
    </div>
    <div style="background:#fff;padding:24px;border-radius:0 0 12px 12px">
      ${blocos.join("")}
      <p style="margin-top:24px;font-size:12px;color:#6b7280">
        Você recebe este resumo toda segunda-feira. É possível desativar em Configurações.
      </p>
    </div>
  </div></body></html>`;
}

function bloco(titulo: string, linhas: string[]) {
  if (!linhas.length) return "";
  return `<h2 style="font-size:15px;color:#0f2c52;margin:20px 0 8px">${esc(titulo)}</h2>
  <ul style="margin:0;padding-left:18px;font-size:14px;line-height:1.6">${linhas
    .map((l) => `<li>${l}</li>`)
    .join("")}</ul>`;
}

type Admin = Awaited<typeof import("@/integrations/supabase/client.server")>["supabaseAdmin"];

/** Resumo dos pacientes sob cuidado de uma pessoa. */
export async function buildOwnerDigest(admin: Admin, userId: string) {
  const hoje = new Date().toISOString().slice(0, 10);
  const { data: pacientes } = await admin
    .from("patients")
    .select("id, full_name, next_step, next_step_due, stage")
    .eq("owner_id", userId)
    .neq("stage", "encerrado")
    .order("next_step_due");

  const lista = pacientes ?? [];
  if (!lista.length) {
    return {
      subject: "Seu resumo da semana — nenhum paciente em aberto",
      html: layout("Resumo da semana", [
        `<p style="font-size:14px">Nenhum paciente ativo sob a sua responsabilidade nesta semana.</p>`,
      ]),
    };
  }

  const ids = lista.map((p) => p.id);
  const { data: tarefas } = await admin
    .from("tasks")
    .select("id, patient_id, title, due_date, status")
    .in("patient_id", ids)
    .in("status", ["pendente", "em_andamento", "aguardando_externo"]);

  const atrasados = lista.filter((p) => p.next_step_due && p.next_step_due < hoje);
  const semana = lista.filter((p) => p.next_step_due && p.next_step_due >= hoje && p.next_step_due <= addDays(hoje, 7));
  const tarefasVencidas = (tarefas ?? []).filter((t) => t.due_date && t.due_date < hoje);

  const nome = (id: string) => lista.find((p) => p.id === id)?.full_name ?? "Paciente";

  const blocos = [
    `<p style="font-size:14px">Você acompanha <strong>${lista.length}</strong> pacientes ativos.</p>`,
    bloco(
      "Precisam de atenção imediata",
      atrasados.map((p) => `<strong>${esc(p.full_name)}</strong> — ${esc(p.next_step ?? "sem próximo passo")} (venceu em ${p.next_step_due})`),
    ),
    bloco(
      "Próximos passos desta semana",
      semana.map((p) => `<strong>${esc(p.full_name)}</strong> — ${esc(p.next_step ?? "")} (até ${p.next_step_due})`),
    ),
    bloco(
      "Tarefas vencidas",
      tarefasVencidas.map((t) => `${esc(t.title)} — ${esc(nome(t.patient_id))} (${t.due_date})`),
    ),
  ];

  return {
    subject: `Resumo da semana — ${atrasados.length + tarefasVencidas.length} pendências em atraso`,
    html: layout("Resumo da semana dos seus pacientes", blocos),
  };
}

/** Panorama geral da operação para médico e administrador. */
export async function buildGeneralDigest(admin: Admin) {
  const hoje = new Date();
  const desde = new Date(hoje.getTime() - 7 * 86_400_000).toISOString().slice(0, 10);

  const [{ count: leads }, { count: consultas }, { count: triagens }, { count: respostas }, propostas, pendentes] =
    await Promise.all([
      admin.from("crm_leads").select("id", { count: "exact", head: true }).gte("first_contact_at", desde),
      admin.from("patients").select("id", { count: "exact", head: true }).gte("consult_date", desde),
      admin.from("screening_links").select("id", { count: "exact", head: true }).gte("created_at", desde),
      admin.from("questionnaire_responses").select("id", { count: "exact", head: true }).gte("submitted_at", desde),
      admin.from("package_sales").select("status, price_cents, created_at").gte("created_at", desde),
      admin.from("tasks").select("id", { count: "exact", head: true }).in("status", ["pendente", "em_andamento"]).lt("due_date", hoje.toISOString().slice(0, 10)),
    ]);

  const vendas = propostas.data ?? [];
  const fechadas = vendas.filter((v) => v.status === "aceito");
  const receita = fechadas.reduce((s, v) => s + (v.price_cents ?? 0), 0);

  const blocos = [
    bloco("Captação e atendimento", [
      `Novos leads: <strong>${leads ?? 0}</strong>`,
      `Consultas registradas: <strong>${consultas ?? 0}</strong>`,
      `Questionários de triagem enviados: <strong>${triagens ?? 0}</strong>`,
      `Questionários respondidos pelos pacientes: <strong>${respostas ?? 0}</strong>`,
    ]),
    bloco("Comercial", [
      `Propostas movimentadas: <strong>${vendas.length}</strong>`,
      `Propostas fechadas: <strong>${fechadas.length}</strong>`,
      `Valor fechado: <strong>${(receita / 100).toLocaleString("pt-BR", { style: "currency", currency: "BRL" })}</strong>`,
    ]),
    bloco("Operação", [`Tarefas vencidas em aberto: <strong>${pendentes.count ?? 0}</strong>`]),
  ];

  return { subject: "Panorama da semana — AVANTE Dashboard", html: layout("Panorama da semana", blocos) };
}

function addDays(iso: string, days: number) {
  return new Date(new Date(iso).getTime() + days * 86_400_000).toISOString().slice(0, 10);
}

/** Resumo do painel executivo: CAC, funil, tempo por etapa e motivos de perda. */
export async function buildExecutiveDigest(admin: Admin) {
  const { cacOverTime, cacPerProcedure, journeyFunnel, averageStageDuration, lossReasons } =
    await import("./executive");
  const { monthKey, monthLabel, recentMonths, formatPercent } = await import("./finance");
  const { formatPrice } = await import("./packages");

  const [leads, costs, prices, units, sales, stageEvents] = await Promise.all([
    admin.from("crm_leads").select("*"),
    admin.from("cost_items").select("*"),
    admin.from("consultation_prices").select("*"),
    admin.from("business_units").select("*"),
    admin.from("package_sales").select("*"),
    admin.from("crm_lead_stage_events").select("*"),
  ]);

  const L = (leads.data ?? []) as never[];
  const C = (costs.data ?? []) as never[];
  const P = (prices.data ?? []) as never[];
  const U = (units.data ?? []) as never[];
  const S = (sales.data ?? []) as never[];
  const E = (stageEvents.data ?? []) as never[];

  const mes = monthKey(new Date());
  const meses = recentMonths(6);
  const serie = cacOverTime({ months: meses, leads: L, costs: C, prices: P, units: U, unitId: null });
  const proc = cacPerProcedure({ month: mes, leads: L, costs: C, prices: P, units: U, unitId: null });
  const doMes = L.filter((l: { first_contact_at: string }) => monthKey(l.first_contact_at) === mes);
  const funil = journeyFunnel(doMes);
  const etapas = averageStageDuration(E);
  const perdas = lossReasons(doMes, S);

  const ultimo = serie.points[serie.points.length - 1];

  const blocos = [
    `<p style="font-size:14px">Panorama gerencial de <strong>${esc(monthLabel(mes))}</strong>.</p>`,
    bloco(
      "CAC por canal de origem",
      [
        `Custo por lead no mês: <strong>${formatPrice(Number(ultimo?.["total"] ?? 0))}</strong>`,
        ...serie.sources.map(
          (s) => `${esc(s)}: <strong>${formatPrice(Number(ultimo?.[s] ?? 0))}</strong>`,
        ),
      ],
    ),
    bloco(
      "CAC por procedimento fechado",
      proc
        .slice(0, 6)
        .map((r) => `${esc(r.label)}: <strong>${formatPrice(r.cac)}</strong> (${r.closed} fechados)`),
    ),
    bloco(
      "Conversão por etapa da jornada",
      funil.map(
        (f, i) =>
          `${esc(f.label)}: <strong>${f.count}</strong>${
            i > 0 ? ` · ${formatPercent(f.rate, 1)} da etapa anterior` : ""
          }`,
      ),
    ),
    bloco(
      "Tempo médio em cada etapa",
      etapas.slice(0, 8).map((d) => `${esc(d.label)}: <strong>${d.averageDays.toFixed(1)} dias</strong>`),
    ),
    bloco(
      "Motivos de perda mais frequentes",
      perdas.slice(0, 8).map((p, i) => `${i + 1}. ${esc(p.reason)} — <strong>${p.count}</strong>`),
    ),
  ];

  return {
    subject: `Painel executivo da semana — ${monthLabel(mes)}`,
    html: layout("Painel executivo da semana", blocos),
  };
}

/** Envia o e-mail pela infraestrutura da Lovable. Sem remetente configurado, devolve pendente. */
export async function sendDigestEmail(to: string, subject: string, html: string) {
  const apiKey = process.env["LOVABLE_API_KEY"];
  const from = process.env["EMAIL_FROM"];
  if (!apiKey || !from) return { sent: false, reason: "email_nao_configurado" as const };

  const { sendLovableEmail } = await import("@lovable.dev/email-js");
  try {
    const res = await sendLovableEmail(
      {
        to,
        from,
        subject,
        html,
        text: html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim(),
        purpose: "resumo-semanal",
      },
      { apiKey },
    );
    if (!res.success) return { sent: false, reason: (res.status ?? "falha") as string };
    return { sent: true, reason: "ok" as const };
  } catch (e) {
    return { sent: false, reason: e instanceof Error ? e.message.slice(0, 120) : "erro" };
  }
}
