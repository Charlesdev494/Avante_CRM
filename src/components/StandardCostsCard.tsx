import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { parsePrice } from "@/lib/packages";

interface StdCost {
  id: string;
  key: string;
  label: string;
  match_terms: string[];
  unit_cost_cents: number;
}

const norm = (s: string) =>
  s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

export function StandardCostsCard({ canEdit }: { canEdit: boolean }) {
  const qc = useQueryClient();
  const { data: rows = [] } = useQuery({
    queryKey: ["standard_costs"],
    queryFn: async () => {
      const { data, error } = await (supabase as any)
        .from("standard_costs")
        .select("*")
        .order("sort_order");
      if (error) throw error;
      return data as StdCost[];
    },
  });
  const [vals, setVals] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setVals(
      Object.fromEntries(
        rows.map((r) => [r.id, (r.unit_cost_cents / 100).toFixed(2).replace(".", ",")]),
      ),
    );
  }, [rows]);

  const apply = async () => {
    setBusy(true);
    try {
      const updated = rows.map((r) => ({
        ...r,
        unit_cost_cents: parsePrice(vals[r.id] ?? "") ?? r.unit_cost_cents,
      }));
      for (const r of updated) {
        const { error } = await (supabase as any)
          .from("standard_costs")
          .update({ unit_cost_cents: r.unit_cost_cents, updated_at: new Date().toISOString() })
          .eq("id", r.id);
        if (error) throw error;
      }
      const credit = updated.find((r) => r.key === "credit");
      const items = updated.filter((r) => r.key !== "credit" && r.key !== "reavaliacao" && r.match_terms.length);
      const { data: pkgs, error } = await supabase
        .from("treatment_packages")
        .select("id, components, credit_cost_cents, revision_cost_cents");
      if (error) throw error;
      let changed = 0;
      for (const p of pkgs ?? []) {
        const comps = (Array.isArray(p.components) ? p.components : []) as any[];
        let dirty = false;
        const next = comps.map((c) => {
          const hit = items.find((it) =>
            it.match_terms.some((t) => norm(String(c.label ?? "")).includes(norm(t))),
          );
          if (hit && Number(c.unit_cost_cents) !== hit.unit_cost_cents) {
            dirty = true;
            return { ...c, unit_cost_cents: hit.unit_cost_cents };
          }
          return c;
        });
        const patch: Record<string, unknown> = {};
        if (dirty) patch["components"] = next;
        if (credit && p.credit_cost_cents > 0 && p.credit_cost_cents !== credit.unit_cost_cents)
          patch["credit_cost_cents"] = credit.unit_cost_cents;
        const rev = updated.find((r) => r.key === "reavaliacao");
        if (rev && (p as any).revision_cost_cents !== rev.unit_cost_cents)
          patch["revision_cost_cents"] = rev.unit_cost_cents;
        if (Object.keys(patch).length) {
          const { error: e } = await supabase
            .from("treatment_packages")
            .update(patch as any)
            .eq("id", p.id);
          if (e) throw e;
          changed++;
        }
      }
      await qc.invalidateQueries();
      toast.success(`Valores salvos. ${changed} plano(s) atualizado(s).`);
    } catch (e: any) {
      toast.error(e.message ?? "Erro ao salvar");
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="space-y-3 rounded-xl border border-border bg-card p-4">
      <div>
        <h2 className="text-lg font-bold text-primary">Tabela de custos padrão</h2>
        <p className="text-xs text-muted-foreground">
          Corrija aqui e todos os planos que usam o item são atualizados de uma vez.
        </p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {rows.map((r) => (
          <label key={r.id} className="space-y-1 text-sm">
            <span className="font-medium text-foreground">{r.label}</span>
            <Input
              value={vals[r.id] ?? ""}
              disabled={!canEdit}
              onChange={(e) => setVals({ ...vals, [r.id]: e.target.value })}
            />
          </label>
        ))}
      </div>
      {canEdit && (
        <Button onClick={apply} disabled={busy}>
          {busy ? "Aplicando..." : "Salvar e aplicar em todos os planos"}
        </Button>
      )}
    </section>
  );
}
