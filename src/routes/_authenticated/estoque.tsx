import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { AlertTriangle, Boxes, Minus, Package, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { AppShell } from "@/components/AppShell";
import {
  useBusinessUnits,
  useDeleteStockItem,
  useRegisterStockMovement,
  useSaveStockItem,
  useStockItems,
  useStockMovements,
  type StockItem,
} from "@/lib/data";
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

export const Route = createFileRoute("/_authenticated/estoque")({
  head: () => ({
    meta: [
      { title: "Estoque de insumos | AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Controle de estoque de agulhas, cateteres e medicamentos da clínica, com alerta automático de quantidade mínima.",
      },
      { property: "og:title", content: "Estoque de insumos | AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Acompanhe entradas, saídas e alertas de reposição dos insumos da clínica.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: EstoquePage,
});

const CATEGORIES = [
  { value: "material", label: "Material" },
  { value: "medicamento", label: "Medicamento" },
  { value: "insumo", label: "Insumo geral" },
];

type Level = "critico" | "atencao" | "ok";

function levelOf(item: StockItem): Level {
  if (item.quantity <= item.min_quantity) return "critico";
  if (item.quantity <= item.min_quantity * 1.5) return "atencao";
  return "ok";
}

const LEVEL_STYLE: Record<Level, { badge: string; label: string; card: string }> = {
  critico: {
    badge: "bg-destructive/10 text-destructive",
    label: "Repor agora",
    card: "border-destructive/50",
  },
  atencao: {
    badge: "bg-warning/15 text-warning-foreground",
    label: "Quase no mínimo",
    card: "border-warning/50",
  },
  ok: { badge: "bg-success/10 text-success", label: "Em dia", card: "border-border" },
};

function EstoquePage() {
  const { data: items = [] } = useStockItems();
  const { data: movements = [] } = useStockMovements();
  const { data: units = [] } = useBusinessUnits();
  const saveItem = useSaveStockItem();
  const deleteItem = useDeleteStockItem();
  const registerMovement = useRegisterStockMovement();

  const [editing, setEditing] = useState<Partial<StockItem> | null>(null);
  const [unitFilter, setUnitFilter] = useState("todas");
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return items.filter((item) => {
      if (unitFilter !== "todas") {
        if (unitFilter === "geral" ? item.unit_id !== null : item.unit_id !== unitFilter) return false;
      }
      if (term && !item.name.toLowerCase().includes(term)) return false;
      return true;
    });
  }, [items, unitFilter, search]);

  const alerts = filtered.filter((item) => levelOf(item) === "critico");
  const warnings = filtered.filter((item) => levelOf(item) === "atencao");

  function unitName(id: string | null) {
    if (!id) return "Todas as unidades";
    return units.find((u) => u.id === id)?.name ?? "Unidade";
  }

  async function move(item: StockItem, kind: "entrada" | "saida") {
    const raw = window.prompt(
      kind === "entrada" ? `Quantas unidades entraram de ${item.name}?` : `Quantas unidades saíram de ${item.name}?`,
      "1",
    );
    if (!raw) return;
    const quantity = Number(raw.replace(",", "."));
    if (!Number.isFinite(quantity) || quantity <= 0) {
      toast.error("Informe um número maior que zero.");
      return;
    }
    if (kind === "saida" && quantity > item.quantity) {
      toast.error("Quantidade maior do que o saldo em estoque.");
      return;
    }
    await registerMovement.mutateAsync({ item, kind, quantity });
    const next = kind === "entrada" ? item.quantity + quantity : item.quantity - quantity;
    if (next <= item.min_quantity) {
      toast.warning(`${item.name} atingiu o mínimo. Providencie a reposição.`);
    } else {
      toast.success("Movimento registrado.");
    }
  }

  async function saveForm() {
    if (!editing?.name?.trim()) {
      toast.error("Informe o nome do insumo.");
      return;
    }
    await saveItem.mutateAsync({
      ...(editing.id ? { id: editing.id } : {}),
      name: editing.name.trim(),
      category: editing.category ?? "insumo",
      measure: editing.measure?.trim() || "unidade",
      quantity: Number(editing.quantity ?? 0),
      min_quantity: Number(editing.min_quantity ?? 0),
      expires_on: editing.expires_on || null,
      notes: editing.notes?.trim() || null,
      unit_id: editing.unit_id ?? null,
    });
    setEditing(null);
    toast.success("Insumo salvo.");
  }

  return (
    <AppShell>
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
        <div className="min-w-0">
          <h1 className="truncate font-display text-2xl font-extrabold text-primary">Estoque de insumos</h1>
          <p className="text-sm text-muted-foreground">
            {filtered.length} itens · {alerts.length} precisando de reposição
          </p>
        </div>
        <Button onClick={() => setEditing({ category: "insumo", measure: "unidade", quantity: 0, min_quantity: 0 })}>
          <Plus className="size-4" /> Novo insumo
        </Button>
      </div>

      {alerts.length > 0 ? (
        <div className="mt-4 rounded-xl border border-destructive/50 bg-destructive/5 p-4">
          <p className="flex items-center gap-2 font-display text-sm font-bold text-destructive">
            <AlertTriangle className="size-4" /> Reposição necessária
          </p>
          <p className="mt-1 text-sm text-muted-foreground">
            {alerts.map((item) => `${item.name} (${item.quantity} ${item.measure})`).join(" · ")}
          </p>
        </div>
      ) : null}

      <div className="mt-4 grid gap-3 sm:grid-cols-3">
        <SummaryCard label="Itens cadastrados" value={String(filtered.length)} />
        <SummaryCard label="Abaixo do mínimo" value={String(alerts.length)} />
        <SummaryCard label="Perto do mínimo" value={String(warnings.length)} />
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        <Input
          placeholder="Buscar insumo"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="max-w-xs"
        />
        <Select value={unitFilter} onValueChange={setUnitFilter}>
          <SelectTrigger className="w-56">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="todas">Todas as unidades</SelectItem>
            <SelectItem value="geral">Sem unidade definida</SelectItem>
            {units.map((unit) => (
              <SelectItem key={unit.id} value={unit.id}>
                {unit.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="mt-4 grid gap-3">
        {filtered.map((item) => {
          const level = levelOf(item);
          const style = LEVEL_STYLE[level];
          return (
            <div key={item.id} className={`rounded-xl border bg-card p-4 ${style.card}`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 font-display font-bold text-primary">
                    <Package className="size-4 shrink-0" /> {item.name}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    {unitName(item.unit_id)} · mínimo {item.min_quantity} {item.measure}
                    {item.expires_on ? ` · validade ${item.expires_on}` : ""}
                  </p>
                  {item.notes ? <p className="mt-1 text-xs text-muted-foreground">{item.notes}</p> : null}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`rounded-full px-2 py-1 text-xs font-semibold ${style.badge}`}>{style.label}</span>
                  <span className="font-display text-xl font-extrabold text-primary">
                    {item.quantity} <span className="text-xs font-medium text-muted-foreground">{item.measure}</span>
                  </span>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => move(item, "entrada")}>
                  <Plus className="size-4" /> Entrada
                </Button>
                <Button size="sm" variant="outline" onClick={() => move(item, "saida")}>
                  <Minus className="size-4" /> Saída
                </Button>
                <Button size="sm" variant="ghost" onClick={() => setEditing(item)}>
                  Editar
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={async () => {
                    if (!window.confirm(`Excluir ${item.name} do estoque?`)) return;
                    await deleteItem.mutateAsync(item.id);
                    toast.success("Insumo excluído.");
                  }}
                >
                  <Trash2 className="size-4" />
                </Button>
              </div>
            </div>
          );
        })}
        {filtered.length === 0 ? (
          <div className="rounded-xl border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
            <Boxes className="mx-auto mb-2 size-6" />
            Nenhum insumo encontrado.
          </div>
        ) : null}
      </div>

      {movements.length > 0 ? (
        <div className="mt-6 rounded-xl border border-border bg-card p-4">
          <p className="font-display font-bold text-primary">Últimos movimentos</p>
          <ul className="mt-2 grid gap-1 text-sm text-muted-foreground">
            {movements.slice(0, 12).map((movement) => {
              const item = items.find((i) => i.id === movement.item_id);
              return (
                <li key={movement.id}>
                  {new Date(movement.created_at).toLocaleString("pt-BR")} ·{" "}
                  {movement.kind === "entrada" ? "Entrada" : movement.kind === "saida" ? "Saída" : "Ajuste"} de{" "}
                  {movement.quantity} · {item?.name ?? "insumo removido"}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}

      <Dialog open={editing !== null} onOpenChange={(open) => (open ? null : setEditing(null))}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Editar insumo" : "Novo insumo"}</DialogTitle>
          </DialogHeader>
          <div className="grid gap-3">
            <div className="grid gap-1">
              <Label>Nome</Label>
              <Input
                value={editing?.name ?? ""}
                onChange={(event) => setEditing((prev) => ({ ...prev, name: event.target.value }))}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="grid gap-1">
                <Label>Categoria</Label>
                <Select
                  value={editing?.category ?? "insumo"}
                  onValueChange={(value) => setEditing((prev) => ({ ...prev, category: value }))}
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((category) => (
                      <SelectItem key={category.value} value={category.value}>
                        {category.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="grid gap-1">
                <Label>Unidade de medida</Label>
                <Input
                  value={editing?.measure ?? ""}
                  placeholder="unidade, ampola, caixa"
                  onChange={(event) => setEditing((prev) => ({ ...prev, measure: event.target.value }))}
                />
              </div>
              <div className="grid gap-1">
                <Label>Quantidade atual</Label>
                <Input
                  type="number"
                  value={String(editing?.quantity ?? 0)}
                  onChange={(event) => setEditing((prev) => ({ ...prev, quantity: Number(event.target.value) }))}
                />
              </div>
              <div className="grid gap-1">
                <Label>Quantidade mínima (alerta)</Label>
                <Input
                  type="number"
                  value={String(editing?.min_quantity ?? 0)}
                  onChange={(event) => setEditing((prev) => ({ ...prev, min_quantity: Number(event.target.value) }))}
                />
              </div>
              <div className="grid gap-1">
                <Label>Validade</Label>
                <Input
                  type="date"
                  value={editing?.expires_on ?? ""}
                  onChange={(event) => setEditing((prev) => ({ ...prev, expires_on: event.target.value }))}
                />
              </div>
              <div className="grid gap-1">
                <Label>Unidade da clínica</Label>
                <Select
                  value={editing?.unit_id ?? "geral"}
                  onValueChange={(value) =>
                    setEditing((prev) => ({ ...prev, unit_id: value === "geral" ? null : value }))
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="geral">Todas as unidades</SelectItem>
                    {units.map((unit) => (
                      <SelectItem key={unit.id} value={unit.id}>
                        {unit.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="grid gap-1">
              <Label>Observações</Label>
              <Textarea
                value={editing?.notes ?? ""}
                onChange={(event) => setEditing((prev) => ({ ...prev, notes: event.target.value }))}
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancelar
            </Button>
            <Button onClick={saveForm}>Salvar</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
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
