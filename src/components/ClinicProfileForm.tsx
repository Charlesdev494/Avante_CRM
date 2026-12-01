import { useEffect, useState } from "react";
import { Building2 } from "lucide-react";
import { toast } from "sonner";
import { useClinicProfiles, useSaveClinicProfile, type ClinicProfile } from "@/lib/data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Draft = {
  doctor_name: string;
  doctor_bio: string;
  clinic_values: string;
  address: string;
  phone: string;
  hours_note: string;
  payer_note: string;
  price_note: string;
};

const EMPTY: Draft = {
  doctor_name: "",
  doctor_bio: "",
  clinic_values: "",
  address: "",
  phone: "",
  hours_note: "",
  payer_note: "",
  price_note: "",
};

function toDraft(p: ClinicProfile | undefined): Draft {
  if (!p) return EMPTY;
  return {
    doctor_name: p.doctor_name ?? "",
    doctor_bio: p.doctor_bio ?? "",
    clinic_values: p.clinic_values ?? "",
    address: p.address ?? "",
    phone: p.phone ?? "",
    hours_note: p.hours_note ?? "",
    payer_note: p.payer_note ?? "",
    price_note: p.price_note ?? "",
  };
}

/**
 * Cadastro das informações da clínica de uma unidade. Cada médico preenche as
 * suas; a IARA responde apenas com o que estiver aqui, por unidade.
 */
export function ClinicProfileForm({ unitId }: { unitId: string | null }) {
  const { data: profiles = [] } = useClinicProfiles();
  const save = useSaveClinicProfile();
  const current = profiles.find((p) => (p.unit_id ?? null) === unitId);
  const [draft, setDraft] = useState<Draft>(toDraft(current));
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setDraft(toDraft(current));
  }, [current?.id, unitId]); // eslint-disable-line react-hooks/exhaustive-deps

  const set = (key: keyof Draft) => (value: string) => setDraft((d) => ({ ...d, [key]: value }));

  async function submit() {
    setSaving(true);
    try {
      await save.mutateAsync({
        ...(current ? { id: current.id } : { unit_id: unitId }),
        doctor_name: draft.doctor_name.trim(),
        doctor_bio: draft.doctor_bio.trim(),
        clinic_values: draft.clinic_values.trim(),
        address: draft.address.trim() || null,
        phone: draft.phone.trim() || null,
        hours_note: draft.hours_note.trim() || null,
        payer_note: draft.payer_note.trim() || null,
        price_note: draft.price_note.trim() || null,
      });
      toast.success("Informações da clínica salvas");
    } catch (err) {
      toast.error("Não foi possível salvar", {
        description: err instanceof Error ? err.message : undefined,
      });
    } finally {
      setSaving(false);
    }
  }

  return (
    <article className="rounded-xl border border-border bg-card p-4">
      <header className="flex flex-wrap items-center gap-2">
        <Building2 className="size-4 text-primary" />
        <h2 className="text-sm font-semibold text-primary">Informações desta clínica</h2>
        <span className="text-xs text-muted-foreground">
          A IARA responde somente com o que estiver preenchido aqui, para esta unidade.
        </span>
      </header>

      <div className="mt-3 grid gap-3 sm:grid-cols-2">
        <Field label="Nome do médico responsável">
          <Input value={draft.doctor_name} onChange={(e) => set("doctor_name")(e.target.value)} />
        </Field>
        <Field label="Telefone de contato">
          <Input value={draft.phone} onChange={(e) => set("phone")(e.target.value)} />
        </Field>
        <Field label="Endereço">
          <Input value={draft.address} onChange={(e) => set("address")(e.target.value)} />
        </Field>
        <Field label="Horários de atendimento humano">
          <Input value={draft.hours_note} onChange={(e) => set("hours_note")(e.target.value)} />
        </Field>
        <Field label="Convênios aceitos nesta unidade">
          <Input value={draft.payer_note} onChange={(e) => set("payer_note")(e.target.value)} />
        </Field>
        <Field label="Valores de consulta desta unidade">
          <Input value={draft.price_note} onChange={(e) => set("price_note")(e.target.value)} />
        </Field>
      </div>

      <div className="mt-3 grid gap-3">
        <Field label="Apresentação do médico (formação, títulos, experiência)">
          <textarea
            rows={4}
            value={draft.doctor_bio}
            onChange={(e) => set("doctor_bio")(e.target.value)}
            className="w-full rounded-lg border border-border bg-background p-3 text-sm"
          />
        </Field>
        <Field label="Valores e jeito de atender desta clínica">
          <textarea
            rows={4}
            value={draft.clinic_values}
            onChange={(e) => set("clinic_values")(e.target.value)}
            className="w-full rounded-lg border border-border bg-background p-3 text-sm"
          />
        </Field>
      </div>

      <Button className="mt-3" size="sm" disabled={saving} onClick={() => void submit()}>
        {saving ? "Salvando..." : "Salvar informações"}
      </Button>
    </article>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block text-xs font-medium text-muted-foreground">
      <span className="mb-1 block">{label}</span>
      {children}
    </label>
  );
}
