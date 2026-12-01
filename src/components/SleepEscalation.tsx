import { useState } from "react";
import { AlertTriangle, Moon } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { QuestionnaireResponse } from "@/lib/screening-data";
import { sleepEscalation } from "@/lib/sleep-report";

export function SleepEscalation({
  patientId,
  patient,
  responses,
  planSelected,
  psqiSelected,
  onActivatePlan,
  onActivatePsqi,
}: {
  patientId: string;
  patient: { main_condition?: string | null; procedure_suggested?: string | null; current_medications?: string | null };
  responses: QuestionnaireResponse[];
  planSelected: boolean;
  psqiSelected: boolean;
  onActivatePlan: () => void;
  onActivatePsqi: () => void;
}) {
  const [meds, setMeds] = useState(patient.current_medications ?? "");
  const [medsSaved, setMedsSaved] = useState(patient.current_medications ?? "");
  const { plano, psqi } = sleepEscalation(responses, { ...patient, current_medications: medsSaved });

  async function saveMeds() {
    if (meds === medsSaved) return;
    const { error } = await supabase
      .from("patients")
      .update({ current_medications: meds.trim() || null } as never)
      .eq("id", patientId);
    if (error) toast.error("Não foi possível salvar as medicações");
    else setMedsSaved(meds);
  }

  return (
    <div className="mb-3 space-y-2">
      <div className="space-y-1">
        <Label htmlFor="sl-meds" className="text-xs">Medicações em uso (para as regras do sono)</Label>
        <Input
          id="sl-meds"
          value={meds}
          placeholder="Ex.: pregabalina 75 mg, tramadol, clonazepam"
          onChange={(e) => setMeds(e.target.value)}
          onBlur={saveMeds}
        />
      </div>
      {plano.length > 0 && !planSelected && (
        <div className="rounded-lg border border-primary/40 bg-primary/5 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
            <AlertTriangle className="size-4" /> Sugerido: Plano sono completo
          </p>
          <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
            {plano.map((m) => <li key={m}>{m}</li>)}
          </ul>
          <Button size="sm" className="mt-2" type="button" onClick={onActivatePlan}>Ativar</Button>
        </div>
      )}
      {psqi.length > 0 && !psqiSelected && (
        <div className="rounded-lg border border-border bg-muted/40 p-3">
          <p className="flex items-center gap-1.5 text-sm font-semibold text-primary">
            <Moon className="size-4" /> Sugerido: PSQI (desfecho, reaplicado em 12 semanas)
          </p>
          <ul className="mt-1 list-disc pl-5 text-xs text-muted-foreground">
            {psqi.map((m) => <li key={m}>{m}</li>)}
          </ul>
          <Button size="sm" variant="outline" className="mt-2" type="button" onClick={onActivatePsqi}>
            Adicionar PSQI
          </Button>
        </div>
      )}
    </div>
  );
}
