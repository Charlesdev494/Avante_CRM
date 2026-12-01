import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/lib/auth";
import { AppShell } from "@/components/AppShell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/orientacoes")({
  head: () => ({
    meta: [
      { title: "Orientações ao paciente — AVANTE Dashboard" },
      { name: "description", content: "Textos da clínica mostrados ao paciente na área dele, por doença." },
      { property: "og:title", content: "Orientações ao paciente — AVANTE Dashboard" },
      { property: "og:description", content: "Textos da clínica mostrados ao paciente, por doença." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Page,
});

type Guide = { id: string; condition: string; keywords: string[]; title: string; body_md: string; active: boolean };

function Page() {
  const { hasRole } = useMyRoles();
  const canEdit = hasRole("medico") || hasRole("admin");
  const { data: rows = [] } = useQuery({
    queryKey: ["condition_guides"],
    queryFn: async () => ((await supabase.from("condition_guides" as never).select("*").order("condition")).data ?? []) as unknown as Guide[],
  });
  return (
    <AppShell>
      <h1 className="font-display text-2xl font-bold text-primary">Orientações ao paciente</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        O paciente vê na área dele as orientações da doença registrada na ficha. Textos que começam com "[" ficam escondidos até serem escritos.
      </p>
      <div className="mt-4 grid gap-4">
        {rows.map((g) => <GuideCard key={g.id} g={g} canEdit={canEdit} />)}
      </div>
    </AppShell>
  );
}

function GuideCard({ g, canEdit }: { g: Guide; canEdit: boolean }) {
  const qc = useQueryClient();
  const [title, setTitle] = useState(g.title);
  const [body, setBody] = useState(g.body_md);
  async function save(patch: Partial<Guide>) {
    const { error } = await supabase.from("condition_guides" as never).update(patch as never).eq("id", g.id);
    if (error) { toast.error("Não foi possível salvar", { description: error.message }); return; }
    toast.success("Orientação salva");
    void qc.invalidateQueries({ queryKey: ["condition_guides"] });
  }
  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-display font-bold text-primary">{g.condition}</h2>
        <label className="flex items-center gap-2 text-xs">Visível ao paciente
          <Switch checked={g.active} disabled={!canEdit} onCheckedChange={(v) => void save({ active: v })} />
        </label>
      </div>
      <Input className="mt-2" value={title} disabled={!canEdit} onChange={(e) => setTitle(e.target.value)} />
      <Textarea className="mt-2 min-h-40" value={body} disabled={!canEdit} onChange={(e) => setBody(e.target.value)} />
      {canEdit && <Button className="mt-2" size="sm" onClick={() => void save({ title, body_md: body })}>Salvar</Button>}
    </article>
  );
}
