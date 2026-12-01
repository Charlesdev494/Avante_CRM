import { useRef, useState } from "react";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
export interface HexAxisLike {
  chave: string;
  rotulo: string;
  nota: number | null;
  valor_bruto: number | null;
  unidade: string;
  faixa?: string | null;
}

export interface HexagonoProps {
  eixos: HexAxisLike[];
  anterior?: HexAxisLike[] | null;
  /** Cor do polígono atual (identidade do módulo). */
  cor?: string;
  /** Texto do eixo sem dado. */
  vazio?: string;
  /** Legenda do anel de 50. */
  zona?: string;
  data_atual: string;
  data_anterior?: string | null;
  tamanho?: number;
  /** Versão clara fixa (PDF). */
  print?: boolean;
}

const fmt = (d: string) => d.slice(0, 10).split("-").reverse().join("/");

function geometry(size: number) {
  const cx = size / 2 + 110;
  const cy = size / 2 + 40;
  const R = size / 2 - 10;
  const pt = (i: number, n: number) => {
    const ang = -Math.PI / 2 + (i * Math.PI) / 3;
    const r = (R * n) / 100;
    return [cx + r * Math.cos(ang), cy + r * Math.sin(ang)] as const;
  };
  return { cx, cy, R, pt, w: size + 220, h: size + 80 };
}

/** Gera o SVG como texto (mesmo desenho da tela, versão clara) — usado no PDF e no PNG. */
export function hexagonSvgString(p: Omit<HexagonoProps, "print">): string {
  const cor = p.cor ?? "#1e3a8a";
  const vazio = p.vazio ?? "não realizado";
  const zona = p.zona ?? "Zona de risco";
  const size = p.tamanho ?? 320;
  const { pt, w, h, cx, cy } = geometry(size);
  const poly = (n: number) => [0, 1, 2, 3, 4, 5].map((i) => pt(i, n).join(",")).join(" ");
  const rings = [25, 75, 100].map((n) => `<polygon points="${poly(n)}" fill="none" stroke="#d4d9de" stroke-width="1"/>`).join("");
  const risk = `<polygon points="${poly(50)}" fill="rgba(220,38,38,0.07)" stroke="#dc2626" stroke-dasharray="4 3" stroke-width="1.2"/>`;
  const spokes = [0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = pt(i, 100); return `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#e5e7eb"/>`; }).join("");
  const shape = (ax: HexAxisLike[]) => ax.map((a, i) => (a.nota == null ? null : pt(i, a.nota).join(","))).filter(Boolean).join(" ");
  const nulls = p.eixos.filter((a) => a.nota == null).length;
  const prev = p.anterior && p.anterior.filter((a) => a.nota == null).length < 3
    ? `<polygon points="${shape(p.anterior)}" fill="none" stroke="#6b7280" stroke-dasharray="5 4" stroke-width="1.5"/>` : "";
  const cur = nulls < 3
    ? `<polygon points="${shape(p.eixos)}" fill="${cor}26" stroke="${cor}" stroke-width="2"/>` +
      p.eixos.map((a, i) => { if (a.nota == null) return ""; const [x, y] = pt(i, a.nota); return `<circle cx="${x}" cy="${y}" r="3.5" fill="${cor}"/>`; }).join("")
    : `<text x="${cx}" y="${cy}" text-anchor="middle" font-size="13" fill="#6b7280">Avaliação incompleta</text>`;
  const labels = p.eixos.map((a, i) => {
    const [x, y] = pt(i, 122);
    const anchor = Math.abs(x - cx) < 5 ? "middle" : x > cx ? "start" : "end";
    const grey = a.nota == null;
    return `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="12" font-weight="600" fill="${grey ? "#9ca3af" : "#1e293b"}">${a.rotulo}</text>` +
      `<text x="${x}" y="${y + 14}" text-anchor="${anchor}" font-size="11" fill="${grey ? "#9ca3af" : a.nota! < 50 ? "#dc2626" : cor}">${grey ? vazio : a.nota}</text>`;
  }).join("");
  const legend = `<g font-size="11" fill="#374151">
    <rect x="20" y="${h - 18}" width="12" height="4" fill="${cor}"/><text x="36" y="${h - 13}">Atual (${fmt(p.data_atual)})</text>
    ${p.anterior && p.data_anterior ? `<line x1="170" y1="${h - 16}" x2="184" y2="${h - 16}" stroke="#6b7280" stroke-dasharray="3 2" stroke-width="2"/><text x="188" y="${h - 13}">Anterior (${fmt(p.data_anterior)})</text>` : ""}
    <line x1="${w - 110}" y1="${h - 16}" x2="${w - 96}" y2="${h - 16}" stroke="#dc2626" stroke-dasharray="3 2" stroke-width="2"/><text x="${w - 92}" y="${h - 13}">${zona}</text></g>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h + 10}" width="${w}" height="${h + 10}" font-family="Arial, sans-serif"><rect width="100%" height="100%" fill="#ffffff"/>${rings}${spokes}${risk}${prev}${cur}${labels}${legend}</svg>`;
}

export async function hexagonPng(svg: string): Promise<Blob | null> {
  const img = new Image();
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
  const c = document.createElement("canvas");
  c.width = img.width * 2;
  c.height = img.height * 2;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  ctx.scale(2, 2);
  ctx.drawImage(img, 0, 0);
  URL.revokeObjectURL(url);
  return new Promise((res) => c.toBlob(res, "image/png"));
}

export function Hexagono(p: HexagonoProps) {
  const cor = p.cor;
  const vazio = p.vazio ?? "não realizado";
  const zona = p.zona ?? "Zona de risco";
  const size = p.tamanho ?? 320;
  const { pt, w, h, cx, cy } = geometry(size);
  const [tip, setTip] = useState<number | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const poly = (n: number) => [0, 1, 2, 3, 4, 5].map((i) => pt(i, n).join(",")).join(" ");
  const shape = (ax: HexAxisLike[]) => ax.map((a, i) => (a.nota == null ? null : pt(i, a.nota).join(","))).filter(Boolean).join(" ");
  const nulls = p.eixos.filter((a) => a.nota == null).length;

  async function exportPng() {
    const blob = await hexagonPng(hexagonSvgString(p));
    if (!blob) return;
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `hexagono-${p.eixos[0]?.chave ?? ""}-${p.data_atual.slice(0, 10)}.png`;
    a.click();
  }

  const t = tip != null ? p.eixos[tip] : null;
  const tPrev = tip != null ? p.anterior?.[tip] : null;

  return (
    <div ref={ref} className="relative inline-block max-w-full">
      <svg viewBox={`0 0 ${w} ${h}`} className="h-auto w-full max-w-[540px]" fontFamily="Arial, sans-serif">
        {[25, 75, 100].map((n) => <polygon key={n} points={poly(n)} fill="none" className="stroke-border" strokeWidth={1} />)}
        {[0, 1, 2, 3, 4, 5].map((i) => { const [x, y] = pt(i, 100); return <line key={i} x1={cx} y1={cy} x2={x} y2={y} className="stroke-border/60" />; })}
        <polygon points={poly(50)} className="fill-destructive/10 stroke-destructive" strokeDasharray="4 3" strokeWidth={1.2} />
        {p.anterior && p.anterior.filter((a) => a.nota == null).length < 3 && (
          <polygon points={shape(p.anterior)} fill="none" className="stroke-muted-foreground" strokeDasharray="5 4" strokeWidth={1.5} />
        )}
        {nulls < 3 ? (
          <>
            <polygon points={shape(p.eixos)} className={cor ? "" : "fill-primary/15 stroke-primary"} style={cor ? { fill: cor, fillOpacity: 0.15, stroke: cor } : undefined} strokeWidth={2} />
            {p.eixos.map((a, i) => {
              if (a.nota == null) return null;
              const [x, y] = pt(i, a.nota);
              return <circle key={i} cx={x} cy={y} r={5} className={cor ? "cursor-pointer" : "fill-primary cursor-pointer"} style={cor ? { fill: cor } : undefined} onMouseEnter={() => setTip(i)} onMouseLeave={() => setTip(null)} />;
            })}
          </>
        ) : (
          <text x={cx} y={cy} textAnchor="middle" fontSize={13} className="fill-muted-foreground">Avaliação incompleta</text>
        )}
        {p.eixos.map((a, i) => {
          const [x, y] = pt(i, 122);
          const anchor = Math.abs(x - cx) < 5 ? "middle" : x > cx ? "start" : "end";
          const grey = a.nota == null;
          return (
            <g key={a.chave} onMouseEnter={() => setTip(i)} onMouseLeave={() => setTip(null)}>
              <text x={x} y={y} textAnchor={anchor} fontSize={12} fontWeight={600} className={grey ? "fill-muted-foreground" : "fill-foreground"}>{a.rotulo}</text>
              <text x={x} y={y + 14} textAnchor={anchor} fontSize={11} className={grey ? "fill-muted-foreground" : a.nota! < 50 ? "fill-destructive" : "fill-primary"}>
                {grey ? vazio : a.nota}
              </text>
            </g>
          );
        })}
      </svg>
      {t && (
        <div className="absolute left-2 top-2 rounded-md border border-border bg-popover px-2 py-1 text-xs shadow">
          <p className="font-semibold">{t.rotulo}</p>
          <p>{t.valor_bruto ?? "—"} {t.unidade} · nota {t.nota ?? "—"}{t.faixa ? ` · ${t.faixa}` : ""}</p>
          {tPrev?.nota != null && t.nota != null && (
            <p className="text-muted-foreground">Variação: {t.nota - tPrev.nota > 0 ? "+" : ""}{t.nota - tPrev.nota} pontos</p>
          )}
        </div>
      )}
      <div className="mt-1 flex flex-wrap items-center gap-3 text-[11px] text-muted-foreground">
        <span className="flex items-center gap-1"><span className="inline-block h-1 w-3 bg-primary" style={cor ? { background: cor } : undefined} /> Atual ({fmt(p.data_atual)})</span>
        {p.anterior && p.data_anterior && (
          <span className="flex items-center gap-1"><span className="inline-block w-3 border-t-2 border-dashed border-muted-foreground" /> Anterior ({fmt(p.data_anterior)})</span>
        )}
        <span className="flex items-center gap-1"><span className="inline-block w-3 border-t-2 border-dashed border-destructive" /> {zona}</span>
        {!p.print && (
          <Button type="button" size="sm" variant="ghost" className="h-6 px-2 text-[11px]" onClick={() => void exportPng()}>
            <Download className="size-3" /> PNG
          </Button>
        )}
      </div>
    </div>
  );
}

/** Força Funcional — mantém o comportamento original. */
export function HexagonoFuncional(p: HexagonoProps) {
  return <Hexagono {...p} />;
}
