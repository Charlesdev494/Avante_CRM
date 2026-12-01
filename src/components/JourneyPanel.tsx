import { Link } from "@tanstack/react-router";
import { useMemo } from "react";
import { FileText } from "lucide-react";
import { useQuestionnaireResponses, type QuestionnaireResponse } from "@/lib/screening-data";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";

/** Considera "novidade" uma resposta enviada nos últimos 30 dias. */
export const RECENT_DAYS = 30;

/** Guarda, no navegador, a última vez que a equipe abriu os resultados do paciente. */
function seenKey(patientId: string) {
  return `journey:seen:${patientId}`;
}

export function lastSeen(patientId: string): number {
  if (typeof window === "undefined") return 0;
  return Number(window.localStorage.getItem(seenKey(patientId)) ?? 0);
}

export function markSeen(patientId: string) {
  if (typeof window === "undefined") return;
  window.localStorage.setItem(seenKey(patientId), String(Date.now()));
}

/** Mantém apenas a resposta mais recente de cada questionário. */
export function latestByInstrument(responses: QuestionnaireResponse[]) {
  const mapa = new Map<string, QuestionnaireResponse>();
  for (const r of responses) {
    const atual = mapa.get(r.questionnaire_name);
    if (!atual || new Date(r.submitted_at) > new Date(atual.submitted_at)) {
      mapa.set(r.questionnaire_name, r);
    }
  }
  return [...mapa.values()].sort(
    (a, b) => new Date(b.submitted_at).getTime() - new Date(a.submitted_at).getTime(),
  );
}

/** Existe resposta recente que a equipe ainda não abriu? */
export function hasNewResponse(responses: QuestionnaireResponse[], patientId: string) {
  const limite = Date.now() - RECENT_DAYS * 86_400_000;
  const visto = lastSeen(patientId);
  return responses.some((r) => {
    const t = new Date(r.submitted_at).getTime();
    return t >= limite && t > visto;
  });
}

/**
 * Seção somente leitura com os questionários por diagnóstico que o paciente já
 * respondeu. A jornada apenas exibe esses resultados; a coleta continua no link
 * de triagem, disparado pelo diagnóstico.
 */
export function OtherInstruments({
  patientId,
  responses: fornecidas,
}: {
  patientId: string;
  /** Respostas já carregadas pela tela de lista, para não repetir a consulta por paciente. */
  responses?: QuestionnaireResponse[];
}) {
  const { data: buscadas = [] } = useQuestionnaireResponses(fornecidas ? undefined : patientId);
  const responses = fornecidas ?? buscadas;
  const itens = useMemo(() => latestByInstrument(responses), [responses]);

  return (
    <div className="mt-3 border-t border-border pt-3">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-primary">
          <FileText className="size-3.5" /> Outros instrumentos
        </p>
        <Button size="sm" variant="ghost" asChild onClick={() => markSeen(patientId)}>
          <Link to="/perfil-clinico/$id" params={{ id: patientId }}>
            Ver ficha completa
          </Link>
        </Button>
      </div>

      {itens.length === 0 ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Nenhum questionário por diagnóstico respondido até agora.
        </p>
      ) : (
        <ul className="mt-2 space-y-1">
          {itens.map((r) => (
            <li key={r.id} className="flex flex-wrap items-baseline justify-between gap-2 text-xs">
              <span className="text-primary">{r.questionnaire_name}</span>
              <span className="text-muted-foreground">
                {r.score !== null && <strong className="text-primary">{r.score}</strong>}
                {r.score !== null && " · "}
                {formatDate(r.submitted_at)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

/** Painel da jornada para a ficha do paciente: por enquanto, os resultados já coletados. */
export function JourneyPanel({ patientId }: { patientId: string }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-base font-bold text-primary">Jornada do paciente</h2>
      <p className="mt-1 text-xs text-muted-foreground">
        O pulso de 14 dias acompanha só PSFS, PGIC e sono — sem perguntas de dor. Os questionários por diagnóstico aparecem abaixo,
        somente para consulta.
      </p>
      <OtherInstruments patientId={patientId} />
    </section>
  );
}
