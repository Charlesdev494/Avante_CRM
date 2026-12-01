import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/lib/auth";
import { PHENOTYPE_LABEL } from "@/lib/headache";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { AppShell } from "@/components/AppShell";

export const Route = createFileRoute("/_authenticated/cefaleia-catalogo")({
  head: () => ({
    meta: [
      { title: "Cefaleia: procedimentos e pacotes | AVANTE" },
      { name: "description", content: "Catálogo editável de procedimentos e pacotes de cefaleia." },
      { property: "og:title", content: "Cefaleia: procedimentos e pacotes" },
      { property: "og:description", content: "Catálogo de procedimentos e pacotes de cefaleia da clínica." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

type Proc = { id: string; name: string; location: string; opme: string | null; post_check: string[]; pre_text: string | null; post_text: string | null; active: boolean };
type Sess = { procedure_id: string; interval_days: number };
type Pkg = { id: string; name: string; sessions: Sess[]; therapies: number; opme: string | null; phenotypes: string[]; judge_after: string; active: boolean };

function Page() {
  const { hasRole } = useMyRoles();
  const canEdit = hasRole("medico") || hasRole("admin");
  const qc = useQueryClient();
  const { data: procs = [] } = useQuery({
    queryKey: ["headache_procedures"],
    queryFn: async () => ((await supabase.from("headache_procedures").select("*").order("sort")).data ?? []) as unknown as Proc[],
  });
  const { data: pkgs = [] } = useQuery({
    queryKey: ["headache_packages"],
    queryFn: async () => ((await supabase.from("headache_packages").select("*").order("created_at")).data ?? []) as unknown as Pkg[],
  });
  const done = (error: { message: string } | null) => {
    if (error) toast.error(error.message); else { toast.success("Salvo"); qc.invalidateQueries(); }
  };
  const addPkg = async () => {
    const { error } = await supabase.from("headache_packages").insert({ name: "Novo pacote de cefaleia" });
    done(error);
  };

  return (
    <AppShell>
    <div className="space-y-8 p-6">
      <header>
        <h1 className="font-display text-2xl font-semibold text-primary">Cefaleia: procedimentos e pacotes</h1>
        <p className="text-sm text-muted-foreground">Todos os procedimentos começam desativados. Ative só os que a clínica oferece.</p>
      </header>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold text-primary">Procedimentos</h2>
        {procs.map((p) => <ProcCard key={p.id} p={p} canEdit={canEdit} done={done} />)}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-primary">Pacotes</h2>
          {canEdit && <Button size="sm" onClick={addPkg}><Plus className="h-4 w-4" /> Novo pacote</Button>}
        </div>
        {pkgs.length === 0 && <p className="text-sm text-muted-foreground">Nenhum pacote montado ainda.</p>}
        {pkgs.map((k) => <PkgCard key={k.id} k={k} procs={procs} canEdit={canEdit} done={done} />)}
      </section>
    </div>
    </AppShell>
  );
}

function ProcCard({ p, canEdit, done }: { p: Proc; canEdit: boolean; done: (e: { message: string } | null) => void }) {
  const [f, setF] = useState(p);
  const save = async (patch: Partial<Proc>) => done((await supabase.from("headache_procedures").update(patch).eq("id", p.id)).error);
  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <strong>{p.name}</strong>
        <label className="flex items-center gap-2 text-xs">{p.active ? "Ativo" : "Desativado"}
          <Switch checked={p.active} disabled={!canEdit} onCheckedChange={(v) => save({ active: v })} />
        </label>
      </div>
      <div className="grid gap-2 md:grid-cols-2">
        <label className="text-xs">Local
          <select disabled={!canEdit} className="mt-1 h-9 w-full rounded-md border border-input bg-background px-2" value={f.location} onChange={(e) => setF({ ...f, location: e.target.value })}>
            <option value="consultorio">Consultório</option><option value="hospital">Hospital</option>
          </select>
        </label>
        <label className="text-xs">OPME<Input disabled={!canEdit} value={f.opme ?? ""} onChange={(e) => setF({ ...f, opme: e.target.value || null })} /></label>
      </div>
      <label className="block text-xs">Checagem pós-procedimento (uma pergunta por linha)
        <Textarea disabled={!canEdit} rows={3} value={f.post_check.join("\n")} onChange={(e) => setF({ ...f, post_check: e.target.value.split("\n") })} />
      </label>
      <div className="grid gap-2 md:grid-cols-2">
        <label className="text-xs">Orientações pré (texto fixo da clínica)<Textarea disabled={!canEdit} rows={3} value={f.pre_text ?? ""} onChange={(e) => setF({ ...f, pre_text: e.target.value })} /></label>
        <label className="text-xs">Orientações pós (texto fixo da clínica)<Textarea disabled={!canEdit} rows={3} value={f.post_text ?? ""} onChange={(e) => setF({ ...f, post_text: e.target.value })} /></label>
      </div>
      {canEdit && <Button size="sm" onClick={() => save({ location: f.location, opme: f.opme, post_check: f.post_check.map((x) => x.trim()).filter(Boolean), pre_text: f.pre_text, post_text: f.post_text })}>Salvar</Button>}
    </div>
  );
}

function PkgCard({ k, procs, canEdit, done }: { k: Pkg; procs: Proc[]; canEdit: boolean; done: (e: { message: string } | null) => void }) {
  const [f, setF] = useState(k);
  const save = async (patch: Partial<Pkg>) => done((await supabase.from("headache_packages").update(patch).eq("id", k.id)).error);
  const temToxina = f.sessions.some((s) => procs.find((p) => p.id === s.procedure_id)?.name.toLowerCase().includes("toxina"));
  return (
    <div className="space-y-2 rounded-xl border border-border bg-card p-4 text-sm">
      <div className="flex items-center justify-between gap-2">
        <Input disabled={!canEdit} className="max-w-md font-semibold" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} />
        <div className="flex items-center gap-2">
          <label className="flex items-center gap-2 text-xs">{k.active ? "Ativo" : "Desativado"}
            <Switch checked={k.active} disabled={!canEdit} onCheckedChange={(v) => save({ active: v })} />
          </label>
          {canEdit && <Button size="icon" variant="ghost" onClick={async () => done((await supabase.from("headache_packages").delete().eq("id", k.id)).error)}><Trash2 className="h-4 w-4" /></Button>}
        </div>
      </div>
      <p className="text-xs font-medium">Sequência de sessões</p>
      {f.sessions.map((s, i) => (
        <div key={i} className="flex items-center gap-2 text-xs">
          <span className="w-6">{i + 1}.</span>
          <select disabled={!canEdit} className="h-9 flex-1 rounded-md border border-input bg-background px-2" value={s.procedure_id}
            onChange={(e) => setF({ ...f, sessions: f.sessions.map((x, j) => j === i ? { ...x, procedure_id: e.target.value } : x) })}>
            <option value="">Escolha…</option>
            {procs.map((p) => <option key={p.id} value={p.id}>{p.name}{p.active ? "" : " (desativado)"}</option>)}
          </select>
          {i > 0 && <label className="flex items-center gap-1">intervalo<Input disabled={!canEdit} type="number" min={0} className="h-9 w-20" value={s.interval_days}
            onChange={(e) => setF({ ...f, sessions: f.sessions.map((x, j) => j === i ? { ...x, interval_days: Number(e.target.value) } : x) })} />dias</label>}
          {canEdit && <Button size="icon" variant="ghost" onClick={() => setF({ ...f, sessions: f.sessions.filter((_, j) => j !== i) })}><Trash2 className="h-4 w-4" /></Button>}
        </div>
      ))}
      {canEdit && <Button size="sm" variant="outline" onClick={() => setF({ ...f, sessions: [...f.sessions, { procedure_id: "", interval_days: f.sessions.length ? 30 : 0 }] })}><Plus className="h-4 w-4" /> Sessão</Button>}
      <div className="grid gap-2 md:grid-cols-3">
        <label className="text-xs">Nº de terapias<Input disabled={!canEdit} type="number" min={0} value={f.therapies} onChange={(e) => setF({ ...f, therapies: Number(e.target.value) })} /></label>
        <label className="text-xs">OPME<Input disabled={!canEdit} value={f.opme ?? ""} onChange={(e) => setF({ ...f, opme: e.target.value || null })} /></label>
        <label className="text-xs">Julgar resposta
          <Input disabled={!canEdit} value={f.judge_after} onChange={(e) => setF({ ...f, judge_after: e.target.value })} />
          {temToxina && f.judge_after === "3 meses" && (
            <button className="text-primary underline" onClick={() => setF({ ...f, judge_after: "após o 2º ciclo" })}>Toxina: usar "após o 2º ciclo"</button>
          )}
        </label>
      </div>
      <div className="flex flex-wrap gap-2 text-xs">
        <span className="font-medium">Fenótipos indicados:</span>
        {Object.entries(PHENOTYPE_LABEL).map(([v, l]) => (
          <label key={v} className="flex items-center gap-1">
            <input type="checkbox" disabled={!canEdit} checked={f.phenotypes.includes(v)}
              onChange={() => setF({ ...f, phenotypes: f.phenotypes.includes(v) ? f.phenotypes.filter((x) => x !== v) : [...f.phenotypes, v] })} />{l}
          </label>
        ))}
      </div>
      {canEdit && <Button size="sm" onClick={() => save({ name: f.name, sessions: f.sessions.filter((s) => s.procedure_id), therapies: f.therapies, opme: f.opme, phenotypes: f.phenotypes, judge_after: f.judge_after })}>Salvar pacote</Button>}
    </div>
  );
}
