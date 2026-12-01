import { createFileRoute } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Handshake, Send, CheckCircle2, XCircle } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import {
  usePackageSales,
  useSavePackageSale,
  usePatients,
  useTreatmentPackages,
  type PackageSale,
} from "@/lib/data";
import { formatPrice, parsePrice, saleStatusMeta, LOSS_REASONS } from "@/lib/packages";
import { formatDate } from "@/lib/domain";
import { useMyRoles } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

export const Route = createFileRoute("/_authenticated/propostas")({
  head: () => ({
    meta: [
      { title: "Propostas aprovadas — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Painel comercial das propostas aprovadas pelo médico: montar orçamento, enviar ao paciente e registrar fechamento ou perda.",
      },
      { property: "og:title", content: "Propostas aprovadas — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Orçamento final, envio ao paciente e resultado da negociação em um só lugar.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Propostas,
});

const ABERTAS: PackageSale["status"][] = ["aprovada_medico", "enviada"];

const PERIODOS = [
  { value: 30, label: "Últimos 30 dias" },
  { value: 90, label: "Últimos 90 dias" },
  { value: 365, label: "Últimos 12 meses" },
  { value: 0, label: "Tudo" },
] as const;

function Propostas() {
  const { can } = useMyRoles();
  const { data: sales = [] } = usePackageSales();
  const { data: patients = [] } = usePatients();
  const [aba, setAba] = useState<"abertas" | "resolvidas">("abertas");
  const [periodo, setPeriodo] = useState<number>(90);

  const nomePaciente = useMemo(() => {
    const map = new Map(patients.map((p) => [p.id, p.full_name] as const));
    return (id: string) => map.get(id) ?? "Paciente";
  }, [patients]);

  const doPeriodo = useMemo(() => {
    if (!periodo) return sales;
    const limite = Date.now() - periodo * 86_400_000;
    return sales.filter((s) => new Date(s.created_at).getTime() >= limite);
  }, [sales, periodo]);

  const funil = useMemo(() => {
    const conta = (st: PackageSale["status"]) => doPeriodo.filter((s) => s.status === st).length;
    return [
      { label: "Aprovadas pelo médico", value: conta("aprovada_medico"), tone: "text-status-ok" },
      { label: "Enviadas ao paciente", value: conta("enviada"), tone: "text-status-soon" },
      { label: "Fechadas", value: conta("fechada"), tone: "text-status-ok" },
      { label: "Perdidas", value: conta("perdida"), tone: "text-status-late" },
    ];
  }, [doPeriodo]);

  const total = funil.reduce((acc, f) => acc + f.value, 0);

  const lista = doPeriodo.filter((s) =>
    aba === "abertas"
      ? ABERTAS.includes(s.status)
      : s.status === "fechada" || s.status === "perdida",
  );

  if (!can("proposals.manage")) {
    return (
      <AppShell>
        <h1 className="font-display text-xl font-bold text-primary">Acesso restrito</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Este painel é da equipe comercial.
        </p>
      </AppShell>
    );
  }

  return (
    <AppShell>
      <header>
        <h1 className="flex items-center gap-2 font-display text-2xl font-bold text-primary">
          <Handshake className="size-6" />
          Propostas aprovadas
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Só entram aqui propostas que o médico aprovou. Monte o orçamento, envie ao paciente e
          registre o resultado.
        </p>
      </header>

      <section className="mt-4 rounded-xl border border-border bg-card p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-display text-base font-semibold text-primary">
            Funil de conversão
          </h2>
          <div className="flex flex-wrap gap-2">
            {PERIODOS.map((p) => (
              <Button
                key={p.value}
                size="sm"
                variant={periodo === p.value ? "default" : "outline"}
                onClick={() => setPeriodo(p.value)}
              >
                {p.label}
              </Button>
            ))}
          </div>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-4">
          {funil.map((f) => (
            <div key={f.label} className="rounded-lg border border-border p-3">
              <p className="text-xs text-muted-foreground">{f.label}</p>
              <p className={`font-display text-2xl font-bold ${f.tone}`}>{f.value}</p>
              <p className="text-xs text-muted-foreground">
                {total ? `${Math.round((f.value / total) * 100)}% do período` : "—"}
              </p>
            </div>
          ))}
        </div>
      </section>

      <div className="mt-4 flex gap-2">
        {(["abertas", "resolvidas"] as const).map((v) => (
          <Button
            key={v}
            size="sm"
            variant={aba === v ? "default" : "outline"}
            onClick={() => setAba(v)}
          >
            {v === "abertas" ? "Em andamento" : "Resultado registrado"}
          </Button>
        ))}
      </div>


      {lista.length === 0 ? (
        <p className="mt-6 text-sm text-muted-foreground">Nenhuma proposta nesta lista.</p>
      ) : (
        <div className="mt-6 grid gap-4 lg:grid-cols-2">
          {lista.map((sale) => (
            <PropostaCard key={sale.id} sale={sale} patientName={nomePaciente(sale.patient_id)} />
          ))}
        </div>
      )}
    </AppShell>
  );
}

function PropostaCard({ sale, patientName }: { sale: PackageSale; patientName: string }) {
  const { data: packages = [] } = useTreatmentPackages();
  const salvar = useSavePackageSale();
  const meta = saleStatusMeta(sale.status);

  const [price, setPrice] = useState(
    sale.price_cents != null ? (sale.price_cents / 100).toFixed(2).replace(".", ",") : "",
  );
  const [terms, setTerms] = useState(sale.payment_terms ?? "");
  const [packageName, setPackageName] = useState(sale.package_name);
  const [valorFechado, setValorFechado] = useState("");
  const [motivo, setMotivo] = useState<string>(LOSS_REASONS[0]);
  const [motivoNotas, setMotivoNotas] = useState("");
  const resolvido = sale.status === "fechada" || sale.status === "perdida";

  async function atualizar(patch: Partial<PackageSale>) {
    await salvar.mutateAsync({
      id: sale.id,
      patient_id: sale.patient_id,
      package_name: patch.package_name ?? packageName,
      ...patch,
    });
  }

  function aplicarPacote(name: string) {
    const pkg = packages.find((p) => p.name === name);
    setPackageName(name);
    if (pkg?.price_cents != null) setPrice((pkg.price_cents / 100).toFixed(2).replace(".", ","));
    if (pkg) {
      const parcelas = pkg.installments || 1;
      const valor = pkg.price_cents != null ? formatPrice(Math.round(pkg.price_cents / parcelas)) : "";
      setTerms(
        parcelas > 1 && valor
          ? `À vista com desconto ou em até ${parcelas}x de ${valor} no cartão.`
          : "Pagamento à vista (Pix, cartão ou transferência).",
      );
    }
  }

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-display text-base font-semibold text-primary">{patientName}</h2>
          <p className="text-xs text-muted-foreground">
            Aprovada em {formatDate(sale.sent_to_commercial_at ?? sale.created_at)}
          </p>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-xs ${meta.chip}`}>{meta.label}</span>
      </div>

      {resolvido ? (
        <div className="mt-3 space-y-1 text-sm">
          <p className="font-medium text-foreground">{sale.package_name}</p>
          {sale.status === "fechada" ? (
            <p className="text-status-ok">
              Fechada por {formatPrice(sale.closed_value_cents ?? sale.price_cents)}
            </p>
          ) : (
            <p className="text-status-late">
              Perdida — motivo: {sale.loss_reason ?? "não informado"}
              {sale.loss_notes ? ` · ${sale.loss_notes}` : ""}
            </p>
          )}
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label htmlFor={`pkg-${sale.id}`}>Plano do catálogo</Label>
              <select
                id={`pkg-${sale.id}`}
                className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                value={packages.some((p) => p.name === packageName) ? packageName : ""}
                onChange={(e) => aplicarPacote(e.target.value)}
              >
                <option value="">{packageName || "Escolher plano"}</option>
                {packages.map((p) => (
                  <option key={p.id} value={p.name}>
                    {p.name} — {formatPrice(p.price_cents)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <Label htmlFor={`preco-${sale.id}`}>Valor final (R$)</Label>
              <Input
                id={`preco-${sale.id}`}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="4.800,00"
                className="mt-1"
              />
            </div>
          </div>

          <div>
            <Label htmlFor={`cond-${sale.id}`}>Condições de pagamento</Label>
            <Textarea
              id={`cond-${sale.id}`}
              value={terms}
              onChange={(e) => setTerms(e.target.value)}
              rows={2}
              placeholder="Ex.: à vista no Pix com desconto ou em até 10x no cartão."
              className="mt-1"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={salvar.isPending}
              onClick={async () => {
                await atualizar({
                  package_name: packageName,
                  price_cents: parsePrice(price),
                  payment_terms: terms || null,
                });
                toast.success("Orçamento salvo.");
              }}
            >
              Salvar orçamento
            </Button>
            <Button
              size="sm"
              disabled={salvar.isPending || sale.status === "enviada"}
              onClick={async () => {
                await atualizar({
                  package_name: packageName,
                  price_cents: parsePrice(price),
                  payment_terms: terms || null,
                  status: "enviada",
                  sent_to_patient_at: new Date().toISOString(),
                });
                toast.success("Marcada como enviada ao paciente.");
              }}
            >
              <Send className="mr-1 size-4" />
              {sale.status === "enviada" ? "Já enviada" : "Marcar como enviada"}
            </Button>
          </div>

          <div className="rounded-lg border border-border/60 p-3">
            <p className="text-sm font-medium text-foreground">Resultado da negociação</p>

            <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <Label htmlFor={`fech-${sale.id}`}>Valor fechado (R$)</Label>
                <Input
                  id={`fech-${sale.id}`}
                  value={valorFechado}
                  onChange={(e) => setValorFechado(e.target.value)}
                  placeholder={price || "0,00"}
                  className="mt-1"
                />
              </div>
              <Button
                size="sm"
                disabled={salvar.isPending}
                onClick={async () => {
                  const cents = parsePrice(valorFechado) ?? parsePrice(price);
                  if (!cents) {
                    toast.error("Informe o valor fechado.");
                    return;
                  }
                  await atualizar({
                    package_name: packageName,
                    status: "fechada",
                    closed_value_cents: cents,
                    price_cents: parsePrice(price) ?? cents,
                    payment_terms: terms || null,
                    closed_at: new Date().toISOString(),
                  });
                  toast.success("Fechamento registrado.");
                }}
              >
                <CheckCircle2 className="mr-1 size-4" />
                Registrar fechamento
              </Button>
            </div>

            <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto] sm:items-end">
              <div>
                <Label htmlFor={`perda-${sale.id}`}>Motivo da perda</Label>
                <select
                  id={`perda-${sale.id}`}
                  className="mt-1 h-10 w-full rounded-md border border-input bg-background px-3 text-sm"
                  value={motivo}
                  onChange={(e) => setMotivo(e.target.value)}
                >
                  {LOSS_REASONS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
                <Input
                  value={motivoNotas}
                  onChange={(e) => setMotivoNotas(e.target.value)}
                  placeholder="Detalhe (opcional)"
                  className="mt-2"
                />
              </div>
              <Button
                size="sm"
                variant="outline"
                disabled={salvar.isPending}
                onClick={async () => {
                  if (!motivo) {
                    toast.error("Escolha o motivo da perda.");
                    return;
                  }
                  await atualizar({
                    package_name: packageName,
                    status: "perdida",
                    loss_reason: motivo,
                    loss_notes: motivoNotas || null,
                    payment_terms: terms || null,
                  });
                  toast.success("Perda registrada.");
                }}
              >
                <XCircle className="mr-1 size-4" />
                Registrar perda
              </Button>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}
