import { useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Sparkles, Stethoscope, Wand2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { useDiagnosisMaps } from "@/lib/data";
import { guessDiagnosis } from "@/lib/diagnosis.functions";
import { matchDiagnosis, matchLabel, type DiagnosisMap } from "@/lib/diagnosis";

interface Props {
  value: string;
  onChange: (value: string) => void;
  /** Marca os itens sugeridos nos painéis, sem travar nada. */
  onApply: (map: DiagnosisMap) => void;
  /** Remove apenas o que foi sugerido pela máquina. */
  onClear: () => void;
  appliedName: string | null;
}

export function DiagnosisSuggest({ value, onChange, onApply, onClear, appliedName }: Props) {
  const { data: maps = [] } = useDiagnosisMaps();
  const ask = useServerFn(guessDiagnosis);
  const [asking, setAsking] = useState(false);
  const [aiGuess, setAiGuess] = useState<DiagnosisMap | null>(null);
  const [aiMiss, setAiMiss] = useState(false);

  const matches = useMemo(() => matchDiagnosis(value, maps), [value, maps]);
  const active = maps.filter((m) => m.active);

  function countOf(map: DiagnosisMap) {
    return (
      map.questionnaires.length +
      map.functional_tests.length +
      map.sleep_items.length +
      map.function_items.length
    );
  }

  async function askAi() {
    setAsking(true);
    setAiGuess(null);
    setAiMiss(false);
    try {
      const res = await ask({
        data: { text: value, known: active.map((m) => m.name) },
      });
      if (res.error) {
        toast.error(res.error);
        return;
      }
      const hit = active.find((m) => m.name === res.name);
      if (hit) setAiGuess(hit);
      else setAiMiss(true);
    } catch {
      toast.error("Não foi possível consultar a IA agora.");
    } finally {
      setAsking(false);
    }
  }

  function apply(map: DiagnosisMap) {
    onApply(map);
    setAiGuess(null);
    setAiMiss(false);
    toast.success(`Sugestões de ${map.name} marcadas. Confira antes de gerar o plano.`);
  }

  return (
    <section className="mt-5 rounded-xl border-2 border-primary/20 bg-card p-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="min-w-[260px] flex-1">
          <Label htmlFor="diagnostico" className="flex items-center gap-2 text-primary">
            <Stethoscope className="size-4" /> Queixa / diagnóstico principal
          </Label>
          <Input
            id="diagnostico"
            list="diagnostico-conhecidos"
            value={value}
            onChange={(e) => {
              onChange(e.target.value);
              setAiGuess(null);
              setAiMiss(false);
            }}
            placeholder="Ex.: fibromialgia, dor lombar, ansiedade"
            className="mt-1"
          />
          <datalist id="diagnostico-conhecidos">
            {active.map((m) => (
              <option key={m.id} value={m.name} />
            ))}
          </datalist>
          <p className="mt-1 text-xs text-muted-foreground">
            Escreva do seu jeito. A sugestão apenas pré-marca itens — você confirma ou desmarca.
          </p>
        </div>
        {appliedName ? (
          <Button type="button" variant="outline" size="sm" onClick={onClear}>
            <X className="size-4" /> Limpar sugestões
          </Button>
        ) : null}
      </div>

      {appliedName ? (
        <p className="mt-3 rounded-lg bg-primary/5 p-2 text-xs font-medium text-primary">
          Itens marcados por sugestão de: {appliedName}
        </p>
      ) : null}

      {matches.length > 0 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2">
          {matches.map((m) => (
            <Button
              key={m.map.id}
              type="button"
              size="sm"
              variant={m.kind === "exato" || m.kind === "apelido" ? "default" : "outline"}
              onClick={() => apply(m.map)}
            >
              <Sparkles className="size-4" /> {m.map.name}
              <Badge variant="secondary" className="ml-1">{countOf(m.map)} itens</Badge>
            </Button>
          ))}
          <span className="text-xs text-muted-foreground">{matchLabel(matches[0]!.kind)}</span>
        </div>
      ) : null}

      {matches.length === 0 && value.trim().length >= 3 ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
          <span>Não reconheci esse termo na sua tabela.</span>
          <Button type="button" size="sm" variant="outline" onClick={() => void askAi()} disabled={asking}>
            <Wand2 className="size-4" /> {asking ? "Consultando…" : "Perguntar à IA"}
          </Button>
          <Link to="/diagnosticos" className="underline underline-offset-2">
            cadastrar este diagnóstico
          </Link>
        </div>
      ) : null}

      {aiGuess ? (
        <div className="mt-3 flex flex-wrap items-center gap-2 rounded-lg border border-dashed border-primary/40 p-2 text-xs">
          <span>A IA entendeu como</span>
          <Button type="button" size="sm" onClick={() => apply(aiGuess)}>
            <Sparkles className="size-4" /> {aiGuess.name}
            <Badge variant="secondary" className="ml-1">{countOf(aiGuess)} itens</Badge>
          </Button>
          <span className="text-muted-foreground">confirme antes de usar.</span>
        </div>
      ) : null}

      {aiMiss ? (
        <p className="mt-3 text-xs text-muted-foreground">
          A IA também não encontrou correspondência. Marque os itens à mão ou{" "}
          <Link to="/diagnosticos" className="underline underline-offset-2">
            cadastre esse diagnóstico
          </Link>
          .
        </p>
      ) : null}
    </section>
  );
}
