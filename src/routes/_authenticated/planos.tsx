import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { Layers, Plus, Trash2, Copy, Pencil, Sparkles } from "lucide-react";
import { PLAN_TEMPLATES, money, type PlanTemplate } from "@/lib/plan-templates";
import { AppShell } from "@/components/AppShell";
import { StandardCostsCard } from "@/components/StandardCostsCard";
import {
  useDeleteTreatmentPackage,
  useFinancialSettings,
  useSaveFinancialSettings,
  useMyUnitScope,
  useBusinessUnits,
  useSaveUnitOpsCost,
  useSaveTreatmentPackage,
  useTreatmentPackages,
  type TreatmentPackage,
} from "@/lib/data";
import { useMyRoles } from "@/lib/auth";
import { formatPrice, parsePrice, PACKAGE_CATEGORIES, groupTone } from "@/lib/packages";
import {
  formatPercent,
  isProcedureItem,
  operationalHourlyRate,
  planComponents,
  planEconomics,
} from "@/lib/plan-economics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/planos")({
  head: () => ({
    meta: [
      { title: "Linhas e planos de tratamento | AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Catálogo de linhas terapêuticas com preço, custo direto, margem final e condição de parcelamento.",
      },
      { property: "og:title", content: "Linhas e planos de tratamento" },
      {
        property: "og:description",
        content: "Crie novas linhas e planos com custo e margem calculados automaticamente.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PlanosPage,
});

interface ComponentRow {
  label: string;
  qty: string;
  unit: string;
}

interface FormState {
  id?: string;
  family: string;
  category: string;
  name: string;
  summary: string;
  includes: string;
  sales_note: string;
  price: string;
  duration_weeks: string;
  credits: string;
  credit_cost: string;
  extra_cost: string;
  target_margin: string;
  commission_rate: string;
  card_share: string;
  doctor_commission: string;
  therapy_commission: string;
  unit_id: string;
  operational_hours: string;
  installments: string;
  revisions: string;
  sort_order: string;
  active: boolean;
  components: ComponentRow[];
}

function emptyForm(family = ""): FormState {
  return {
    family,
    category: PACKAGE_CATEGORIES[0]!.value,
    name: "",
    summary: "",
    includes: "",
    sales_note: "",
    price: "",
    duration_weeks: "8",
    credits: "0",
    credit_cost: "150,00",
    extra_cost: "0",
    target_margin: "65",
    commission_rate: "2",
    card_share: "70",
    doctor_commission: "0",
    therapy_commission: "0",
    unit_id: "",
    operational_hours: "0",
    installments: "4",
    revisions: "1",
    sort_order: "100",
    active: true,
    components: [],
  };
}

function fromTemplate(t: PlanTemplate): FormState {
  return {
    ...emptyForm(t.family),
    category: t.category,
    name: t.planName,
    summary: t.summary,
    includes: t.includes,
    sales_note: t.sales_note,
    price: t.price ? money(t.price) : "",
    duration_weeks: String(t.duration_weeks),
    credits: String(t.credits),
    credit_cost: money(t.credit_cost),
    extra_cost: money(t.extra_cost),
    revisions: String(t.revisions),
    installments: String(t.installments),
    components: t.components.map((c) => ({
      label: c.label,
      qty: String(c.qty),
      unit: money(c.unit),
    })),
  };
}

function toForm(p: TreatmentPackage): FormState {
  return {
    id: p.id,
    family: p.family,
    category: p.category,
    name: p.name,
    summary: p.summary ?? "",
    includes: p.includes ?? "",
    sales_note: p.sales_note ?? "",
    price: p.price_cents ? (p.price_cents / 100).toFixed(2).replace(".", ",") : "",
    duration_weeks: String(p.duration_weeks ?? ""),
    credits: String(p.credits ?? 0),
    credit_cost: ((p.credit_cost_cents ?? 0) / 100).toFixed(2).replace(".", ","),
    extra_cost: ((p.extra_cost_cents ?? 0) / 100).toFixed(2).replace(".", ","),
    target_margin: String(Math.round((p.target_margin ?? 0.65) * 100)),
    commission_rate: String((p.commission_rate ?? 0.02) * 100),
    card_share: String(Math.round((p.card_share ?? 0.7) * 100)),
    doctor_commission: String((p.doctor_commission_rate ?? 0) * 100),
    therapy_commission: String((p.therapy_commission_rate ?? 0) * 100),
    unit_id: p.unit_id ?? "",
    operational_hours: String(p.operational_hours ?? 0),
    installments: String(p.installments ?? 4),
    revisions: String(p.revisions ?? 0),
    sort_order: String(p.sort_order ?? 100),
    active: p.active,
    components: planComponents(p).map((c) => ({
      label: c.label,
      qty: String(c.qty),
      unit: (c.unit_cost_cents / 100).toFixed(2).replace(".", ","),
    })),
  };
}

function PlanosPage() {
  const { data: packages = [] } = useTreatmentPackages();
  const { data: settings } = useFinancialSettings();
  const save = useSaveTreatmentPackage();
  const removePlan = useDeleteTreatmentPackage();
  const { can } = useMyRoles();
  const { restricted, units } = useMyUnitScope();
  const { data: allUnits = [] } = useBusinessUnits();
  const canEdit = can("finance.manage") || can("admin.config");
  const canView = canEdit;

  const [form, setForm] = useState<FormState | null>(null);
  const [showInactive, setShowInactive] = useState(false);
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [priceSim, setPriceSim] = useState<Record<string, string>>({});
  const [pixDiscount, setPixDiscount] = useState<Record<string, string>>({});
  const [entryPct, setEntryPct] = useState<Record<string, string>>({});
  const [toDelete, setToDelete] = useState<TreatmentPackage | null>(null);
  const [showTemplates, setShowTemplates] = useState(false);

  const families = useMemo(() => {
    const map = new Map<string, TreatmentPackage[]>();
    for (const p of packages) {
      if (!p.active && !showInactive) continue;
      const list = map.get(p.family) ?? [];
      list.push(p);
      map.set(p.family, list);
    }
    return [...map.entries()].map(([family, items]) => ({
      family,
      items: items.sort((a, b) => a.sort_order - b.sort_order),
    }));
  }, [packages, showInactive]);

  const withSimPrice = (p: TreatmentPackage): TreatmentPackage => {
    const override = priceSim[p.id];
    if (override === undefined || override === "") return p;
    const cents = parsePrice(override);
    return cents === null ? p : ({ ...p, price_cents: cents } as TreatmentPackage);
  };

  const simulation = useMemo(() => {
    let revenue = 0;
    let contribution = 0;
    for (const p of packages) {
      const qty = quantities[p.id] ?? 0;
      if (!qty) continue;
      const override = priceSim[p.id];
      const cents = override ? parsePrice(override) : null;
      const eco = planEconomics(
        cents === null ? p : ({ ...p, price_cents: cents } as TreatmentPackage),
        settings,
        allUnits,
      );
      revenue += qty * eco.price;
      contribution += qty * eco.contribution;
    }
    return { revenue, contribution, margin: revenue > 0 ? contribution / revenue : 0 };
  }, [packages, quantities, settings, priceSim]);

  function updateForm(patch: Partial<FormState>) {
    setForm((f) => (f ? { ...f, ...patch } : f));
  }

  async function submit() {
    if (!form) return;
    if (!form.family.trim() || !form.name.trim()) {
      toast.error("Informe a linha e o nome do plano.");
      return;
    }
    await save.mutateAsync({
      ...(form.id ? { id: form.id } : {}),
      unit_id: form.unit_id || (!form.id && restricted && units[0] ? units[0].id : null),
      family: form.family.trim(),
      category: form.category,
      name: form.name.trim(),
      summary: form.summary.trim() || null,
      includes: form.includes.trim() || null,
      sales_note: form.sales_note.trim() || null,
      price_cents: parsePrice(form.price),
      duration_weeks: Number(form.duration_weeks) || null,
      credits: Number(form.credits) || 0,
      credit_cost_cents: parsePrice(form.credit_cost) ?? 0,
      extra_cost_cents: parsePrice(form.extra_cost) ?? 0,
      target_margin: (Number(form.target_margin) || 0) / 100,
      commission_rate: (Number(form.commission_rate) || 0) / 100,
      card_share: (Number(form.card_share) || 0) / 100,
      doctor_commission_rate: (Number(form.doctor_commission.replace(",", ".")) || 0) / 100,
      therapy_commission_rate: Math.min(Math.max((Number(form.therapy_commission.replace(",", ".")) || 0) / 100, 0), 0.1),
      operational_hours: (Number(form.credits) || 0) + form.components.filter((c) => isProcedureItem(c.label)).reduce((s, c) => s + (Number(String(c.qty).replace(",", ".")) || 0), 0),
      installments: Number(form.installments) || 4,
      revisions: Number(form.revisions) || 0,
      sort_order: Number(form.sort_order) || 100,
      active: form.active,
      blocks_count: 1,
      therapy_sessions: Number(form.credits) || 0,
      components: form.components
        .filter((c) => c.label.trim())
        .map((c) => ({
          label: c.label.trim(),
          qty: Number(c.qty) || 0,
          unit_cost_cents: parsePrice(c.unit) ?? 0,
        })),
    });
    toast.success(form.id ? "Plano atualizado." : "Plano criado.");
    setForm(null);
  }

  const preview = form
    ? planEconomics(
        {
          price_cents: parsePrice(form.price),
          credits: Number(form.credits) || 0,
          credit_cost_cents: parsePrice(form.credit_cost) ?? 0,
          extra_cost_cents: parsePrice(form.extra_cost) ?? 0,
          target_margin: (Number(form.target_margin) || 0) / 100,
          commission_rate: (Number(form.commission_rate) || 0) / 100,
          card_share: (Number(form.card_share) || 0) / 100,
          doctor_commission_rate: (Number(form.doctor_commission.replace(",", ".")) || 0) / 100,
          therapy_commission_rate: Math.min(Math.max((Number(form.therapy_commission.replace(",", ".")) || 0) / 100, 0), 0.1),
          operational_hours: (Number(form.credits) || 0) + form.components.filter((c) => isProcedureItem(c.label)).reduce((s, c) => s + (Number(String(c.qty).replace(",", ".")) || 0), 0),
          revisions: Number(form.revisions) || 0,
          installments: Number(form.installments) || 4,
          components: form.components.map((c) => ({
            label: c.label,
            qty: Number(c.qty) || 0,
            unit_cost_cents: parsePrice(c.unit) ?? 0,
          })),
        } as TreatmentPackage,
        settings,
      )
    : null;

  if (!canView) {
    return (
      <AppShell>
        <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
          Acesso restrito à administração. Use a tela Comercial para montar propostas.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="flex items-center gap-2 text-2xl font-bold text-primary">
              <Layers className="size-6" /> Linhas e planos de tratamento
            </h1>
            <p className="text-sm text-muted-foreground">
              Preço, custo direto, encargos e margem final calculados com os impostos e a taxa de
              cartão da clínica. Crie novas linhas apenas digitando um novo nome de linha.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <label className="flex items-center gap-2 text-sm text-muted-foreground">
              <Switch checked={showInactive} onCheckedChange={setShowInactive} />
              Mostrar inativos
            </label>
            {canEdit && (
              <>
                <Button variant="outline" onClick={() => setShowTemplates(true)}>
                  <Sparkles className="size-4" /> Criar a partir de modelo
                </Button>
                <Button onClick={() => setForm(emptyForm())}>
                  <Plus className="size-4" /> Novo plano
                </Button>
              </>
            )}
          </div>
        </header>

        <StandardCostsCard canEdit={canEdit} />
        <OperationalCostCard canEdit={canEdit} />

        {families.length === 0 && (
          <p className="rounded-lg border border-dashed border-border p-6 text-sm text-muted-foreground">
            Nenhum plano cadastrado ainda.
          </p>
        )}

        {families.map(({ family, items }) => (
          <section
            key={family}
            className={`space-y-3 rounded-xl border-l-4 p-4 ${groupTone(items[0]?.category ?? "").box}`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className={`text-lg font-bold ${groupTone(items[0]?.category ?? "").text}`}>{family}</h2>
              {canEdit && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setForm(emptyForm(family))}
                >
                  <Plus className="size-4" /> Adicionar plano nesta linha
                </Button>
              )}
            </div>
            <div className="grid gap-3 lg:grid-cols-2 xl:grid-cols-3">
              {items.map((p) => {
                const eco = planEconomics(withSimPrice(p), settings, allUnits);
                const simulated = !!priceSim[p.id] && parsePrice(priceSim[p.id]!) !== null;
                return (
                  <article
                    key={p.id}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-card p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="font-semibold text-foreground">{p.name}</h3>
                        <p className="text-xs text-muted-foreground">
                          {p.summary ?? p.includes ?? "—"}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-medium ${
                          eco.meetsTarget
                            ? "bg-status-ok-soft text-status-ok"
                            : "bg-status-soon-soft text-status-soon"
                        }`}
                      >
                        {eco.meetsTarget ? "Atinge meta" : "Rever"}
                      </span>
                    </div>

                    <p className="whitespace-pre-line text-sm text-muted-foreground">{p.includes}</p>

                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <Metric label="Investimento" value={formatPrice(eco.price)} strong />
                      <Metric
                        label={`${eco.installments}x sem juros`}
                        value={formatPrice(eco.installment)}
                      />
                      <Metric label="Custo direto" value={formatPrice(eco.directCost)} />
                      <Metric label="Comissão médica" value={formatPrice(eco.doctorCommission)} />
                      <Metric label={`Reavaliações (${p.revisions ?? 0})`} value={formatPrice(eco.revisionCost)} />
                      <Metric label="Custo operacional" value={formatPrice(eco.operationalCost)} />
                      <Metric label="Contribuição" value={formatPrice(eco.contribution)} />
                      <Metric label="Margem final" value={formatPercent(eco.margin)} strong />
                      <Metric label="Meta" value={formatPercent(eco.targetMargin)} />
                    </div>

                    {(() => {
                      const cardRate = Number(settings?.card_fee_rate ?? 0.025);
                      const n = eco.installments;
                      const rawPct = pixDiscount[p.id];
                      const pct = Math.min(
                        Math.max(
                          rawPct === undefined || rawPct === ""
                            ? cardRate * 100
                            : Number(rawPct.replace(",", ".")) || 0,
                          0,
                        ),
                        6,
                      );
                      const pix = Math.round(eco.price * (1 - pct / 100));
                      const pixEco = planEconomics(
                        { ...withSimPrice(p), price_cents: pix, card_share: 0 },
                        settings,
                        allUnits,
                      );
                      const rawEntry = entryPct[p.id];
                      const ePct = Math.min(Math.max(rawEntry === undefined || rawEntry === "" ? 30 : Number(rawEntry.replace(",", ".")) || 0, 0), 100);
                      const entry = Math.round(eco.price * ePct / 100);
                      const rest = eco.price - entry;
                      return (
                        <div className="rounded-lg bg-muted/50 p-3 text-sm">
                          <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-primary">
                            Formas de pagamento
                          </p>
                          <ul className="space-y-1.5">
                            <li className="flex justify-between gap-2">
                              <span className="text-muted-foreground">Cartão {n}x sem juros</span>
                              <span className="font-medium">{n}x {formatPrice(eco.installment)}</span>
                            </li>
                            <li className="space-y-1">
                              <div className="flex items-center justify-between gap-2">
                                <span className="flex items-center gap-1 text-muted-foreground">
                                  Pix à vista
                                  <Input
                                    className="h-7 w-14 px-1 text-center"
                                    inputMode="decimal"
                                    placeholder={(cardRate * 100).toLocaleString("pt-BR")}
                                    value={rawPct ?? ""}
                                    onChange={(e) => {
                                      const v = e.target.value;
                                      const num = Number(v.replace(",", "."));
                                      setPixDiscount((s) => ({
                                        ...s,
                                        [p.id]: !Number.isNaN(num) && num > 6 ? "6" : v,
                                      }));
                                    }}
                                  />
                                  % off (máx. 6)
                                </span>
                                <span className="font-medium">{formatPrice(pix)}</span>
                              </div>
                              <p className="text-right text-xs text-muted-foreground">
                                Margem no Pix: {formatPercent(pixEco.margin)} · contribuição{" "}
                                {formatPrice(pixEco.contribution)}
                              </p>
                            </li>
                            <li className="flex justify-between gap-2">
                              <span className="flex items-center gap-1 text-muted-foreground">
                                <Input
                                  className="h-7 w-14 px-1 text-center"
                                  inputMode="decimal"
                                  placeholder="30"
                                  value={rawEntry ?? ""}
                                  onChange={(e) => {
                                    const v = e.target.value;
                                    const num = Number(v.replace(",", "."));
                                    setEntryPct((s) => ({ ...s, [p.id]: !Number.isNaN(num) && num > 100 ? "100" : v }));
                                  }}
                                />
                                % Pix + {n}x cartão
                              </span>
                              <span className="text-right font-medium">
                                {formatPrice(entry)} + {n}x {formatPrice(Math.round(rest / n))}
                              </span>
                            </li>
                          </ul>
                        </div>
                      );
                    })()}

                    <p className="text-xs text-muted-foreground">
                      {p.duration_weeks ? `${p.duration_weeks} semanas · ` : ""}
                      {p.credits} terapia(s) física(s) · {p.revisions} reavaliação(ões) no consultório
                      {p.sales_note ? ` · ${p.sales_note}` : ""}
                    </p>

                    <div className="rounded-lg border border-dashed border-border p-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        Simular investimento (R$)
                        <Input
                          className="h-8 w-28"
                          placeholder={formatPrice(p.price_cents ?? 0)}
                          value={priceSim[p.id] ?? ""}
                          onChange={(e) =>
                            setPriceSim((s) => ({ ...s, [p.id]: e.target.value }))
                          }
                        />
                        {simulated && (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8"
                            onClick={() =>
                              setPriceSim((s) => {
                                const next = { ...s };
                                delete next[p.id];
                                return next;
                              })
                            }
                          >
                            Limpar
                          </Button>
                        )}
                      </div>
                      {simulated && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Simulação: margem {formatPercent(eco.margin)} · contribuição{" "}
                          {formatPrice(eco.contribution)} (preço salvo:{" "}
                          {formatPrice(p.price_cents ?? 0)})
                        </p>
                      )}
                    </div>

                    <div className="mt-auto flex items-center gap-2">
                      <div className="flex items-center gap-2 text-xs text-muted-foreground">
                        Simular qtd.
                        <Input
                          type="number"
                          min={0}
                          className="h-8 w-16"
                          value={quantities[p.id] ?? 0}
                          onChange={(e) =>
                            setQuantities((q) => ({ ...q, [p.id]: Number(e.target.value) || 0 }))
                          }
                        />
                      </div>
                      {canEdit && (
                        <div className="ml-auto flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setForm(toForm(p))}
                            aria-label="Editar plano"
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Duplicar plano"
                            onClick={() => {
                              const copy = toForm(p);
                              delete copy.id;
                              copy.name = `${p.name} (cópia)`;
                              copy.sort_order = String(p.sort_order + 1);
                              setForm(copy);
                            }}
                          >
                            <Copy className="size-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label="Excluir plano"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setToDelete(p)}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        ))}

        <section className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-lg font-bold text-primary">Simulador do mês</h2>
          <p className="text-sm text-muted-foreground">
            Informe as quantidades nos cartões acima para ver receita e contribuição do mix.
          </p>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <Metric label="Receita simulada" value={formatPrice(simulation.revenue)} strong />
            <Metric
              label="Contribuição após custos e encargos"
              value={formatPrice(simulation.contribution)}
              strong
            />
            <Metric label="Margem do mix" value={formatPercent(simulation.margin)} strong />
          </div>
        </section>
      </div>

      <Dialog open={!!toDelete} onOpenChange={(open) => !open && setToDelete(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>Excluir plano</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Deseja excluir <strong>{toDelete?.name}</strong> da linha {toDelete?.family}? Essa ação
            não pode ser desfeita. Se o plano já foi usado em propostas, prefira desativá-lo na
            edição.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setToDelete(null)}>
              Cancelar
            </Button>
            <Button
              variant="destructive"
              disabled={removePlan.isPending}
              onClick={async () => {
                if (!toDelete) return;
                try {
                  await removePlan.mutateAsync(toDelete.id);
                  toast.success("Plano excluído.");
                  setToDelete(null);
                } catch {
                  toast.error(
                    "Não foi possível excluir. O plano pode estar vinculado a propostas — desative-o na edição.",
                  );
                }
              }}
            >
              Excluir
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>



      <Dialog open={showTemplates} onOpenChange={setShowTemplates}>
        <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Criar plano a partir de um modelo</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-muted-foreground">
            Escolha um protocolo pronto ou copie um plano já existente. Tudo fica editável antes de
            salvar.
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            {PLAN_TEMPLATES.map((t) => (
              <button
                key={t.id}
                type="button"
                className="rounded-lg border border-border bg-card p-3 text-left transition hover:border-primary"
                onClick={() => {
                  setShowTemplates(false);
                  setForm(fromTemplate(t));
                }}
              >
                <span className="block font-semibold text-foreground">{t.name}</span>
                <span className="block text-xs text-muted-foreground">{t.description}</span>
                {t.price > 0 && (
                  <span className="mt-1 block text-xs text-muted-foreground">
                    Sugestão inicial: {formatPrice(t.price * 100)}
                  </span>
                )}
              </button>
            ))}
          </div>
          {packages.length > 0 && (
            <div className="space-y-2">
              <Label>Copiar de um plano existente</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {packages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    className="rounded-lg border border-border p-2 text-left text-sm transition hover:border-primary"
                    onClick={() => {
                      const copy = toForm(p);
                      delete copy.id;
                      copy.name = `${p.name} (cópia)`;
                      copy.sort_order = String(p.sort_order + 1);
                      setShowTemplates(false);
                      setForm(copy);
                    }}
                  >
                    <span className="block font-medium text-foreground">{p.name}</span>
                    <span className="block text-xs text-muted-foreground">{p.family}</span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>

      <Dialog open={!!form} onOpenChange={(open) => !open && setForm(null)}>
        <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{form?.id ? "Editar plano" : "Novo plano"}</DialogTitle>
          </DialogHeader>
          {form && (
            <div className="grid gap-4">
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Linha (ex.: Articulações Grandes, Cefaleias)">
                  <Input
                    list="linhas"
                    value={form.family}
                    onChange={(e) => updateForm({ family: e.target.value })}
                  />
                  <datalist id="linhas">
                    {[...new Set(packages.map((p) => p.family))].map((f) => (
                      <option key={f} value={f} />
                    ))}
                  </datalist>
                </Field>
                <Field label="Nome do plano">
                  <Input
                    value={form.name}
                    onChange={(e) => updateForm({ name: e.target.value })}
                  />
                </Field>
                <Field label="Perfil / indicação">
                  <Input
                    value={form.summary}
                    onChange={(e) => updateForm({ summary: e.target.value })}
                  />
                </Field>
              </div>

              <Field label="O que o plano contempla (use uma linha por item)">
                <Textarea
                  rows={4}
                  placeholder={"Ex.:\n1 corticoide guiado\n1 ácido hialurônico\n6 terapias físicas\n2 revisões"}
                  value={form.includes}
                  onChange={(e) => updateForm({ includes: e.target.value })}
                />
              </Field>

              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Investimento (R$)">
                  <Input
                    value={form.price}
                    onChange={(e) => updateForm({ price: e.target.value })}
                  />
                </Field>
                <Field label="Duração (semanas)">
                  <Input
                    value={form.duration_weeks}
                    onChange={(e) => updateForm({ duration_weeks: e.target.value })}
                  />
                </Field>
                <Field label="Créditos físicos">
                  <Input
                    value={form.credits}
                    onChange={(e) => updateForm({ credits: e.target.value })}
                  />
                </Field>
                <Field label="Custo por crédito (R$)">
                  <Input
                    value={form.credit_cost}
                    onChange={(e) => updateForm({ credit_cost: e.target.value })}
                  />
                </Field>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <Label>Itens de custo do plano</Label>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      updateForm({
                        components: [...form.components, { label: "", qty: "1", unit: "0,00" }],
                      })
                    }
                  >
                    <Plus className="size-4" /> Item
                  </Button>
                </div>
                {form.components.length === 0 && (
                  <p className="text-xs text-muted-foreground">
                    Ex.: sala de procedimento, material de PRP, toxina botulínica, hospital.
                  </p>
                )}
                {form.components.map((c, i) => (
                  <div key={i} className="flex gap-2">
                    <Input
                      className="flex-1"
                      placeholder="Item"
                      value={c.label}
                      onChange={(e) => {
                        const next = [...form.components];
                        next[i] = { ...c, label: e.target.value };
                        updateForm({ components: next });
                      }}
                    />
                    <Input
                      className="w-20"
                      placeholder="Qtd"
                      value={c.qty}
                      onChange={(e) => {
                        const next = [...form.components];
                        next[i] = { ...c, qty: e.target.value };
                        updateForm({ components: next });
                      }}
                    />
                    <Input
                      className="w-32"
                      placeholder="Valor unit."
                      value={c.unit}
                      onChange={(e) => {
                        const next = [...form.components];
                        next[i] = { ...c, unit: e.target.value };
                        updateForm({ components: next });
                      }}
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      aria-label="Remover item"
                      onClick={() =>
                        updateForm({ components: form.components.filter((_, j) => j !== i) })
                      }
                    >
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="grid gap-3 sm:grid-cols-4">
                <Field label="Outros custos (R$)">
                  <Input
                    value={form.extra_cost}
                    onChange={(e) => updateForm({ extra_cost: e.target.value })}
                  />
                </Field>
                <Field label="Margem-alvo (%)">
                  <Input
                    value={form.target_margin}
                    onChange={(e) => updateForm({ target_margin: e.target.value })}
                  />
                </Field>
                <Field label="Comissão (%)">
                  <Input
                    value={form.commission_rate}
                    onChange={(e) => updateForm({ commission_rate: e.target.value })}
                  />
                </Field>
                <Field label="Unidade (custo/hora)">
                  <select
                    className="h-10 w-full rounded-md border border-border bg-background px-3 text-sm"
                    value={form.unit_id}
                    onChange={(e) => updateForm({ unit_id: e.target.value })}
                  >
                    <option value="">Geral (padrão)</option>
                    {allUnits.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Comissão serviço médico (%)">
                  <Input
                    value={form.doctor_commission}
                    onChange={(e) => updateForm({ doctor_commission: e.target.value })}
                  />
                </Field>
                <Field label="Comissão médica nas terapias físicas (%, máx. 10)">
                  <Input
                    type="number"
                    min={0}
                    max={10}
                    step="0.5"
                    value={form.therapy_commission}
                    onChange={(e) => {
                      const n = Number(e.target.value.replace(",", "."));
                      updateForm({ therapy_commission: n > 10 ? "10" : e.target.value });
                    }}
                  />
                </Field>
                <Field label={`Horas de operação — automático (${formatPrice(Math.round(operationalHourlyRate(settings, allUnits.find((u) => u.id === form.unit_id))))}/h)`}>
                  <Input
                    readOnly
                    disabled
                    value={`${(Number(form.credits) || 0) + form.components.filter((c) => isProcedureItem(c.label)).reduce((s, c) => s + (Number(String(c.qty).replace(",", ".")) || 0), 0)} h (1 por crédito + 1 por procedimento)`}
                  />
                </Field>
                <Field label="Vendas no cartão (%)">
                  <Input
                    value={form.card_share}
                    onChange={(e) => updateForm({ card_share: e.target.value })}
                  />
                </Field>
                <Field label="Regime tributário — Geral (padrão)">
                  <Input
                    readOnly
                    disabled
                    value={`Impostos ${((Number(settings?.tax_rate ?? 0.16)) * 100).toLocaleString("pt-BR", { maximumFractionDigits: 2 })}% sobre o valor`}
                  />
                </Field>
                <Field label="Parcelas">
                  <Input
                    value={form.installments}
                    onChange={(e) => updateForm({ installments: e.target.value })}
                  />
                </Field>
                <Field label="Reavaliações no consultório (R$ 150/h cada)">
                  <Input
                    value={form.revisions}
                    onChange={(e) => updateForm({ revisions: e.target.value })}
                  />
                </Field>
                <Field label="Ordem de exibição">
                  <Input
                    value={form.sort_order}
                    onChange={(e) => updateForm({ sort_order: e.target.value })}
                  />
                </Field>
                <Field label="Ativo">
                  <div className="pt-2">
                    <Switch
                      checked={form.active}
                      onCheckedChange={(v) => updateForm({ active: v })}
                    />
                  </div>
                </Field>
              </div>

              <Field label="Orientação comercial">
                <Textarea
                  rows={2}
                  value={form.sales_note}
                  onChange={(e) => updateForm({ sales_note: e.target.value })}
                />
              </Field>

              {preview && (
                <div className="grid gap-2 rounded-lg border border-border bg-muted/40 p-3 sm:grid-cols-3">
                  <Metric label="Custo direto" value={formatPrice(preview.directCost)} />
                  <Metric label="Comissão serviço médico" value={formatPrice(preview.doctorCommission)} />
                  <Metric label="Comissão médica terapias" value={formatPrice(preview.therapyCommission)} />
                  <Metric label={`Reavaliações (${Number(form?.revisions) || 0})`} value={formatPrice(preview.revisionCost)} />
                  <Metric
                    label={`Custo operacional (${preview.operationalHours}h)`}
                    value={formatPrice(preview.operationalCost)}
                  />
                  <Metric
                    label="Impostos + comissão + cartão"
                    value={formatPrice(preview.taxes + preview.commission + preview.cardFee)}
                  />
                  <Metric label="Contribuição" value={formatPrice(preview.contribution)} strong />
                  <Metric
                    label="Margem final"
                    value={`${formatPercent(preview.margin)} ${
                      preview.meetsTarget ? "· atinge" : "· rever"
                    }`}
                    strong
                  />
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setForm(null)}>
              Cancelar
            </Button>
            <Button onClick={submit} disabled={save.isPending}>
              Salvar plano
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-1.5">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function Metric({
  label,
  value,
  strong,
}: {
  label: string;
  value: string;
  strong?: boolean;
}) {
  return (
    <div>
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className={strong ? "font-semibold text-primary" : "text-foreground"}>{value}</p>
    </div>
  );
}

function OperationalCostCard({ canEdit }: { canEdit: boolean }) {
  const { data: settings } = useFinancialSettings();
  const { data: units = [] } = useBusinessUnits();
  const active = units.filter((u) => u.active);
  const divinopolis = active.find((u) => u.name.toLowerCase().startsWith("divin"));
  const itabuna = active.find((u) => u.name.toLowerCase().startsWith("itabuna"));
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="text-lg font-bold text-primary">Custo operacional por hora</h2>
      <div className="mt-3 space-y-3">
        {divinopolis && (
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Custo fixo do mês ÷ horas produzidas (enfermeira + médico).
            </p>
            <OpsRow
              label={divinopolis.name}
              canEdit={canEdit}
              fixed={divinopolis.ops_fixed_cost_cents ?? settings?.ops_fixed_cost_cents ?? 3000000}
              nurse={Number(divinopolis.nurse_hours ?? settings?.nurse_hours ?? 160)}
              doctor={Number(divinopolis.doctor_hours ?? settings?.doctor_hours ?? 80)}
              kind="unit"
              id={divinopolis.id}
            />
          </div>
        )}
        {itabuna && (
          <div className="space-y-1">
            <p className="text-sm text-muted-foreground">
              Custo fixo do mês ÷ (número de salas × horas de uso de cada sala no mês).
            </p>
            <RoomRow
              label={itabuna.name}
              canEdit={canEdit}
              id={itabuna.id}
              fixed={itabuna.ops_fixed_cost_cents ?? settings?.ops_fixed_cost_cents ?? 3000000}
              rooms={Number(itabuna.rooms_count ?? 1)}
              hours={Number(itabuna.room_hours ?? 160)}
            />
          </div>
        )}
      </div>
    </section>
  );
}

function RoomRow(props: {
  label: string;
  canEdit: boolean;
  id: string;
  fixed: number;
  rooms: number;
  hours: number;
}) {
  const saveUnit = useSaveUnitOpsCost();
  const [fixed, setFixed] = useState<string | null>(null);
  const [rooms, setRooms] = useState<string | null>(null);
  const [hours, setHours] = useState<string | null>(null);
  const f = fixed ?? (props.fixed / 100).toFixed(2).replace(".", ",");
  const r = rooms ?? String(props.rooms);
  const h = hours ?? String(props.hours);
  const fixedCents = parsePrice(f) ?? 0;
  const total = (Number(r) || 0) * (Number(h) || 0);
  const rate = total > 0 ? Math.round(fixedCents / total) : 0;
  return (
    <div className="grid items-end gap-3 rounded-lg border border-border p-3 sm:grid-cols-6">
      <p className="font-semibold text-foreground sm:pb-2">{props.label}</p>
      <Field label="Custo fixo mensal (R$)">
        <Input disabled={!props.canEdit} value={f} onChange={(e) => setFixed(e.target.value)} />
      </Field>
      <Field label="Número de salas">
        <Input disabled={!props.canEdit} value={r} onChange={(e) => setRooms(e.target.value)} />
      </Field>
      <Field label="Horas por sala/mês">
        <Input disabled={!props.canEdit} value={h} onChange={(e) => setHours(e.target.value)} />
      </Field>
      <Metric label="Custo por hora/sala" value={formatPrice(rate)} strong />
      {props.canEdit && (
        <Button
          disabled={saveUnit.isPending}
          onClick={async () => {
            await saveUnit.mutateAsync({
              id: props.id,
              ops_fixed_cost_cents: fixedCents,
              rooms_count: Math.max(Number(r) || 0, 0),
              room_hours: Number(h) || 0,
            });
            toast.success(`Custo por hora/sala de ${props.label} atualizado.`);
          }}
        >
          Salvar
        </Button>
      )}
    </div>
  );
}

function OpsRow(props: {
  label: string;
  canEdit: boolean;
  fixed: number;
  nurse: number;
  doctor: number;
  kind: "settings" | "unit";
  id?: string | undefined;
}) {
  const saveSettings = useSaveFinancialSettings();
  const saveUnit = useSaveUnitOpsCost();
  const [fixed, setFixed] = useState<string | null>(null);
  const [nurse, setNurse] = useState<string | null>(null);
  const [doctor, setDoctor] = useState<string | null>(null);
  const f = fixed ?? (props.fixed / 100).toFixed(2).replace(".", ",");
  const n = nurse ?? String(props.nurse);
  const d = doctor ?? String(props.doctor);
  const fixedCents = parsePrice(f) ?? 0;
  const hours = (Number(n) || 0) + (Number(d) || 0);
  const rate = hours > 0 ? Math.round(fixedCents / hours) : 0;
  const pending = saveSettings.isPending || saveUnit.isPending;
  return (
    <div className="grid items-end gap-3 rounded-lg border border-border p-3 sm:grid-cols-6">
      <p className="font-semibold text-foreground sm:pb-2">{props.label}</p>
      <Field label="Custo fixo mensal (R$)">
        <Input disabled={!props.canEdit} value={f} onChange={(e) => setFixed(e.target.value)} />
      </Field>
      <Field label="Horas enfermeira/mês">
        <Input disabled={!props.canEdit} value={n} onChange={(e) => setNurse(e.target.value)} />
      </Field>
      <Field label="Horas médico/mês">
        <Input disabled={!props.canEdit} value={d} onChange={(e) => setDoctor(e.target.value)} />
      </Field>
      <Metric label="Custo por hora" value={formatPrice(rate)} strong />
      {props.canEdit && props.id && (
        <Button
          disabled={pending}
          onClick={async () => {
            const payload = {
              ops_fixed_cost_cents: fixedCents,
              nurse_hours: Number(n) || 0,
              doctor_hours: Number(d) || 0,
            };
            if (props.kind === "settings") {
              await saveSettings.mutateAsync({ id: props.id!, ...payload });
            } else {
              await saveUnit.mutateAsync({ id: props.id!, ...payload });
            }
            toast.success(`Custo por hora de ${props.label} atualizado.`);
          }}
        >
          Salvar
        </Button>
      )}
    </div>
  );
}
