import { useRef, useState } from "react";
import { Activity, ExternalLink, FileUp, Moon, Paperclip, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import {
  useCreateQuestionnaires,
  useQuestionnaires,
  useSaveQuestionnaire,
  uploadQuestionnaireResult,
  getQuestionnaireResultUrl,
  useTeam,
  type Questionnaire,
} from "@/lib/data";
import { QUESTIONNAIRE_STATUSES, type QuestionnaireStatus } from "@/lib/questionnaires";
import { SLEEP_PANEL, isSleepDiary } from "@/lib/sleep";
import {
  FUNCTION_EXTRA_MILESTONES,
  FUNCTION_PANEL,
  PGIC_OPTIONS,
  addDaysIso,
  frequencyLabel,
  hasMilestoneCadence,
  isMilestoneOf,
  isPgic,
  isPsfs,
  milestoneGuidance,
} from "@/lib/function-panel";
import { PsfsPanel } from "@/components/PsfsPanel";
import { SleepDiaryPanel } from "@/components/SleepDiaryPanel";
import { WearablePanel } from "@/components/WearablePanel";
import { formatDate, labelOf } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export function QuestionnairePanel({ patientId, canEdit }: { patientId: string; canEdit: boolean }) {
  const { data: items = [], isLoading } = useQuestionnaires(patientId);
  const { data: team = [] } = useTeam();
  const save = useSaveQuestionnaire();

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando questionários...</p>;

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Nenhum questionário solicitado para este paciente.
      </p>
    );
  }

  const gerais = items.filter((q) => q.panel !== SLEEP_PANEL && q.panel !== FUNCTION_PANEL);
  const sono = items.filter((q) => q.panel === SLEEP_PANEL);
  const funcao = items.filter((q) => q.panel === FUNCTION_PANEL);

  const render = (q: Questionnaire) => (
    <Row
      key={q.id}
      q={q}
      canEdit={canEdit}
      ownerName={team.find((m) => m.id === q.assignee_id)?.full_name ?? q.assignee_label ?? "—"}
      onSave={(patch) => {
        save.mutate(
          { id: q.id, ...patch },
          {
            onSuccess: () => toast.success("Questionário atualizado"),
            onError: (err) =>
              toast.error("Não foi possível atualizar", {
                description: err instanceof Error ? err.message : undefined,
              }),
          },
        );
      }}
    />
  );

  return (
    <div className="grid gap-4">
      {gerais.length > 0 && <div className="grid gap-3">{gerais.map(render)}</div>}
      {funcao.length > 0 && (
        <section className="grid gap-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wide text-primary">
            <Activity className="size-4" /> Função / vida diária
          </h2>
          {funcao.map(render)}
          <MilestoneCard patientId={patientId} items={funcao} canEdit={canEdit} />
        </section>
      )}
      {sono.length > 0 && (
        <section className="grid gap-3">
          <h2 className="flex items-center gap-2 font-display text-sm font-bold uppercase tracking-wide text-primary">
            <Moon className="size-4" /> Sono
          </h2>
          {sono.map(render)}
          <WearablePanel patientId={patientId} canEdit={canEdit} />
        </section>
      )}
    </div>
  );
}

/** Depois do D90, oferece repetir o mesmo conjunto em D180 ou na alta. */
function MilestoneCard({
  patientId,
  items,
  canEdit,
}: {
  patientId: string;
  items: Questionnaire[];
  canEdit: boolean;
}) {
  const create = useCreateQuestionnaires();
  if (!canEdit) return null;

  const d90 = items.filter(
    (q) => hasMilestoneCadence(q.name) && isMilestoneOf(q.guidance, "D90"),
  );
  if (d90.length === 0) return null;

  const pending = FUNCTION_EXTRA_MILESTONES.filter(
    (m) => !items.some((q) => isMilestoneOf(q.guidance, m.label)),
  );
  if (pending.length === 0) return null;

  const psfs = items.find((q) => isPsfs(q.name));
  const base = psfs ? [...d90, psfs] : d90;

  function schedule(label: string, days: number) {
    create.mutate(
      {
        patientId,
        items: base.map((q) => ({
          name: q.name,
          panel: FUNCTION_PANEL,
          frequency: q.frequency ?? null,
          is_custom: q.is_custom,
          assignee_id: q.assignee_id,
          assignee_label: q.assignee_label,
          due_date: addDaysIso(days),
          external_system: null,
          guidance: milestoneGuidance(label),
          expected_result: null,
          result_link: null,
          result_file_path: null,
          status: "solicitado" as const,
          needs_doctor_review: false,
        })),
      },
      {
        onSuccess: () => toast.success(`Reaplicação ${label} agendada`),
        onError: (err) =>
          toast.error("Não foi possível agendar", {
            description: err instanceof Error ? err.message : undefined,
          }),
      },
    );
  }

  return (
    <article className="rounded-xl border border-dashed border-border bg-card p-4">
      <h3 className="font-display text-sm font-bold text-primary">
        Paciente segue em acompanhamento depois do D90?
      </h3>
      <p className="mt-1 text-xs text-muted-foreground">
        Repete o mesmo conjunto do Dia 0 ({base.map((q) => q.name).join(" · ")}). O instrumento de
        região só é reaplicado nesses marcos.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {pending.map((m) => (
          <Button
            key={m.key}
            variant="outline"
            size="sm"
            disabled={create.isPending}
            onClick={() => schedule(m.label, m.days)}
          >
            Agendar {m.label}
          </Button>
        ))}
      </div>
    </article>
  );
}

function Row({
  q,
  canEdit,
  ownerName,
  onSave,
}: {
  q: Questionnaire;
  canEdit: boolean;
  ownerName: string;
  onSave: (patch: Partial<Questionnaire>) => void;
}) {
  const [link, setLink] = useState(q.result_link ?? "");
  const [uploading, setUploading] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  async function handleFile(file: File) {
    setUploading(true);
    try {
      const path = await uploadQuestionnaireResult(q.id, file);
      onSave({ result_file_path: path });
    } catch (err) {
      toast.error("Falha ao anexar resultado", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUploading(false);
    }
  }

  async function openFile() {
    if (!q.result_file_path) return;
    try {
      const url = await getQuestionnaireResultUrl(q.result_file_path);
      window.open(url, "_blank", "noopener");
    } catch {
      toast.error("Não foi possível abrir o anexo");
    }
  }

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-primary">{q.name}</h3>
          <p className="text-xs text-muted-foreground">
            {ownerName} · prazo {formatDate(q.due_date)}
            {q.external_system ? ` · ${q.external_system}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {q.frequency && <Badge variant="outline">{frequencyLabel(q.frequency)}</Badge>}
          {q.needs_doctor_review && (
            <Badge variant="outline" className="gap-1">
              <Stethoscope className="size-3" /> Revisão médica
            </Badge>
          )}
          <Badge variant="secondary">{labelOf(QUESTIONNAIRE_STATUSES, q.status)}</Badge>
        </div>
      </div>

      {q.guidance && <p className="mt-2 text-sm text-muted-foreground">{q.guidance}</p>}
      {q.expected_result && (
        <p className="mt-1 text-sm">
          <span className="text-muted-foreground">Resultado esperado: </span>
          {q.expected_result}
        </p>
      )}

      {isSleepDiary(q.name) && (
        <SleepDiaryPanel
          questionnaireId={q.id}
          patientId={q.patient_id}
          startDate={q.created_at.slice(0, 10)}
          canEdit={canEdit}
        />
      )}

      {isPsfs(q.name) && (
        <PsfsPanel questionnaireId={q.id} patientId={q.patient_id} canEdit={canEdit} />
      )}

      {isPgic(q.name) && (
        <div className="mt-3 max-w-sm space-y-1.5">
          <Label htmlFor={`pgic-${q.id}`}>
            Desde o início do tratamento, como o paciente está?
          </Label>
          <Select
            value={q.pgic_score == null ? "" : String(q.pgic_score)}
            disabled={!canEdit}
            onValueChange={(v) => onSave({ pgic_score: Number(v) })}
          >
            <SelectTrigger id={`pgic-${q.id}`}>
              <SelectValue placeholder="Selecione a percepção do paciente" />
            </SelectTrigger>
            <SelectContent>
              {PGIC_OPTIONS.map((o) => (
                <SelectItem key={o.value} value={String(o.value)}>
                  {o.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      )}

      {canEdit && (
        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={q.status}
              onValueChange={(v) => onSave({ status: v as QuestionnaireStatus })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {QUESTIONNAIRE_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor={`link-${q.id}`}>Link do resultado</Label>
            <div className="flex gap-2">
              <Input
                id={`link-${q.id}`}
                value={link}
                placeholder="https://..."
                onChange={(e) => setLink(e.target.value)}
                onBlur={() => {
                  if ((q.result_link ?? "") !== link) onSave({ result_link: link || null });
                }}
              />
              {q.result_link && (
                <Button variant="outline" size="icon" asChild>
                  <a href={q.result_link} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="size-4" />
                  </a>
                </Button>
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Anexo do resultado</Label>
            <div className="flex gap-2">
              <input
                ref={fileRef}
                type="file"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) void handleFile(file);
                  e.target.value = "";
                }}
              />
              <Button
                variant="outline"
                className="flex-1"
                disabled={uploading}
                onClick={() => fileRef.current?.click()}
              >
                <FileUp className="size-4" /> {uploading ? "Enviando..." : "Anexar"}
              </Button>
              {q.result_file_path && (
                <Button variant="outline" size="icon" onClick={() => void openFile()}>
                  <Paperclip className="size-4" />
                </Button>
              )}
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
