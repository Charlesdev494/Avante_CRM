import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { AppShell } from "@/components/AppShell";
import { supabase } from "@/integrations/supabase/client";
import { formatDate } from "@/lib/domain";
import { OPME_STATUS } from "@/lib/lumbar-plan-data";

export const Route = createFileRoute("/_authenticated/lombar")({
  head: () => ({
    meta: [
      { title: "Plano de coluna — AVANTE Dashboard" },
      { name: "description", content: "Pacientes em plano de coluna (lombar e cervical) por situação, decisões de bloqueio e OPME pendente." },
      { property: "og:title", content: "Plano de coluna — AVANTE Dashboard" },
      { property: "og:description", content: "Acompanhamento dos planos lombares, bloqueios e OPME." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LombarPage,
});

function LombarPage() {
  const { data } = useQuery({
    queryKey: ["lombar_overview"],
    queryFn: async () => {
      const [plans, reports, blocks, opme, steps, pats] = await Promise.all([
        supabase.from("lumbar_plans").select("id, patient_id, package_name, package_code, session1_date, status"),
        supabase.from("spine_reports").select("id, patient_id, kind, status").eq("status", "aguardando_aprovacao"),
        supabase.from("block_results").select("plan_id, patient_id, relief_pct, suggestion, decision"),
        supabase.from("opme_requests").select("*").order("created_at"),
        supabase.from("lumbar_plan_steps").select("plan_id, patient_id, kind, label, due_date, status, requires_opme").neq("status", "feito").neq("status", "cancelado"),
        supabase.from("patients").select("id, full_name, critical_alert"),
      ]);
      return {
        plans: plans.data ?? [],
        reports: reports.data ?? [],
        blocks: blocks.data ?? [],
        opme: opme.data ?? [],
        steps: steps.data ?? [],
        names: new Map((pats.data ?? []).map((p) => [p.id, p])),
      };
    },
  });
  const today = new Date().toISOString().slice(0, 10);
  if (!data) return <AppShell><p className="text-sm text-muted-foreground">Carregando...</p></AppShell>;

  const name = (id: string) => data.names.get(id)?.full_name ?? "—";
  const aguardandoBloqueio = data.blocks.filter((b) => !b.decision);
  const negativos = data.blocks.filter((b) => b.decision === "negativo");
  const alertas = data.plans.filter((p) => data.names.get(p.patient_id)?.critical_alert);
  const atrasadas = data.steps.filter((s) => s.due_date < today && s.status === "pendente");
  const hospitalPend = data.steps.filter((s) => s.requires_opme && s.status === "pendente");
  const opmeAtivas = data.opme.filter((o) => !["cancelado", "utilizado"].includes(o.status));
  const autorizadas = data.opme.filter((o) => o.requested_at && o.authorized_at);
  const prazoMedio = autorizadas.length
    ? Math.round(autorizadas.reduce((a, o) => a + (Date.parse(o.authorized_at!) - Date.parse(o.requested_at!)) / 86_400_000, 0) / autorizadas.length)
    : null;

  const Card = ({ title, rows }: { title: string; rows: { id: string; patient: string; text: string; late?: boolean }[] }) => (
    <section className="rounded-2xl border border-border bg-card p-4">
      <h2 className="font-display text-base font-bold text-primary">{title} <span className="text-muted-foreground">({rows.length})</span></h2>
      <ul className="mt-2 space-y-1 text-sm">
        {rows.map((r, i) => (
          <li key={r.id + i} className={`flex justify-between gap-2 rounded px-2 py-1 ${r.late ? "bg-status-late-soft text-status-late" : "bg-muted/50"}`}>
            <Link to="/paciente/$id" params={{ id: r.patient }} className="font-medium hover:underline">{name(r.patient)}</Link>
            <span className="text-right">{r.text}</span>
          </li>
        ))}
        {!rows.length && <li className="text-xs text-muted-foreground">Nenhum.</li>}
      </ul>
    </section>
  );

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-extrabold text-primary">Plano de coluna — lombar e cervical</h1>
      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <Card title="Em tratamento" rows={data.plans.filter((p) => p.status === "ativo").map((p) => ({ id: p.id, patient: p.patient_id, text: `${p.package_code.startsWith("C") ? "Cervical" : "Lombar"} ${p.package_name.split("—")[0]} · sessão 1 ${formatDate(p.session1_date)}` }))} />
        <Card title="Relatórios aguardando sua aprovação" rows={data.reports.filter((r) => r.kind !== "RM").map((r) => ({ id: r.id, patient: r.patient_id, text: r.kind }))} />
        <Card title="Alertas" rows={alertas.map((p) => ({ id: p.id, patient: p.patient_id, text: data.names.get(p.patient_id)?.critical_alert ?? "", late: true }))} />
        <Card title="Aguardando decisão do bloqueio" rows={aguardandoBloqueio.map((b) => ({ id: b.plan_id, patient: b.patient_id, text: `${b.relief_pct ?? "—"}% · ${b.suggestion}` }))} />
        <Card title="Bloqueio negativo / revisão" rows={negativos.map((b) => ({ id: b.plan_id, patient: b.patient_id, text: "Revisão diagnóstica" }))} />
        <Card title="Etapas atrasadas" rows={atrasadas.map((s) => ({ id: s.plan_id, patient: s.patient_id, text: `${s.label} · ${formatDate(s.due_date)}`, late: true }))} />
        <Card title="Agenda hospitalar aguardando OPME" rows={hospitalPend.filter((s) => !data.opme.some((o) => o.plan_id === s.plan_id && ["autorizado", "entregue"].includes(o.status))).map((s) => ({ id: s.plan_id, patient: s.patient_id, text: `${formatDate(s.due_date)} — bloqueada até OPME autorizada`, late: true }))} />
      </div>

      <section className="mt-6 rounded-2xl border border-border bg-card p-4">
        <h2 className="font-display text-base font-bold text-primary">OPME</h2>
        <p className="text-xs text-muted-foreground">Prazo médio de autorização: {prazoMedio === null ? "—" : `${prazoMedio} dia(s)`}. Pendências há mais de 7 dias em destaque.</p>
        <div className="mt-2 flex flex-wrap gap-2 text-xs">
          {Object.entries(OPME_STATUS).map(([k, l]) => (
            <span key={k} className="rounded bg-muted px-2 py-1">{l}: {data.opme.filter((o) => o.status === k).length}</span>
          ))}
        </div>
        <ul className="mt-3 space-y-1 text-sm">
          {opmeAtivas.map((o) => {
            const dias = Math.floor((Date.now() - Date.parse(o.created_at)) / 86_400_000);
            const late = dias > 7 && ["a_solicitar", "solicitado"].includes(o.status);
            return (
              <li key={o.id} className={`flex justify-between gap-2 rounded px-2 py-1 ${late ? "bg-status-late-soft text-status-late" : "bg-muted/50"}`}>
                <Link to="/paciente/$id" params={{ id: o.patient_id }} className="font-medium hover:underline">{name(o.patient_id)}</Link>
                <span>{o.items ?? o.package_name} · {OPME_STATUS[o.status]} · {dias} dia(s)</span>
              </li>
            );
          })}
        </ul>
      </section>
    </AppShell>
  );
}
