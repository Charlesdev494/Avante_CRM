import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { useClinicalReferences } from "@/components/MuscularAssessmentPanel";
import { CLASS_LABEL, TEST_LABEL, type ClinicalReference } from "@/lib/muscular";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Faixas de referência do Relatório de Saúde Muscular, editáveis pelo médico. */
export function ClinicalReferencesCard() {
  const { data: refs = [] } = useClinicalReferences();
  const groups = Object.keys(TEST_LABEL).map((k) => [k, refs.filter((r) => r.test_key === k)] as const);
  return (
    <section className="rounded-xl border border-border bg-card p-4 lg:col-span-2">
      <h2 className="font-display text-lg font-bold text-primary">Referências clínicas – saúde muscular</h2>
      <p className="text-sm text-muted-foreground">
        Faixas por teste, sexo e idade. "De" entra na faixa; "até" não entra. Deixe vazio para sem limite.
        Gordura e ângulo de fase usam a faixa do aparelho quando ela for preenchida na avaliação.
      </p>
      <div className="mt-4 space-y-5">
        {groups.map(([k, rows]) => (
          <div key={k}>
            <p className="text-sm font-semibold">{TEST_LABEL[k]}</p>
            <div className="mt-2 overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="text-left text-muted-foreground">
                  <tr>
                    <th className="p-1">Sexo</th><th className="p-1">Idade</th><th className="p-1">De</th>
                    <th className="p-1">Até</th><th className="p-1">Classe</th><th className="p-1">Texto</th>
                    <th className="p-1">Fonte</th><th />
                  </tr>
                </thead>
                <tbody>{rows.map((r) => <RefRow key={r.id} r={r} />)}</tbody>
              </table>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}

function RefRow({ r }: { r: ClinicalReference }) {
  const qc = useQueryClient();
  const [f, setF] = useState(r);
  const [dirty, setDirty] = useState(false);
  const set = (p: Partial<ClinicalReference>) => {
    setF((x) => ({ ...x, ...p }));
    setDirty(true);
  };
  const n = (v: string) => (v === "" ? null : Number(v));
  async function save() {
    const { error } = await supabase
      .from("clinical_references" as never)
      .update({
        age_min: f.age_min, age_max: f.age_max, min_value: f.min_value, max_value: f.max_value,
        label: f.label, source: f.source,
      } as never)
      .eq("id", r.id);
    if (error) {
      toast.error("Não foi possível salvar", { description: error.message });
      return;
    }
    setDirty(false);
    void qc.invalidateQueries({ queryKey: ["clinical_references"] });
    toast.success("Referência atualizada");
  }
  return (
    <tr className="border-t border-border align-middle">
      <td className="p-1">{r.sex ?? "Ambos"}</td>
      <td className="p-1">
        <div className="flex w-28 gap-1">
          <Input className="h-7 px-1" type="number" value={f.age_min} onChange={(e) => set({ age_min: Number(e.target.value) })} />
          <Input className="h-7 px-1" type="number" value={f.age_max} onChange={(e) => set({ age_max: Number(e.target.value) })} />
        </div>
      </td>
      <td className="p-1"><Input className="h-7 w-16 px-1" type="number" step="any" value={f.min_value ?? ""} onChange={(e) => set({ min_value: n(e.target.value) })} /></td>
      <td className="p-1"><Input className="h-7 w-16 px-1" type="number" step="any" value={f.max_value ?? ""} onChange={(e) => set({ max_value: n(e.target.value) })} /></td>
      <td className="p-1">{CLASS_LABEL[r.classification]}</td>
      <td className="p-1"><Input className="h-7 min-w-40 px-1" value={f.label ?? ""} onChange={(e) => set({ label: e.target.value })} /></td>
      <td className="p-1"><Input className="h-7 min-w-32 px-1" value={f.source ?? ""} onChange={(e) => set({ source: e.target.value })} /></td>
      <td className="p-1">{dirty && <Button size="sm" className="h-7" onClick={() => void save()}>Salvar</Button>}</td>
    </tr>
  );
}
