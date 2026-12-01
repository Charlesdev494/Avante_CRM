import { useState } from "react";
import type { BusinessUnit, FinancialSettings, TreatmentPackage } from "@/lib/data";
import { planEconomics } from "@/lib/plan-economics";
import { formatPrice, parsePrice } from "@/lib/packages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const MIN_MARGIN = 0.2;

function marginAt(pkg: TreatmentPackage, price: number, cardShare: number, s?: FinancialSettings | null, u?: BusinessUnit[]) {
  return planEconomics({ ...pkg, price_cents: price, card_share: cardShare }, s, u).margin;
}

/** Menor preço (em centavos) que ainda mantém margem de 20%. */
function floorPrice(pkg: TreatmentPackage, cardShare: number, s?: FinancialSettings | null, u?: BusinessUnit[]) {
  let lo = 0;
  let hi = Math.max(pkg.price_cents ?? 0, 100000) * 4;
  if (marginAt(pkg, hi, cardShare, s, u) < MIN_MARGIN) return null;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (marginAt(pkg, mid, cardShare, s, u) >= MIN_MARGIN) hi = mid;
    else lo = mid;
  }
  return Math.ceil(hi / 100) * 100;
}

function MarginBadge({ ok }: { ok: boolean }) {
  return (
    <span
      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        ok ? "bg-status-ok/15 text-status-ok" : "bg-status-late/15 text-status-late"
      }`}
    >
      {ok ? "Margem acima de 20%" : "Abaixo de 20% — fale com o médico"}
    </span>
  );
}

export function NursePlanCard({
  pkg,
  settings,
  units,
  onPropose,
}: {
  pkg: TreatmentPackage;
  settings?: FinancialSettings | null | undefined;
  units?: BusinessUnit[];
  onPropose?: ((priceCents: number, terms: string) => void) | undefined;
}) {
  const [priceText, setPriceText] = useState("");
  const [pixText, setPixText] = useState("");
  const [entryText, setEntryText] = useState("");

  const base = pkg.price_cents ?? 0;
  const price = priceText.trim() ? parsePrice(priceText) ?? base : base;
  const n = pkg.installments || 4;
  const pixPct = Math.min(Math.max(pixText.trim() ? Number(pixText.replace(",", ".")) || 0 : 2.5, 0), 6);
  const entryPct = Math.min(Math.max(entryText.trim() ? Number(entryText.replace(",", ".")) || 0 : 30, 0), 100);

  const pixPrice = Math.round(price * (1 - pixPct / 100));
  const entry = Math.round(price * (entryPct / 100));
  const rest = price - entry;

  const cardOk = marginAt(pkg, price, 1, settings, units) >= MIN_MARGIN;
  const pixOk = marginAt(pkg, pixPrice, 0, settings, units) >= MIN_MARGIN;
  const mixOk = marginAt(pkg, price, 1 - entryPct / 100, settings, units) >= MIN_MARGIN;
  const floorCard = floorPrice(pkg, 1, settings, units);

  const options = [
    { key: "cartao", label: `Cartão ${n}x sem juros`, value: `${n}x ${formatPrice(Math.round(price / n))}`, ok: cardOk, price, terms: `Cartão ${n}x sem juros` },
    { key: "pix", label: `Pix à vista (${pixPct}% off)`, value: formatPrice(pixPrice), ok: pixOk, price: pixPrice, terms: `Pix à vista com ${pixPct}% de desconto` },
    { key: "misto", label: `${entryPct}% no Pix + ${n}x cartão`, value: `${formatPrice(entry)} + ${n}x ${formatPrice(Math.round(rest / n))}`, ok: mixOk, price, terms: `${entryPct}% no Pix + ${n}x no cartão` },
  ];

  return (
    <div className="flex flex-col rounded-xl border border-border bg-card p-4">
      <h3 className="font-display font-bold text-primary">{pkg.name}</h3>
      {pkg.includes || pkg.summary ? (
        <p className="mt-1 whitespace-pre-line text-sm text-muted-foreground">{pkg.includes || pkg.summary}</p>
      ) : null}
      <div className="mt-3 flex items-baseline justify-between gap-2">
        <p className="font-display text-lg font-extrabold text-primary">{formatPrice(base)}</p>
        {pkg.duration_weeks ? <span className="text-xs text-muted-foreground">{pkg.duration_weeks} semanas</span> : null}
      </div>

      <div className="mt-3 space-y-1">
        <label className="text-xs font-semibold text-foreground">Preço negociado (R$)</label>
        <div className="flex gap-2">
          <Input inputMode="decimal" placeholder={String(base / 100)} value={priceText} onChange={(e) => setPriceText(e.target.value)} />
          {priceText ? (
            <Button variant="ghost" size="sm" onClick={() => setPriceText("")}>Limpar</Button>
          ) : null}
        </div>
        {floorCard ? (
          <p className="text-xs text-muted-foreground">Preço mínimo no cartão com margem de 20%: {formatPrice(floorCard)}</p>
        ) : null}
      </div>

      <div className="mt-3 space-y-2 rounded-lg border border-border bg-muted/40 p-3">
        <p className="text-xs font-semibold text-foreground">Formas de pagamento</p>
        <div className="grid grid-cols-2 gap-2">
          <label className="text-[11px] text-muted-foreground">
            Desconto Pix (0–6%)
            <Input className="mt-1 h-8" inputMode="decimal" placeholder="2,5" value={pixText} onChange={(e) => setPixText(e.target.value)} />
          </label>
          <label className="text-[11px] text-muted-foreground">
            Entrada no Pix (%)
            <Input className="mt-1 h-8" inputMode="decimal" placeholder="30" value={entryText} onChange={(e) => setEntryText(e.target.value)} />
          </label>
        </div>
        {options.map((o) => (
          <div key={o.key} className="rounded-md bg-card p-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-foreground">{o.label}</span>
              <span className="text-sm text-foreground">{o.value}</span>
            </div>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-2">
              <MarginBadge ok={o.ok} />
              {onPropose ? (
                <Button variant="outline" size="sm" onClick={() => onPropose(o.price, o.terms)}>
                  Registrar proposta
                </Button>
              ) : null}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
