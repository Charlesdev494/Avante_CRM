import { useState } from "react";
import { toast } from "sonner";
import { CheckCircle2, Bot, Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { AGENT_CARDS, CULTURE_QUESTIONS, type CultureQuestion } from "@/lib/agent-culture";
import {
  useAgentCulture,
  useSaveAgentCulture,
  useClearAgentCulture,
  useBusinessUnits,
  type AgentCultureRow,
} from "@/lib/data";

const GENERAL = "geral";

/** Apresentação dos agentes e entrevista de cultura que define o tom de voz deles. */
export function AgentPreparation() {
  const { data: culture = [] } = useAgentCulture();
  const { data: units = [] } = useBusinessUnits();
  const [scope, setScope] = useState<string>(GENERAL);
  const unitId = scope === GENERAL ? null : scope;

  const rowFor = (key: string): { row: AgentCultureRow | undefined; inherited: boolean } => {
    const own = culture.find(
      (c) => c.question_key === key && (unitId ? c.unit_id === unitId : !c.unit_id),
    );
    if (own) return { row: own, inherited: false };
    if (!unitId) return { row: undefined, inherited: false };
    const general = culture.find((c) => c.question_key === key && !c.unit_id);
    return { row: general, inherited: Boolean(general) };
  };

  const answered = CULTURE_QUESTIONS.filter((q) => rowFor(q.key).row?.answer.trim()).length;
  const topics = Array.from(new Set(CULTURE_QUESTIONS.map((q) => q.topic)));

  return (
    <div className="space-y-8">
      <section>
        <h2 className="font-display text-lg font-bold text-primary">Quem é cada agente</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Nenhum deles fala com o paciente sozinho. Eles preparam o texto e a leitura; quem envia é
          sempre uma pessoa da equipe.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {AGENT_CARDS.map((a) => (
            <Card key={a.id}>
              <CardHeader className="pb-2">
                <CardTitle className="flex items-center gap-2 text-base text-primary">
                  <Bot className="size-4" />
                  {a.name}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-sm">
                <p className="text-foreground">{a.role}</p>
                <p className="text-muted-foreground">
                  <span className="font-semibold text-foreground">Ele lê:</span> {a.reads}
                </p>
                <p className="text-muted-foreground">
                  <span className="font-semibold text-foreground">Ele entrega:</span> {a.delivers}
                </p>
                <p className="text-muted-foreground">
                  <span className="font-semibold text-foreground">Ele nunca:</span> {a.never}
                </p>
              </CardContent>
            </Card>
          ))}
        </div>
      </section>

      <section>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-primary">
              Entrevista de cultura da clínica
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Responda com as suas palavras. É isso que faz os agentes escreverem como a sua equipe
              escreve, e não como um robô.
            </p>
          </div>
          <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold text-muted-foreground">
            {answered} de {CULTURE_QUESTIONS.length} respondidas
          </span>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2">
          <Building2 className="size-4 text-primary" />
          <Button
            size="sm"
            variant={scope === GENERAL ? "default" : "outline"}
            onClick={() => setScope(GENERAL)}
          >
            Vale para todas
          </Button>
          {units.map((u) => (
            <Button
              key={u.id}
              size="sm"
              variant={scope === u.id ? "default" : "outline"}
              onClick={() => setScope(u.id)}
            >
              {u.name}
            </Button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted-foreground">
          {unitId
            ? "Nesta unidade, o que você escrever aqui substitui a resposta geral. Sem resposta própria, vale a geral."
            : "As respostas gerais valem para todas as unidades que não tiverem resposta própria."}
        </p>

        <div className="mt-4 space-y-6">
          {topics.map((topic) => (
            <div key={topic}>
              <h3 className="mb-2 font-display text-sm font-bold uppercase tracking-wide text-primary">
                {topic}
              </h3>
              <div className="space-y-3">
                {CULTURE_QUESTIONS.filter((q) => q.topic === topic).map((q) => {
                  const { row, inherited } = rowFor(q.key);
                  return (
                    <CultureField
                      key={`${scope}-${q.key}`}
                      question={q}
                      unitId={unitId}
                      inherited={inherited}
                      initial={row?.answer ?? ""}
                    />
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

function CultureField({
  question,
  initial,
  unitId,
  inherited,
}: {
  question: CultureQuestion;
  initial: string;
  unitId: string | null;
  inherited: boolean;
}) {
  const save = useSaveAgentCulture();
  const clear = useClearAgentCulture();
  const [value, setValue] = useState(initial);
  const [loaded, setLoaded] = useState(initial);

  // Recarrega quando a resposta chega do banco depois da montagem.
  if (initial !== loaded && value === loaded) {
    setLoaded(initial);
    setValue(initial);
  }

  const dirty = value.trim() !== initial.trim();

  async function submit() {
    try {
      await save.mutateAsync({
        question_key: question.key,
        question: question.question,
        answer: value.trim(),
        unit_id: unitId,
      });
      toast.success("Resposta guardada. Os agentes já usam isso.");
    } catch (e) {
      toast.error("Não foi possível guardar", { description: (e as Error).message });
    }
  }

  async function backToGeneral() {
    if (!unitId) return;
    try {
      await clear.mutateAsync({ question_key: question.key, unit_id: unitId });
      toast.success("Esta unidade voltou a usar a resposta geral.");
    } catch (e) {
      toast.error("Não foi possível voltar", { description: (e as Error).message });
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <div className="flex items-start justify-between gap-3">
        <p className="font-semibold text-foreground">{question.question}</p>
        {initial.trim() && !dirty && !inherited ? (
          <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-status-ok" />
        ) : null}
      </div>
      <p className="mt-1 text-xs text-muted-foreground">{question.hint}</p>
      {inherited ? (
        <p className="mt-1 text-xs font-semibold text-status-warn">
          Usando a resposta geral. Guarde para criar uma resposta só desta unidade.
        </p>
      ) : null}
      <Textarea
        className="mt-2 min-h-20"
        placeholder={question.placeholder}
        value={value}
        onChange={(e) => setValue(e.target.value)}
      />
      <div className="mt-2 flex flex-wrap gap-2">
        <Button size="sm" onClick={submit} disabled={!dirty || save.isPending}>
          {save.isPending ? "Guardando..." : "Guardar resposta"}
        </Button>
        {!value.trim() ? (
          <Button size="sm" variant="ghost" onClick={() => setValue(question.placeholder)}>
            Usar exemplo e editar
          </Button>
        ) : null}
        {unitId && !inherited && initial.trim() ? (
          <Button size="sm" variant="ghost" onClick={backToGeneral} disabled={clear.isPending}>
            Voltar à resposta geral
          </Button>
        ) : null}
      </div>
    </div>
  );
}
