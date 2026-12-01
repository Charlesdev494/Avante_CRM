import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMemo, useState } from "react";
import { Handshake, Package, Plus } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { PatientDecisions } from "@/components/PatientDecisions";
import { NursePlanCard } from "@/components/NursePlanCard";
import { PlanGuideButton, PlanGuideDialog } from "@/components/PlanGuideDialog";
import { reviewProposal } from "@/lib/proposal-review.functions";
import {
  useBusinessUnits,
  useFinancialSettings,
  usePackageSales,
  usePatients,
  useSavePackageSale,
  useSaveTreatmentPackage,
  useTreatmentPackages,
  type PackageSale,
  type Patient,
  type TreatmentPackage,
} from "@/lib/data";
import { useMyRoles } from "@/lib/auth";
import {
  PACKAGE_CATEGORIES,
  aiReviewMeta,
  SALE_STATUSES,
  formatPrice,
  parsePrice,
  saleStatusMeta,
  type PackageSaleStatus,
  groupTone,
} from "@/lib/packages";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/comercial")({
  head: () => ({
    meta: [
      { title: "Comercial — Planos de acompanhamento da clínica" },
      {
        name: "description",
        content:
          "Planos de acompanhamento da clínica de dor: articulações, cefaleia, fibromialgia, coluna e procedimentos hospitalares guiados por raio-x, com propostas e fechamentos.",
      },
      { property: "og:title", content: "Comercial — Planos de acompanhamento da clínica" },
      {
        property: "og:description",
        content: "Catálogo de planos por condição e acompanhamento das propostas da equipe.",
      },
    ],
  }),
  component: Comercial,
});

const SALES_LINES = [
  { value: "articulacoes", label: "Grandes articulações" },
  { value: "cefaleia", label: "Cefaleia" },
  { value: "fibromialgia", label: "Fibromialgia" },
  { value: "coluna", label: "Dor lombar" },
  { value: "cervical", label: "Dor cervical" },
];

function Comercial() {
  const { data: packages = [] } = useTreatmentPackages();
  const { data: sales = [] } = usePackageSales();
  const { data: patients = [] } = usePatients();
  const { data: settings } = useFinancialSettings();
  const { data: units = [] } = useBusinessUnits();
  const { can } = useMyRoles();
  const [editing, setEditing] = useState<Partial<PackageSale> | null>(null);
  const [guideSale, setGuideSale] = useState<PackageSale | null>(null);
  const [editingPackage, setEditingPackage] = useState<Partial<TreatmentPackage> | null>(null);

  const patientName = useMemo(
    () => new Map(patients.map((p) => [p.id, p.full_name])),
    [patients],
  );
  const patientById = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);

  const closed = sales.filter((s) => s.status === "aceito");
  const open = sales.filter((s) => s.status === "proposta" || s.status === "negociacao");

  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 sm:flex sm:justify-between">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold text-primary">Comercial</h1>
          <p className="text-sm text-muted-foreground">
            {open.length} propostas em aberto · {closed.length} fechadas
          </p>
        </div>
        {can("proposals.manage") ? (
          <Button className="shrink-0" onClick={() => setEditing({ status: "proposta" })}>
            <Plus className="size-4" /> Nova proposta
          </Button>
        ) : null}
      </div>

      <section className="mt-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
          <Package className="size-4" /> Planos e preços
        </h2>
        <p className="text-xs text-muted-foreground">
          Ajuste o preço e o desconto: o selo mostra se a margem continua acima de 20%.
        </p>
        <div className="mt-4 space-y-6">
          {SALES_LINES.map((line) => {
            const items = packages
              .filter((p) => p.active && p.category === line.value)
              .sort((a, b) => a.sort_order - b.sort_order);
            if (items.length === 0) return null;
            return (
              <div
                key={line.value}
                className={`rounded-xl border-l-4 p-4 ${groupTone(line.value).box}`}
              >
                <h3 className={`font-display text-base font-bold ${groupTone(line.value).text}`}>
                  {line.label}
                </h3>
                <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {items.map((p) => (
                    <NursePlanCard
                      key={p.id}
                      pkg={p}
                      settings={settings}
                      units={units}
                      onPropose={
                        can("proposals.manage")
                          ? (price, terms) =>
                              setEditing({
                                status: "proposta",
                                package_id: p.id,
                                package_name: p.name,
                                price_cents: price,
                                payment_terms: terms,
                                notes: `Forma de pagamento: ${terms}`,
                              })
                          : undefined
                      }
                    />
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <section className="mt-8">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
          <Handshake className="size-4" /> Propostas e fechamentos
        </h2>
        <div className="mt-3 grid gap-3">
          {sales.map((s) => {
            const meta = saleStatusMeta(s.status);
            return (
              <div key={s.id} className="rounded-xl border border-border bg-card p-4">
                <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                  <div className="min-w-0">
                    <p className="truncate font-display font-bold text-primary">{s.package_name}</p>
                    <p className="truncate text-xs text-muted-foreground">
                      {patientName.get(s.patient_id) ?? "Paciente"} · {formatPrice(s.price_cents)}
                    </p>
                  </div>
                  <span className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.chip}`}>
                    {meta.label}
                  </span>
                </div>
                {patientById.get(s.patient_id) ? (
                  <PatientDecisions patient={patientById.get(s.patient_id)!} compact />
                ) : null}
                {s.seller_label ? (
                  <p className="mt-2 text-xs text-muted-foreground">Vendedora: {s.seller_label}</p>
                ) : null}
                {s.follow_up_date ? (
                  <p className="text-xs text-muted-foreground">
                    Próximo contato: {formatDate(s.follow_up_date)}
                  </p>
                ) : null}
                {s.objection ? (
                  <p className="mt-2 text-sm text-foreground">Objeção: {s.objection}</p>
                ) : null}
                {s.notes ? <p className="mt-1 text-sm text-foreground">{s.notes}</p> : null}
                <AiReviewBlock sale={s} patient={patientById.get(s.patient_id)} />
                {can("proposals.manage") ? (
                  <Button variant="outline" size="sm" className="mt-3" onClick={() => setEditing(s)}>
                    Atualizar
                  </Button>
                ) : null}
                <PlanGuideButton
                  sale={s}
                  patient={patientById.get(s.patient_id)}
                  pkg={packages.find((p) => p.id === s.package_id)}
                />

              </div>
            );
          })}
          {sales.length === 0 ? (
            <p className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
              Nenhuma proposta registrada.
            </p>
          ) : null}
        </div>
      </section>

      <SaleDialog
        value={editing}
        onClose={() => setEditing(null)}
        packages={packages}
        onSaved={(sale) => setGuideSale(sale)}
      />
      {guideSale ? (
        <PlanGuideDialog
          key={guideSale.id}
          open
          onOpenChange={(v) => !v && setGuideSale(null)}
          sale={guideSale}
          patient={patientById.get(guideSale.patient_id)}
          pkg={packages.find((p) => p.id === guideSale.package_id)}
        />
      ) : null}
      <PackageDialog value={editingPackage} onClose={() => setEditingPackage(null)} />
    </AppShell>
  );
}

/** Parecer da IA sobre a proposta. É um aviso, nunca um bloqueio. */
function AiReviewBlock({ sale, patient }: { sale: PackageSale; patient: Patient | undefined }) {
  const runReview = useServerFn(reviewProposal);
  const [busy, setBusy] = useState(false);
  const meta = aiReviewMeta(sale.ai_review_status);

  async function conferir() {
    setBusy(true);
    try {
      const contexto = [
        `Paciente: ${patient?.full_name ?? "—"}`,
        `Queixa principal: ${patient?.main_condition || "não informada"}`,
        `Objetivo do paciente: ${patient?.main_goal || "não informado"}`,
        `Plano proposto: ${sale.package_name}`,
        `Valor: ${sale.price_cents ? formatPrice(sale.price_cents) : "não informado"}`,
        `Situação da negociação: ${sale.status}`,
        `Objeção registrada: ${sale.objection || "nenhuma"}`,
        `Capacidade financeira percebida: ${patient?.financial_capacity || "não informada"}`,
        `Dor urgente: ${patient?.pain_urgent === null || patient?.pain_urgent === undefined ? "não informado" : patient.pain_urgent ? "sim" : "não"}`,
        `Preferência de atendimento: ${patient?.care_preference || "não informada"}`,
        `Leitura do médico: ${patient?.decision_notes || sale.notes || "não escrita"}`,
      ].join("\n");
      await runReview({ data: { saleId: sale.id, context: contexto } });
      toast.success("Conferência da IA atualizada.");
    } catch (e) {
      toast.error("Não foi possível conferir agora", { description: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mt-3 rounded-lg border border-border bg-muted/40 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${meta.chip}`}>
          {meta.label}
        </span>
        <Button variant="ghost" size="sm" onClick={conferir} disabled={busy}>
          {busy ? "Conferindo..." : sale.ai_reviewed_at ? "Conferir de novo" : "Conferir com a IA"}
        </Button>
      </div>
      {sale.ai_review_notes ? (
        <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-foreground">
          {sale.ai_review_notes}
        </p>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          A proposta já está disponível para o comercial. A conferência é só um apoio.
        </p>
      )}
    </div>
  );
}

function PackageCard({
  pkg,
  onSell,
  onEdit,
}: {
  pkg: TreatmentPackage;
  onSell?: (() => void) | undefined;
  onEdit?: (() => void) | undefined;
}) {
  return (
    <div className="flex flex-col rounded-xl border border-border bg-card p-4">
      <h3 className="font-display font-bold text-primary">{pkg.name}</h3>
      <p className="mt-1 text-sm text-muted-foreground">{pkg.summary}</p>
      <ul className="mt-3 space-y-1 text-sm text-foreground">
        {pkg.blocks_description && !/cr[eé]ditos?\s+f[ií]sicos?/i.test(pkg.blocks_description) ? (
          <li>• {pkg.blocks_description}</li>
        ) : null}
        {pkg.therapy_sessions > 0 ? <li>• {pkg.therapy_sessions} terapias físicas</li> : null}
      </ul>
      <p className="mt-3 font-display text-lg font-extrabold text-primary">
        {formatPrice(pkg.price_cents)}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        {onSell ? (
          <Button variant="outline" size="sm" onClick={onSell}>
            Registrar proposta
          </Button>
        ) : null}
        {onEdit ? (
          <Button variant="ghost" size="sm" onClick={onEdit}>
            Editar
          </Button>
        ) : null}
      </div>
    </div>
  );
}

function SaleDialog({
  value,
  onClose,
  packages,
  onSaved,
}: {
  value: Partial<PackageSale> | null;
  onClose: () => void;
  packages: TreatmentPackage[];
  onSaved?: (sale: PackageSale) => void;
}) {
  const { data: patients = [] } = usePatients();
  const save = useSavePackageSale();
  const [form, setForm] = useState<Partial<PackageSale>>({});
  const [price, setPrice] = useState("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  // Sincroniza o formulário quando um novo registro é aberto.
  const openedKey = value ? (value.id ?? `novo:${value.package_id ?? ""}`) : null;
  if (value && openedKey !== loadedKey) {
    setLoadedKey(openedKey);
    setForm({ ...value });
    setPrice(value.price_cents != null ? String(value.price_cents / 100) : "");
  }

  function set<K extends keyof PackageSale>(field: K, v: PackageSale[K]) {
    setForm((f) => ({ ...f, [field]: v }));
  }

  async function submit() {
    if (!form.patient_id) {
      toast.error("Selecione o paciente");
      return;
    }
    if (!form.package_name) {
      toast.error("Selecione o pacote");
      return;
    }
    try {
      const savedId = await save.mutateAsync({
        ...(form.id ? { id: form.id } : {}),
        patient_id: form.patient_id,
        package_id: form.package_id ?? null,
        package_name: form.package_name,
        status: (form.status ?? "proposta") as PackageSaleStatus,
        price_cents: parsePrice(price),
        seller_label: form.seller_label ?? null,
        objection: form.objection ?? null,
        notes: form.notes ?? null,
        follow_up_date: form.follow_up_date || null,
        payment_terms: form.payment_terms ?? null,
        closed_at: form.status === "aceito" ? new Date().toISOString() : null,
      });
      toast.success("Proposta registrada");
      setLoadedKey(null);
      onClose();
      if (savedId && onSaved) {
        onSaved({ ...(form as PackageSale), id: savedId, price_cents: parsePrice(price) });
      }
    } catch (e) {
      toast.error("Não foi possível salvar", { description: (e as Error).message });
    }
  }

  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.id ? "Atualizar proposta" : "Nova proposta"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Paciente</Label>
            <Select
              value={form.patient_id ?? ""}
              onValueChange={(v) => set("patient_id", v)}
            >
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {patients.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.full_name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Pacote</Label>
            <Select
              value={form.package_id ?? ""}
              onValueChange={(v) => {
                const pkg = packages.find((p) => p.id === v);
                setForm((f) => ({ ...f, package_id: v, package_name: pkg?.name ?? "" }));
                if (pkg?.price_cents != null) setPrice(String(pkg.price_cents / 100));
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
              <Label>Situação</Label>
              <Select
                value={form.status ?? "proposta"}
                onValueChange={(v) => set("status", v as PackageSaleStatus)}
              >
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SALE_STATUSES.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="preco">Valor negociado (R$)</Label>
              <Input id="preco" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="vend">Vendedora responsável</Label>
              <Input
                id="vend"
                placeholder="Enfermeira responsável"
                value={form.seller_label ?? ""}
                onChange={(e) => set("seller_label", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="fup">Próximo contato</Label>
              <Input
                id="fup"
                type="date"
                value={form.follow_up_date ?? ""}
                onChange={(e) => set("follow_up_date", e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="obj">Objeção registrada</Label>
            <Input
              id="obj"
              value={form.objection ?? ""}
              onChange={(e) => set("objection", e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="obs">Observações</Label>
            <Textarea
              id="obs"
              rows={3}
              value={form.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={save.isPending}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

function PackageDialog({
  value,
  onClose,
}: {
  value: Partial<TreatmentPackage> | null;
  onClose: () => void;
}) {
  const save = useSaveTreatmentPackage();
  const [form, setForm] = useState<Partial<TreatmentPackage>>({});
  const [price, setPrice] = useState("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const openedKey = value ? (value.id ?? `novo:${value.category ?? ""}`) : null;
  if (value && openedKey !== loadedKey) {
    setLoadedKey(openedKey);
    setForm({ ...value });
    setPrice(value.price_cents != null ? String(value.price_cents / 100) : "");
  }

  function set<K extends keyof TreatmentPackage>(field: K, v: TreatmentPackage[K]) {
    setForm((f) => ({ ...f, [field]: v }));
  }

  async function submit() {
    if (!form.name?.trim()) {
      toast.error("Informe o nome do pacote");
      return;
    }
    try {
      const savedId = await save.mutateAsync({
        ...(form.id ? { id: form.id } : {}),
        family: form.family ?? "Acompanhamento",
        category: form.category ?? "cefaleia",
        name: form.name.trim(),
        summary: form.summary ?? null,
        blocks_description: form.blocks_description ?? null,
        blocks_count: Number(form.blocks_count ?? 0),
        therapy_sessions: Number(form.therapy_sessions ?? 0),
        price_cents: parsePrice(price),
        notes: form.notes ?? null,
        sort_order: Number(form.sort_order ?? 0),
        active: form.active ?? true,
      });
      toast.success("Pacote salvo");
      setLoadedKey(null);
      onClose();
    } catch (e) {
      toast.error("Não foi possível salvar", { description: (e as Error).message });
    }
  }

  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.id ? "Editar pacote" : "Novo pacote"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Linha de acompanhamento</Label>
            <Select
              value={form.category ?? "cefaleia"}
              onValueChange={(v) => set("category", v)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {PACKAGE_CATEGORIES.map((c) => (
                  <SelectItem key={c.value} value={c.value}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pkg-nome">Nome do pacote</Label>
            <Input
              id="pkg-nome"
              value={form.name ?? ""}
              onChange={(e) => set("name", e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pkg-resumo">Resumo</Label>
            <Input
              id="pkg-resumo"
              value={form.summary ?? ""}
              onChange={(e) => set("summary", e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="pkg-proc">Procedimentos incluídos</Label>
            <Textarea
              id="pkg-proc"
              rows={2}
              placeholder="Ex.: 1 bloqueio guiado por ultrassom"
              value={form.blocks_description ?? ""}
              onChange={(e) => set("blocks_description", e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="pkg-bloq">Procedimentos</Label>
              <Input
                id="pkg-bloq"
                type="number"
                min={0}
                value={String(form.blocks_count ?? 0)}
                onChange={(e) => set("blocks_count", Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pkg-ter">Terapias</Label>
              <Input
                id="pkg-ter"
                type="number"
                min={0}
                value={String(form.therapy_sessions ?? 0)}
                onChange={(e) => set("therapy_sessions", Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pkg-preco">Valor (R$)</Label>
              <Input id="pkg-preco" value={price} onChange={(e) => setPrice(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pkg-obs">Observações internas</Label>
            <Textarea
              id="pkg-obs"
              rows={2}
              value={form.notes ?? ""}
              onChange={(e) => set("notes", e.target.value)}
            />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={save.isPending}>
            Salvar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
