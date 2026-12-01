import { useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileUp, MapPin, Paperclip, Sparkles, Stethoscope } from "lucide-react";
import { toast } from "sonner";
import {
  useFunctionalTests,
  useSaveFunctionalTest,
  uploadFunctionalTestFile,
  getFunctionalTestFileUrl,
  useTeam,
  type FunctionalTest,
} from "@/lib/data";
import { generateFunctionalTestReport } from "@/lib/functional-test-report.functions";
import { FUNCTIONAL_TEST_STATUSES, type FunctionalTestStatus } from "@/lib/functional-tests";
import { formatDate, labelOf } from "@/lib/domain";
import { Stopwatch } from "@/components/Stopwatch";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";


export function FunctionalTestPanel({
  patientId,
  canEdit,
}: {
  patientId: string;
  canEdit: boolean;
}) {
  const { data: items = [], isLoading } = useFunctionalTests(patientId);
  const { data: team = [] } = useTeam();
  const save = useSaveFunctionalTest();

  if (isLoading) return <p className="text-sm text-muted-foreground">Carregando testes...</p>;

  if (items.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
        Nenhum teste funcional solicitado para este paciente.
      </p>
    );
  }

  return (
    <div className="grid gap-3">
      {items.map((t) => (
        <Row
          key={t.id}
          test={t}
          canEdit={canEdit}
          ownerName={team.find((m) => m.id === t.assignee_id)?.full_name ?? t.assignee_label ?? "—"}
          onSave={(patch) => {
            save.mutate(
              { id: t.id, ...patch },
              {
                onSuccess: () => toast.success("Teste atualizado"),
                onError: (err) =>
                  toast.error("Não foi possível atualizar", {
                    description: err instanceof Error ? err.message : undefined,
                  }),
              },
            );
          }}
        />
      ))}
    </div>
  );
}

function Row({
  test,
  canEdit,
  ownerName,
  onSave,
}: {
  test: FunctionalTest;
  canEdit: boolean;
  ownerName: string;
  onSave: (patch: Partial<FunctionalTest>) => void;
}) {
  const [result, setResult] = useState(test.result_text ?? "");
  const [uploading, setUploading] = useState(false);
  const [generating, setGenerating] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const runReport = useServerFn(generateFunctionalTestReport);
  const queryClient = useQueryClient();

  async function makeReport() {
    setGenerating(true);
    try {
      await runReport({ data: { testId: test.id } });
      void queryClient.invalidateQueries({ queryKey: ["functional_tests"] });
      toast.success("Relatório gerado");
    } catch (err) {
      toast.error("Não foi possível gerar o relatório", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setGenerating(false);
    }
  }


  async function handleFile(file: File) {
    setUploading(true);
    try {
      const path = await uploadFunctionalTestFile(test.id, file);
      onSave({ result_file_path: path });
    } catch (err) {
      toast.error("Falha ao anexar documento", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setUploading(false);
    }
  }

  async function openFile() {
    if (!test.result_file_path) return;
    try {
      const url = await getFunctionalTestFileUrl(test.result_file_path);
      window.open(url, "_blank", "noopener");
    } catch {
      toast.error("Não foi possível abrir o anexo");
    }
  }

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display font-bold text-primary">{test.name}</h3>
          <p className="flex flex-wrap items-center gap-1 text-xs text-muted-foreground">
            {ownerName} · prazo {formatDate(test.due_date)}
            {test.location ? (
              <>
                {" · "}
                <MapPin className="size-3" /> {test.location}
              </>
            ) : null}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {test.needs_doctor_review && (
            <Badge variant="outline" className="gap-1">
              <Stethoscope className="size-3" /> Revisão médica
            </Badge>
          )}
          <Badge variant="secondary">{labelOf(FUNCTIONAL_TEST_STATUSES, test.status)}</Badge>
        </div>
      </div>

      {test.guidance && <p className="mt-2 text-sm text-muted-foreground">{test.guidance}</p>}

      {canEdit ? (
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label>Status</Label>
            <Select
              value={test.status}
              onValueChange={(v) => onSave({ status: v as FunctionalTestStatus })}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {FUNCTIONAL_TEST_STATUSES.map((s) => (
                  <SelectItem key={s.value} value={s.value}>
                    {s.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label>Documento do teste</Label>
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
              {test.result_file_path && (
                <Button variant="outline" size="icon" onClick={() => void openFile()}>
                  <Paperclip className="size-4" />
                </Button>
              )}
            </div>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label>Cronômetro do teste</Label>
            <Stopwatch
              initialSeconds={test.elapsed_seconds ?? null}
              onSave={(seconds) => onSave({ elapsed_seconds: seconds })}
            />
            {test.elapsed_seconds != null && (
              <p className="text-xs text-muted-foreground">
                Tempo registrado: {test.elapsed_seconds}s
              </p>
            )}
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor={`ftresult-${test.id}`}>Resultado</Label>
            <Textarea
              id={`ftresult-${test.id}`}
              rows={2}
              maxLength={500}
              value={result}
              placeholder="Registre o valor ou a medida obtida"
              onChange={(e) => setResult(e.target.value)}
              onBlur={() => {
                if ((test.result_text ?? "") !== result) onSave({ result_text: result || null });
              }}
            />
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <Label>Relatório do teste de força (IA)</Label>
              <Button
                variant="outline"
                size="sm"
                disabled={generating || (!test.result_text && test.elapsed_seconds == null)}
                onClick={() => void makeReport()}
              >
                <Sparkles className="size-4" />
                {generating ? "Gerando..." : test.ai_report ? "Gerar novamente" : "Gerar relatório"}
              </Button>
            </div>
            {test.ai_report ? (
              <p className="whitespace-pre-wrap rounded-lg border border-border bg-muted/30 p-3 text-sm">
                {test.ai_report}
              </p>
            ) : (
              <p className="text-xs text-muted-foreground">
                Registre o resultado ou o tempo para gerar um resumo descritivo. A interpretação
                final é sempre do médico.
              </p>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-2 space-y-2 text-sm">
          {test.result_text && (
            <p>
              <span className="text-muted-foreground">Resultado: </span>
              {test.result_text}
            </p>
          )}
          {test.elapsed_seconds != null && (
            <p>
              <span className="text-muted-foreground">Tempo: </span>
              {test.elapsed_seconds}s
            </p>
          )}
          {test.ai_report && <p className="whitespace-pre-wrap">{test.ai_report}</p>}
        </div>
      )}
    </article>
  );
}
