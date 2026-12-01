import { useMemo, useState } from "react";
import { Target } from "lucide-react";
import {
  useBusinessUnits,
  useMonthlyGoals,
  usePackageSales,
  usePatients,
  useSaveMonthlyGoal,
} from "@/lib/data";
import { formatPrice } from "@/lib/packages";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";

const MONTH_LABEL = new Intl.DateTimeFormat("pt-BR", { month: "long", year: "numeric" });

function monthKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-01`;
}

function nextMonths(count: number) {
  const base = new Date();
  base.setDate(1);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(base.getFullYear(), base.getMonth() + i, 1);
    return { key: monthKey(d), label: MONTH_LABEL.format(d) };
  });
}

interface Draft {
  consult_goal: number;
  indication_rate: number;
  min_conversion: number;
  ideal_conversion: number;
  revenue_goal_cents: number;
}

const EMPTY: Draft = {
  consult_goal: 60,
  indication_rate: 0.5,
  min_conversion: 0.4,
  ideal_conversion: 0.5,
  revenue_goal_cents: 0,
};

export function MonthlyGoalPanel() {
  const { data: units = [] } = useBusinessUnits();
  const { data: goals = [] } = useMonthlyGoals();
  const { data: patients = [] } = usePatients();
  const { data: sales = [] } = usePackageSales();
  const saveGoal = useSaveMonthlyGoal();

  const months = useMemo(() => nextMonths(4), []);
  const [unitId, setUnitId] = useState<string>("");
  const [month, setMonth] = useState<string>(months[0]!.key);
  const [draft, setDraft] = useState<Draft | null>(null);

  const activeUnit = unitId || units[0]?.id || "";
  const goal =
    goals.find((g) => g.unit_id === activeUnit && g.month.slice(0, 10) === month) ?? null;
  const values: Draft = draft ?? {
    consult_goal: goal?.consult_goal ?? EMPTY.consult_goal,
    indication_rate: goal?.indication_rate ?? EMPTY.indication_rate,
    min_conversion: goal?.min_conversion ?? EMPTY.min_conversion,
    ideal_conversion: goal?.ideal_conversion ?? EMPTY.ideal_conversion,
    revenue_goal_cents: goal?.revenue_goal_cents ?? EMPTY.revenue_goal_cents,
  };

  const inMonth = (date: string) => date.slice(0, 7) === month.slice(0, 7);
  const monthPatients = patients.filter(
    (p) => inMonth(p.consult_date) && (!activeUnit || p.unit_id === activeUnit),
  );
  const patientIds = new Set(monthPatients.map((p) => p.id));
  const consults = monthPatients.length;
  const indications = monthPatients.filter((p) => p.procedure_suggested === true).length;
  const monthSales = sales.filter((s) => patientIds.has(s.patient_id));
  const closed = new Set(
    monthSales.filter((s) => s.status === "aceito").map((s) => s.patient_id),
  ).size;
  const revenue = monthSales
    .filter((s) => s.status === "aceito")
    .reduce((sum, s) => sum + (s.price_cents ?? 0), 0);

  const targetIndications = Math.round(values.consult_goal * values.indication_rate);
  const targetMin = Math.round(targetIndications * values.min_conversion);
  const targetIdeal = Math.round(targetIndications * values.ideal_conversion);

  const set = (patch: Partial<Draft>) => setDraft({ ...values, ...patch });

  const submit = async () => {
    if (!activeUnit) {
      toast.error("Cadastre uma unidade primeiro.");
      return;
    }
    await saveGoal.mutateAsync({
      unit_id: activeUnit,
      month,
      ...values,
      notes: null,
    });
    setDraft(null);
    toast.success("Meta salva.");
  };

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-3">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-primary">
          <Target className="size-5" /> Metas do mês
        </h2>
        <div className="ml-auto flex flex-wrap gap-2">
          <Select
            value={activeUnit}
            onValueChange={(v) => {
              setUnitId(v);
              setDraft(null);
            }}
          >
            <SelectTrigger className="w-44"><SelectValue placeholder="Unidade" /></SelectTrigger>
            <SelectContent>
              {units.map((u) => (
                <SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select
            value={month}
            onValueChange={(v) => {
              setMonth(v);
              setDraft(null);
            }}
          >
            <SelectTrigger className="w-48"><SelectValue /></SelectTrigger>
            <SelectContent>
              {months.map((m) => (
                <SelectItem key={m.key} value={m.key}>{m.label}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <GoalCard
          title="Consultas"
          done={consults}
          target={values.consult_goal}
          hint="pacientes atendidos no mês"
        />
        <GoalCard
          title="Indicações de procedimento"
          done={indications}
          target={targetIndications}
          hint={`${Math.round(values.indication_rate * 100)}% das consultas`}
        />
        <GoalCard
          title="Pacotes fechados (mínimo)"
          done={closed}
          target={targetMin}
          hint={`${Math.round(values.min_conversion * 100)}% das indicações`}
        />
        <GoalCard
          title="Pacotes fechados (ideal)"
          done={closed}
          target={targetIdeal}
          hint={`${Math.round(values.ideal_conversion * 100)}% das indicações`}
        />
      </div>

      <p className="mt-3 text-sm text-muted-foreground">
        Faturamento em pacotes aceitos no mês: {formatPrice(revenue)}
        {values.revenue_goal_cents ? ` de ${formatPrice(values.revenue_goal_cents)}` : ""}
      </p>

      <div className="mt-4 grid gap-3 border-t border-border pt-4 sm:grid-cols-2 lg:grid-cols-5">
        <Field label="Consultas no mês">
          <Input
            type="number"
            value={values.consult_goal}
            onChange={(e) => set({ consult_goal: Number(e.target.value) })}
          />
        </Field>
        <Field label="% com indicação">
          <Input
            type="number"
            value={Math.round(values.indication_rate * 100)}
            onChange={(e) => set({ indication_rate: Number(e.target.value) / 100 })}
          />
        </Field>
        <Field label="% conversão mínima">
          <Input
            type="number"
            value={Math.round(values.min_conversion * 100)}
            onChange={(e) => set({ min_conversion: Number(e.target.value) / 100 })}
          />
        </Field>
        <Field label="% conversão ideal">
          <Input
            type="number"
            value={Math.round(values.ideal_conversion * 100)}
            onChange={(e) => set({ ideal_conversion: Number(e.target.value) / 100 })}
          />
        </Field>
        <Field label="Meta de faturamento (R$)">
          <Input
            type="number"
            value={Math.round(values.revenue_goal_cents / 100)}
            onChange={(e) => set({ revenue_goal_cents: Number(e.target.value) * 100 })}
          />
        </Field>
      </div>

      <div className="mt-3 flex justify-end">
        <Button onClick={submit} disabled={saveGoal.isPending}>
          Salvar meta deste mês
        </Button>
      </div>
    </section>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <Label className="text-xs text-muted-foreground">{label}</Label>
      {children}
    </div>
  );
}

function GoalCard({
  title,
  done,
  target,
  hint,
}: {
  title: string;
  done: number;
  target: number;
  hint: string;
}) {
  const pct = target ? Math.min(100, Math.round((done / target) * 100)) : 0;
  const tone =
    pct >= 100 ? "bg-status-ok" : pct >= 60 ? "bg-status-soon" : "bg-status-late";
  return (
    <div className="rounded-xl border border-border bg-background p-3">
      <p className="text-xs font-medium text-muted-foreground">{title}</p>
      <p className="mt-1 font-display text-2xl font-bold text-primary">
        {done}
        <span className="text-base font-medium text-muted-foreground"> / {target}</span>
      </p>
      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-muted">
        <div className={`h-full ${tone}`} style={{ width: `${pct}%` }} />
      </div>
      <p className="mt-1 text-[11px] text-muted-foreground">{hint} · {pct}%</p>
    </div>
  );
}
