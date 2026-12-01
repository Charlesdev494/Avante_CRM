import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { usePsfsActivities, useSavePsfsActivity } from "@/lib/data";
import { PSFS_MAX_ACTIVITIES, psfsAverage } from "@/lib/function-panel";

interface Props {
  questionnaireId: string;
  patientId: string;
  canEdit: boolean;
}

interface Draft {
  activity: string;
  score: string;
}

const EMPTY: Draft = { activity: "", score: "" };

export function PsfsPanel({ questionnaireId, patientId, canEdit }: Props) {
  const { data: items = [] } = usePsfsActivities(questionnaireId);
  const save = useSavePsfsActivity();
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    Array.from({ length: PSFS_MAX_ACTIVITIES }, () => ({ ...EMPTY })),
  );

  useEffect(() => {
    setDrafts(
      Array.from({ length: PSFS_MAX_ACTIVITIES }, (_, i) => {
        const found = items.find((a) => a.position === i + 1);
        return {
          activity: found?.activity ?? "",
          score: found?.score == null ? "" : String(found.score),
        };
      }),
    );
  }, [items]);

  const avg = psfsAverage(items);

  function commit(position: number) {
    const draft = drafts[position - 1];
    if (!draft) return;
    const scoreNum = draft.score.trim() === "" ? null : Number(draft.score);
    if (scoreNum != null && (Number.isNaN(scoreNum) || scoreNum < 0 || scoreNum > 10)) {
      toast.error("A nota do PSFS vai de 0 a 10");
      return;
    }
    if (!draft.activity.trim() && scoreNum == null) return;
    save.mutate(
      {
        questionnaire_id: questionnaireId,
        patient_id: patientId,
        position,
        activity: draft.activity.trim(),
        score: scoreNum,
      },
      {
        onError: (err) =>
          toast.error("Não foi possível salvar a atividade", {
            description: err instanceof Error ? err.message : undefined,
          }),
      },
    );
  }

  return (
    <div className="mt-3 rounded-lg border border-border bg-background p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h4 className="text-xs font-semibold uppercase tracking-wide text-primary">
          Atividades escolhidas pelo paciente
        </h4>
        <span className="text-xs text-muted-foreground">
          Média {avg == null ? "—" : avg.toFixed(1)} / 10
        </span>
      </div>
      <p className="mt-1 text-xs text-muted-foreground">
        Até {PSFS_MAX_ACTIVITIES} atividades importantes para o paciente, com nota de 0 (não
        consegue) a 10 (faz como antes). Nas reavaliações, mantenha as mesmas atividades e atualize
        só a nota.
      </p>

      <div className="mt-3 space-y-2">
        {drafts.map((d, i) => {
          const position = i + 1;
          return (
            <div key={position} className="grid gap-2 sm:grid-cols-[1fr_7rem_auto]">
              <div className="space-y-1">
                <Label className="text-xs" htmlFor={`psfs-a-${questionnaireId}-${position}`}>
                  Atividade {position}
                </Label>
                <Input
                  id={`psfs-a-${questionnaireId}-${position}`}
                  value={d.activity}
                  disabled={!canEdit}
                  placeholder="Ex.: subir escada até o 2º andar"
                  onChange={(e) =>
                    setDrafts((prev) =>
                      prev.map((p, idx) => (idx === i ? { ...p, activity: e.target.value } : p)),
                    )
                  }
                  onBlur={() => canEdit && commit(position)}
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs" htmlFor={`psfs-s-${questionnaireId}-${position}`}>
                  Nota (0-10)
                </Label>
                <Input
                  id={`psfs-s-${questionnaireId}-${position}`}
                  type="number"
                  min={0}
                  max={10}
                  value={d.score}
                  disabled={!canEdit}
                  onChange={(e) =>
                    setDrafts((prev) =>
                      prev.map((p, idx) => (idx === i ? { ...p, score: e.target.value } : p)),
                    )
                  }
                  onBlur={() => canEdit && commit(position)}
                />
              </div>
              {canEdit && (
                <div className="flex items-end">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={save.isPending}
                    onClick={() => commit(position)}
                  >
                    Salvar
                  </Button>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
