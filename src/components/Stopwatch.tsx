import { useEffect, useRef, useState } from "react";
import { Pause, Play, RotateCcw, TimerReset } from "lucide-react";
import { Button } from "@/components/ui/button";

function format(ms: number) {
  const total = ms / 1000;
  const m = Math.floor(total / 60);
  const s = Math.floor(total % 60);
  const cs = Math.floor((ms % 1000) / 10);
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}.${String(cs).padStart(2, "0")}`;
}

/** Cronômetro de apoio para os testes de execução por tempo (5xSTS, TUG, marcha). */
export function Stopwatch({
  initialSeconds,
  onSave,
}: {
  initialSeconds?: number | null;
  onSave: (seconds: number) => void;
}) {
  const [elapsed, setElapsed] = useState((initialSeconds ?? 0) * 1000);
  const [running, setRunning] = useState(false);
  const startRef = useRef(0);
  const baseRef = useRef(elapsed);

  useEffect(() => {
    if (!running) return;
    startRef.current = performance.now();
    const id = window.setInterval(() => {
      setElapsed(baseRef.current + (performance.now() - startRef.current));
    }, 50);
    return () => window.clearInterval(id);
  }, [running]);

  function toggle() {
    if (running) {
      baseRef.current = elapsed;
      setRunning(false);
    } else {
      baseRef.current = elapsed;
      setRunning(true);
    }
  }

  function reset() {
    setRunning(false);
    baseRef.current = 0;
    setElapsed(0);
  }

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2">
      <TimerReset className="size-4 text-primary" />
      <span className="font-display text-xl font-extrabold tabular-nums text-primary">
        {format(elapsed)}
      </span>
      <div className="ml-auto flex gap-2">
        <Button size="sm" variant={running ? "secondary" : "default"} onClick={toggle}>
          {running ? <Pause className="size-4" /> : <Play className="size-4" />}
          {running ? "Pausar" : "Iniciar"}
        </Button>
        <Button size="sm" variant="outline" onClick={reset}>
          <RotateCcw className="size-4" /> Zerar
        </Button>
        <Button
          size="sm"
          variant="outline"
          disabled={elapsed === 0}
          onClick={() => {
            setRunning(false);
            baseRef.current = elapsed;
            onSave(Number((elapsed / 1000).toFixed(2)));
          }}
        >
          Registrar tempo
        </Button>
      </div>
    </div>
  );
}
