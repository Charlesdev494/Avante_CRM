import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { itemVisible, type Instrument, type InstrumentAnswers, type InstrumentItem } from "@/lib/instruments";

interface Props {
  instrument: Instrument;
  answers: InstrumentAnswers;
  onChange: (answers: InstrumentAnswers) => void;
}

/** Renderiza as perguntas de um instrumento a partir da definição do banco. */
export function InstrumentForm({ instrument, answers, onChange }: Props) {
  const likert = instrument.scoring.likert ?? [];

  function set(id: string, value: string | number | string[]) {
    onChange({ ...answers, [id]: value });
  }

  function toggleMulti(id: string, option: string) {
    const atual = Array.isArray(answers[id]) ? (answers[id] as string[]) : [];
    set(id, atual.includes(option) ? atual.filter((o) => o !== option) : [...atual, option]);
  }

  return (
    <div className="space-y-4">
      {instrument.intro && <p className="text-sm text-muted-foreground">{instrument.intro}</p>}

      {instrument.items.map((item: InstrumentItem) => {
        if (!itemVisible(item, answers)) return null;
        const valor = answers[item.id];
        return (
          <div key={item.id} className="rounded-xl border border-border bg-card p-4">
            <Label htmlFor={item.id} className="text-sm font-semibold text-primary">
              {item.label}
            </Label>
            {item.help && <p className="mt-1 text-xs text-muted-foreground">{item.help}</p>}

            {item.type === "scale" && (
              <div className="mt-3 flex flex-wrap gap-1">
                {Array.from({ length: item.max - item.min + 1 }, (_, i) => item.min + i).map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${item.label}: ${n}`}
                    onClick={() => set(item.id, n)}
                    className={`size-9 rounded-md border text-sm font-medium transition ${
                      valor === n
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input bg-background hover:bg-muted"
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            )}

            {item.type === "choice" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {item.options.map((o) => (
                  <Opcao key={o} ativo={valor === o} onClick={() => set(item.id, o)} label={o} />
                ))}
              </div>
            )}

            {item.type === "multi" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {item.options.map((o) => (
                  <Opcao
                    key={o}
                    ativo={Array.isArray(valor) && valor.includes(o)}
                    onClick={() => toggleMulti(item.id, o)}
                    label={o}
                  />
                ))}
              </div>
            )}

            {item.type === "choice_score" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {item.options.map((o) => (
                  <Opcao
                    key={o.l}
                    ativo={valor === o.v}
                    onClick={() => set(item.id, o.v)}
                    label={o.l}
                  />
                ))}
              </div>
            )}

            {item.type === "likert" && (
              <div className="mt-3 flex flex-wrap gap-2">
                {likert.map((o) => (
                  <Opcao
                    key={o.l}
                    ativo={valor === o.v}
                    onClick={() => set(item.id, o.v)}
                    label={o.l}
                  />
                ))}
              </div>
            )}

            {item.type === "time" && (
              <Input
                id={item.id}
                type="time"
                className="mt-3 w-40"
                value={String(valor ?? "")}
                onChange={(e) => set(item.id, e.target.value)}
              />
            )}

            {item.type === "number" && (
              <Input
                id={item.id}
                type="number"
                inputMode="decimal"
                min={item.min}
                max={item.max}
                className="mt-3 w-40"
                value={valor === undefined ? "" : String(valor)}
                onChange={(e) => set(item.id, e.target.value === "" ? "" : Number(e.target.value))}
              />
            )}

            {item.type === "text" &&
              (item.id.startsWith("atividade") || item.id === "principal" ? (
                <Input
                  id={item.id}
                  className="mt-3"
                  value={String(valor ?? "")}
                  onChange={(e) => set(item.id, e.target.value)}
                />
              ) : (
                <Textarea
                  id={item.id}
                  className="mt-3"
                  rows={3}
                  value={String(valor ?? "")}
                  onChange={(e) => set(item.id, e.target.value)}
                />
              ))}
          </div>
        );
      })}
    </div>
  );
}

function Opcao({ ativo, onClick, label }: { ativo: boolean; onClick: () => void; label: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3 py-1.5 text-sm transition ${
        ativo
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-background hover:bg-muted"
      }`}
    >
      {label}
    </button>
  );
}
