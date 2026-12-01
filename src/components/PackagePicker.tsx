import { useMemo } from "react";
import { PackageCheck } from "lucide-react";
import { Checkbox } from "@/components/ui/checkbox";
import { categoryLabel, formatPrice } from "@/lib/packages";
import type { TreatmentPackage } from "@/lib/data";

/** Lista todos os planos de acompanhamento ativos para o médico marcar os indicados. */
export function PackagePicker({
  packages,
  selected,
  onChange,
}: {
  packages: TreatmentPackage[];
  selected: string[];
  onChange: (ids: string[]) => void;
}) {
  const groups = useMemo(() => {
    const map = new Map<string, TreatmentPackage[]>();
    for (const p of packages.filter((x) => x.active)) {
      const list = map.get(p.category) ?? [];
      list.push(p);
      map.set(p.category, list);
    }
    return [...map.entries()];
  }, [packages]);

  function toggle(id: string) {
    onChange(selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id]);
  }

  if (groups.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border p-4 text-sm text-muted-foreground">
        Nenhum plano de acompanhamento cadastrado. Cadastre em Comercial.
      </p>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      {groups.map(([category, items]) => (
        <div key={category} className="rounded-lg border border-border bg-card p-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-primary">
            <PackageCheck className="size-4" /> {categoryLabel(category)}
          </h3>
          <div className="mt-2 grid gap-1.5">
            {items.map((p) => (
              <label
                key={p.id}
                className="flex cursor-pointer items-start gap-3 rounded-md border border-transparent px-2 py-1.5 text-sm hover:border-border hover:bg-muted/40"
              >
                <Checkbox
                  className="mt-0.5"
                  checked={selected.includes(p.id)}
                  onCheckedChange={() => toggle(p.id)}
                />
                <span className="min-w-0">
                  <span className="block font-medium text-foreground">{p.name}</span>
                  <span className="block text-xs text-muted-foreground">
                    {p.includes ? `${p.includes} · ` : `${p.blocks_count} bloco(s) · ${p.therapy_sessions} terapia(s) · `}
                    {formatPrice(p.price_cents)}
                  </span>
                  {p.summary ? (
                    <span className="block text-xs text-muted-foreground">{p.summary}</span>
                  ) : null}
                </span>
              </label>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
