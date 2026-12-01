import { useMemo, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Calculator, Sparkles } from "lucide-react";
import { generateSalesAdvice } from "@/lib/sales-advisor.functions";
import { formatPrice, parsePrice } from "@/lib/packages";
import type { TreatmentPackage } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const OBJECTIONS = [
  "Está caro para mim agora",
  "Preciso conversar com a família",
  "Vou esperar melhorar sozinho",
  "Quero saber se o convênio cobre",
  "Já tentei outros tratamentos e não funcionou",
  "Não tenho tempo para tantas sessões",
];

/** Calculadora de condições de pagamento com sugestões de IA para o time comercial. */
export function SalesCalculator({ packages }: { packages: TreatmentPackage[] }) {
  const advise = useServerFn(generateSalesAdvice);
  const [packageId, setPackageId] = useState("");
  const [priceText, setPriceText] = useState("");
  const [discount, setDiscount] = useState("0");
  const [downText, setDownText] = useState("0");
  const [installments, setInstallments] = useState("6");
  const [objection, setObjection] = useState(OBJECTIONS[0]!);
  const [patientNote, setPatientNote] = useState("");
  const [advice, setAdvice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const calc = useMemo(() => {
    const base = parsePrice(priceText) ?? 0;
    const disc = Math.min(Math.max(Number(discount.replace(",", ".")) || 0, 0), 100);
    const total = Math.round(base * (1 - disc / 100));
    const down = Math.min(parsePrice(downText) ?? 0, total);
    const n = Math.max(Number(installments) || 1, 1);
    const financed = Math.max(total - down, 0);
    const perInstallment = Math.round(financed / n);
    return { base, disc, total, down, n, financed, perInstallment, saving: base - total };
  }, [priceText, discount, downText, installments]);

  const selectedName =
    packages.find((p) => p.id === packageId)?.name ?? "Pacote a definir";

  async function suggest() {
    if (calc.total <= 0) {
      toast.error("Informe o valor do pacote");
      return;
    }
    setLoading(true);
    try {
      const res = await advise({
        data: {
          packageName: selectedName,
          totalCents: calc.total,
          downPaymentCents: calc.down,
          installments: calc.n,
          installmentCents: calc.perInstallment,
          discountPercent: calc.disc,
          objection,
          patientNote,
        },
      });
      setAdvice(res.advice);
    } catch (e) {
      toast.error("Não foi possível gerar as sugestões", {
        description: (e as Error).message,
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
        <Calculator className="size-4" /> Calculadora de condições e apoio à venda
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Simule prazo, entrada e parcelas e peça sugestões de fala para quebrar objeções.
      </p>

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Pacote</Label>
            <Select
              value={packageId}
              onValueChange={(v) => {
                setPackageId(v);
                const pkg = packages.find((p) => p.id === v);
                if (pkg?.price_cents != null) setPriceText(String(pkg.price_cents / 100));
              }}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {packages.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="valor">Valor do pacote (R$)</Label>
              <Input
                id="valor"
                inputMode="decimal"
                placeholder="3.200,00"
                value={priceText}
                onChange={(e) => setPriceText(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="desc">Desconto (%)</Label>
              <Input
                id="desc"
                inputMode="decimal"
                value={discount}
                onChange={(e) => setDiscount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="entrada">Entrada (R$)</Label>
              <Input
                id="entrada"
                inputMode="decimal"
                value={downText}
                onChange={(e) => setDownText(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Parcelas</Label>
              <Select value={installments} onValueChange={setInstallments}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Array.from({ length: 12 }, (_, i) => String(i + 1)).map((n) => (
                    <SelectItem key={n} value={n}>
                      {n}x
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Objeção do paciente</Label>
            <Select value={objection} onValueChange={setObjection}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {OBJECTIONS.map((o) => (
                  <SelectItem key={o} value={o}>
                    {o}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="ctx">Contexto do paciente (opcional)</Label>
            <Textarea
              id="ctx"
              rows={2}
              placeholder="Ex.: aposentada, dor no joelho há 2 anos, mora com a filha"
              value={patientNote}
              onChange={(e) => setPatientNote(e.target.value)}
            />
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-lg bg-muted/50 p-4">
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Metric label="Valor com desconto" value={formatPrice(calc.total)} strong />
              <Metric label="Economia" value={formatPrice(calc.saving)} />
              <Metric label="Entrada" value={formatPrice(calc.down)} />
              <Metric label="Saldo a parcelar" value={formatPrice(calc.financed)} />
            </div>
            <p className="mt-4 font-display text-xl font-extrabold text-primary">
              {calc.n}x de {formatPrice(calc.perInstallment)}
            </p>
            <p className="text-xs text-muted-foreground">
              Cartão, Pix ou boleto — condição sugerida para apresentação ao paciente.
            </p>
          </div>

          <Button onClick={suggest} disabled={loading} className="w-full">
            <Sparkles className="size-4" />
            {loading ? "Gerando sugestões..." : "Sugestões da IA para a venda"}
          </Button>

          {advice ? (
            <div className="whitespace-pre-wrap rounded-lg border border-border bg-background p-4 text-sm text-foreground">
              {advice}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">
              As sugestões são apoio comercial: prazo, formas de pagamento e falas para a objeção
              escolhida. Nenhuma informação clínica é gerada.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

function Metric({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={strong ? "font-display font-bold text-primary" : "font-medium text-foreground"}>
        {value}
      </p>
    </div>
  );
}
