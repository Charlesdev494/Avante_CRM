import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { CalendarClock, CheckCircle2, Plus, Wallet } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  useCreateInstallments,
  usePackageSales,
  usePatients,
  usePayments,
  useSavePayment,
  type Payment,
  type PaymentStatus,
} from "@/lib/data";
import { useMyRoles } from "@/lib/auth";
import { formatPrice, parsePrice } from "@/lib/packages";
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

export const Route = createFileRoute("/_authenticated/pagamentos")({
  head: () => ({
    meta: [
      { title: "Pagamentos — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Acompanhamento dos pagamentos pactuados pela secretaria: parcelas, vencimentos, formas de pagamento e baixa de recebimentos.",
      },
      { property: "og:title", content: "Pagamentos — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Controle de parcelas, vencimentos e baixas dos pacotes negociados na clínica.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Pagamentos,
});

const PAYMENT_METHODS = [
  "Pix",
  "Dinheiro",
  "Cartão de crédito",
  "Cartão de débito",
  "Boleto",
  "Transferência",
  "Convênio",
];

const STATUS_META: Record<PaymentStatus, { label: string; chip: string }> = {
  pendente: { label: "Pendente", chip: "bg-status-soon-soft text-status-soon" },
  pago: { label: "Pago", chip: "bg-status-ok-soft text-status-ok" },
  cancelado: { label: "Cancelado", chip: "bg-muted text-muted-foreground" },
};

function isLate(p: Payment) {
  if (p.status !== "pendente" || !p.due_date) return false;
  return p.due_date < new Date().toISOString().slice(0, 10);
}

function Pagamentos() {
  const { data: payments = [] } = usePayments();
  const { data: patients = [] } = usePatients();
  const { can } = useMyRoles();
  const save = useSavePayment();
  const [editing, setEditing] = useState<Partial<Payment> | null>(null);
  const [planning, setPlanning] = useState(false);

  const patientName = useMemo(
    () => new Map(patients.map((p) => [p.id, p.full_name])),
    [patients],
  );

  const manage = can("payments.manage");
  const pending = payments.filter((p) => p.status === "pendente");
  const late = pending.filter(isLate);
  const received = payments.filter((p) => p.status === "pago");
  const totalPending = pending.reduce((sum, p) => sum + p.amount_cents, 0);
  const totalReceived = received.reduce((sum, p) => sum + p.amount_cents, 0);

  async function markPaid(p: Payment) {
    try {
      await save.mutateAsync({
        id: p.id,
        patient_id: p.patient_id,
        status: "pago",
        paid_at: new Date().toISOString(),
      });
      toast.success("Pagamento registrado");
    } catch (e) {
      toast.error("Não foi possível registrar", { description: (e as Error).message });
    }
  }

  const groups: { title: string; items: Payment[] }[] = [
    { title: "Vencidos", items: late },
    { title: "A receber", items: pending.filter((p) => !isLate(p)) },
    { title: "Recebidos", items: received },
    { title: "Cancelados", items: payments.filter((p) => p.status === "cancelado") },
  ];

  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold text-primary">Pagamentos</h1>
          <p className="text-sm text-muted-foreground">
            {pending.length} parcelas a receber · {late.length} vencidas
          </p>
        </div>
        {manage ? (
          <div className="flex shrink-0 gap-2">
            <Button variant="outline" onClick={() => setPlanning(true)}>
              <CalendarClock className="size-4" /> Gerar parcelas
            </Button>
            <Button onClick={() => setEditing({ status: "pendente", installment_no: 1, installments_total: 1 })}>
              <Plus className="size-4" /> Novo pagamento
            </Button>
          </div>
        ) : null}
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <SummaryCard label="A receber" value={formatPrice(totalPending)} />
        <SummaryCard
          label="Vencido"
          value={formatPrice(late.reduce((s, p) => s + p.amount_cents, 0))}
        />
        <SummaryCard label="Recebido" value={formatPrice(totalReceived)} />
      </div>

      <div className="mt-6 space-y-6">
        {groups.map((g) => (
          <section key={g.title}>
            <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
              <Wallet className="size-4" /> {g.title}
            </h2>
            <div className="mt-3 grid gap-3">
              {g.items.map((p) => {
                const meta = STATUS_META[p.status];
                const overdue = isLate(p);
                return (
                  <div key={p.id} className="rounded-xl border border-border bg-card p-4">
                    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-3">
                      <div className="min-w-0">
                        <p className="truncate font-display font-bold text-primary">
                          {p.description || "Pagamento"}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {patientName.get(p.patient_id) ?? "Paciente"} · parcela {p.installment_no}/
                          {p.installments_total} · {formatPrice(p.amount_cents)}
                        </p>
                      </div>
                      <span
                        className={`shrink-0 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                          overdue ? "bg-status-late-soft text-status-late" : meta.chip
                        }`}
                      >
                        {overdue ? "Vencido" : meta.label}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-muted-foreground">
                      {p.due_date ? `Vencimento: ${formatDate(p.due_date)}` : "Sem vencimento"}
                      {p.method ? ` · ${p.method}` : ""}
                      {p.paid_at ? ` · Pago em ${formatDate(p.paid_at)}` : ""}
                    </p>
                    {p.notes ? <p className="mt-1 text-sm text-foreground">{p.notes}</p> : null}
                    {manage ? (
                      <div className="mt-3 flex flex-wrap gap-2">
                        {p.status === "pendente" ? (
                          <Button size="sm" onClick={() => void markPaid(p)}>
                            <CheckCircle2 className="size-4" /> Registrar pagamento
                          </Button>
                        ) : null}
                        <Button variant="outline" size="sm" onClick={() => setEditing(p)}>
                          Editar
                        </Button>
                      </div>
                    ) : null}
                  </div>
                );
              })}
              {g.items.length === 0 ? (
                <p className="rounded-xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">
                  Nada por aqui.
                </p>
              ) : null}
            </div>
          </section>
        ))}
      </div>

      <PaymentDialog value={editing} onClose={() => setEditing(null)} />
      <InstallmentDialog open={planning} onClose={() => setPlanning(false)} />
    </AppShell>
  );
}

function SummaryCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-card p-4">
      <p className="text-xs uppercase tracking-wide text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-xl font-extrabold text-primary">{value}</p>
    </div>
  );
}

function PaymentDialog({
  value,
  onClose,
}: {
  value: Partial<Payment> | null;
  onClose: () => void;
}) {
  const { data: patients = [] } = usePatients();
  const { data: sales = [] } = usePackageSales();
  const save = useSavePayment();
  const [form, setForm] = useState<Partial<Payment>>({});
  const [amount, setAmount] = useState("");
  const [loadedKey, setLoadedKey] = useState<string | null>(null);

  const openedKey = value ? (value.id ?? "novo") : null;
  if (value && openedKey !== loadedKey) {
    setLoadedKey(openedKey);
    setForm({ ...value });
    setAmount(value.amount_cents ? String(value.amount_cents / 100) : "");
  }

  function set<K extends keyof Payment>(field: K, v: Payment[K]) {
    setForm((f) => ({ ...f, [field]: v }));
  }

  async function submit() {
    if (!form.patient_id) {
      toast.error("Selecione o paciente");
      return;
    }
    try {
      await save.mutateAsync({
        ...(form.id ? { id: form.id } : {}),
        patient_id: form.patient_id,
        sale_id: form.sale_id ?? null,
        description: form.description ?? "",
        amount_cents: parsePrice(amount) ?? 0,
        installment_no: Number(form.installment_no ?? 1),
        installments_total: Number(form.installments_total ?? 1),
        due_date: form.due_date || null,
        method: form.method ?? null,
        status: (form.status ?? "pendente") as PaymentStatus,
        paid_at: form.status === "pago" ? (form.paid_at ?? new Date().toISOString()) : null,
        notes: form.notes ?? null,
      });
      toast.success("Pagamento salvo");
      setLoadedKey(null);
      onClose();
    } catch (e) {
      toast.error("Não foi possível salvar", { description: (e as Error).message });
    }
  }

  const patientSales = sales.filter((s) => s.patient_id === form.patient_id);

  return (
    <Dialog open={!!value} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{form.id ? "Editar pagamento" : "Novo pagamento"}</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Paciente</Label>
            <Select value={form.patient_id ?? ""} onValueChange={(v) => set("patient_id", v)}>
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

          {patientSales.length > 0 ? (
            <div className="space-y-2">
              <Label>Proposta vinculada</Label>
              <Select
                value={form.sale_id ?? ""}
                onValueChange={(v) => {
                  const sale = patientSales.find((s) => s.id === v);
                  setForm((f) => ({
                    ...f,
                    sale_id: v,
                    description: f.description || (sale?.package_name ?? ""),
                  }));
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {patientSales.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.package_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="pg-desc">Descrição</Label>
            <Input
              id="pg-desc"
              placeholder="Ex.: Avante Mobilidade — entrada"
              value={form.description ?? ""}
              onChange={(e) => set("description", e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="pg-valor">Valor (R$)</Label>
              <Input id="pg-valor" value={amount} onChange={(e) => setAmount(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg-parc">Parcela</Label>
              <Input
                id="pg-parc"
                type="number"
                min={1}
                value={String(form.installment_no ?? 1)}
                onChange={(e) => set("installment_no", Number(e.target.value))}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="pg-total">De</Label>
              <Input
                id="pg-total"
                type="number"
                min={1}
                value={String(form.installments_total ?? 1)}
                onChange={(e) => set("installments_total", Number(e.target.value))}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="pg-venc">Vencimento</Label>
              <Input
                id="pg-venc"
                type="date"
                value={form.due_date ?? ""}
                onChange={(e) => set("due_date", e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>Forma de pagamento</Label>
              <Select value={form.method ?? ""} onValueChange={(v) => set("method", v)}>
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {PAYMENT_METHODS.map((m) => (
                    <SelectItem key={m} value={m}>
                      {m}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-2">
            <Label>Situação</Label>
            <Select
              value={form.status ?? "pendente"}
              onValueChange={(v) => set("status", v as PaymentStatus)}
            >
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="pendente">Pendente</SelectItem>
                <SelectItem value="pago">Pago</SelectItem>
                <SelectItem value="cancelado">Cancelado</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pg-obs">Observações</Label>
            <Textarea
              id="pg-obs"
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

function InstallmentDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { data: patients = [] } = usePatients();
  const { data: sales = [] } = usePackageSales();
  const create = useCreateInstallments();
  const [patientId, setPatientId] = useState("");
  const [saleId, setSaleId] = useState("");
  const [description, setDescription] = useState("");
  const [total, setTotal] = useState("");
  const [installments, setInstallments] = useState("3");
  const [firstDue, setFirstDue] = useState(new Date().toISOString().slice(0, 10));
  const [method, setMethod] = useState("");

  const patientSales = sales.filter((s) => s.patient_id === patientId);

  async function submit() {
    const cents = parsePrice(total);
    const count = Number(installments);
    if (!patientId || !cents || !count) {
      toast.error("Informe paciente, valor total e número de parcelas");
      return;
    }
    try {
      await create.mutateAsync({
        patient_id: patientId,
        sale_id: saleId || null,
        description: description || "Pacote de acompanhamento",
        total_cents: cents,
        installments: count,
        first_due: firstDue,
        method: method || null,
      });
      toast.success(`${count} parcelas geradas`);
      onClose();
    } catch (e) {
      toast.error("Não foi possível gerar", { description: (e as Error).message });
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Gerar parcelas pactuadas</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-2">
            <Label>Paciente</Label>
            <Select value={patientId} onValueChange={setPatientId}>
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

          {patientSales.length > 0 ? (
            <div className="space-y-2">
              <Label>Proposta vinculada</Label>
              <Select
                value={saleId}
                onValueChange={(v) => {
                  setSaleId(v);
                  const sale = patientSales.find((s) => s.id === v);
                  if (sale) {
                    setDescription(sale.package_name);
                    if (sale.price_cents != null) setTotal(String(sale.price_cents / 100));
                  }
                }}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Selecione" />
                </SelectTrigger>
                <SelectContent>
                  {patientSales.map((s) => (
                    <SelectItem key={s.id} value={s.id}>
                      {s.package_name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          ) : null}

          <div className="space-y-2">
            <Label htmlFor="ip-desc">Descrição</Label>
            <Input
              id="ip-desc"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label htmlFor="ip-total">Valor total (R$)</Label>
              <Input id="ip-total" value={total} onChange={(e) => setTotal(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ip-parc">Parcelas</Label>
              <Input
                id="ip-parc"
                type="number"
                min={1}
                max={24}
                value={installments}
                onChange={(e) => setInstallments(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="ip-venc">1º vencimento</Label>
              <Input
                id="ip-venc"
                type="date"
                value={firstDue}
                onChange={(e) => setFirstDue(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Forma de pagamento</Label>
            <Select value={method} onValueChange={setMethod}>
              <SelectTrigger>
                <SelectValue placeholder="Selecione" />
              </SelectTrigger>
              <SelectContent>
                {PAYMENT_METHODS.map((m) => (
                  <SelectItem key={m} value={m}>
                    {m}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancelar
          </Button>
          <Button onClick={submit} disabled={create.isPending}>
            Gerar parcelas
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
