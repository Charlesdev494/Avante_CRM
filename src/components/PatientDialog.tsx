import { useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { z } from "zod";
import { toast } from "sonner";
import { useSavePatient,
  useBusinessUnits, useTeam, type Patient } from "@/lib/data";
import {
  OPERATIONAL_SUMMARY_MAX,
  PATIENT_SOURCES,
  PATIENT_STAGES,
  PAYMENT_TYPES,
  type PatientSource,
  type PatientStage,
  type PaymentType,
} from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Dialog,
  DialogContent,
  DialogDescription,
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

const NONE = "__none__";

const schema = z.object({
  full_name: z.string().trim().min(3, "Informe o nome completo").max(120),
  whatsapp: z
    .string()
    .trim()
    .min(8, "Informe o WhatsApp")
    .max(20)
    .regex(/^[0-9()+\-\s]+$/, "WhatsApp deve conter apenas números e símbolos de telefone"),
  consult_date: z.string().min(1, "Informe a data da consulta"),
  unit_id: z.string().min(1, "Informe a unidade de atendimento"),
  doctor_name: z.string().trim().min(2, "Informe o médico responsável").max(120),
  owner_id: z.string().min(1, "Informe o responsável atual pela jornada"),
  next_step: z.string().trim().min(3, "Informe o próximo passo").max(300),
  next_step_due: z.string().min(1, "Informe o prazo do próximo passo"),
  alt_phone: z.string().trim().max(20).optional(),
  email: z.union([z.literal(""), z.string().trim().email("E-mail inválido").max(255)]),
  birth_date: z.string().optional(),
  city: z.string().trim().max(120).optional(),
  external_record_id: z.string().trim().max(60).optional(),
  main_goal: z.string().trim().max(300).optional(),
  operational_summary: z
    .string()
    .trim()
    .max(OPERATIONAL_SUMMARY_MAX, `Máximo de ${OPERATIONAL_SUMMARY_MAX} caracteres`)
    .optional(),
});

export type PatientFormState = FormState;

type FormState = {
  full_name: string;
  whatsapp: string;
  consult_date: string;
  unit_id: string;
  doctor_name: string;
  owner_id: string;
  next_step: string;
  next_step_due: string;
  alt_phone: string;
  email: string;
  birth_date: string;
  city: string;
  source: PatientSource | "";
  payment_type: PaymentType | "";
  external_record_id: string;
  main_goal: string;
  operational_summary: string;
  stage: PatientStage;
};

function initialState(patient?: Patient, prefill?: Partial<FormState>): FormState {
  return {
    ...baseState(patient),
    ...(prefill ?? {}),
  };
}

function baseState(patient?: Patient): FormState {
  return {
    full_name: patient?.full_name ?? "",
    whatsapp: patient?.whatsapp ?? patient?.phone ?? "",
    consult_date: patient?.consult_date ?? new Date().toISOString().slice(0, 10),
    unit_id: patient?.unit_id ?? "",
    doctor_name: patient?.doctor_name ?? "",
    owner_id: patient?.owner_id ?? "",
    next_step: patient?.next_step ?? "",
    next_step_due: patient?.next_step_due ?? "",
    alt_phone: patient?.alt_phone ?? "",
    email: patient?.email ?? "",
    birth_date: patient?.birth_date ?? "",
    city: patient?.city ?? "",
    source: patient?.source ?? "",
    payment_type: patient?.payment_type ?? "",
    external_record_id: patient?.external_record_id ?? "",
    main_goal: patient?.main_goal ?? "",
    operational_summary: patient?.operational_summary ?? "",
    stage: patient?.stage ?? "pos_consulta",
  };
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patient?: Patient;
  /** Valores iniciais para um cadastro novo (ex.: vindos de um lead). */
  prefill?: Partial<FormState>;
  /** Chamado com o ID do paciente depois de salvar. */
  onSaved?: (id: string) => void | Promise<void>;
}

export function PatientDialog({ open, onOpenChange, patient, prefill, onSaved }: Props) {
  const savePatient = useSavePatient();
  const { data: team = [] } = useTeam();
  const { data: units = [] } = useBusinessUnits();
  const navigate = useNavigate();
  const [form, setForm] = useState<FormState>(() => initialState(patient, prefill));
  const [errors, setErrors] = useState<Record<string, string>>({});

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((f) => ({ ...f, [key]: value }));

  async function save(openCommand: boolean) {
    const parsed = schema.safeParse(form);
    if (!parsed.success) {
      const map: Record<string, string> = {};
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        if (!map[key]) map[key] = issue.message;
      }
      setErrors(map);
      toast.error("Nenhum paciente ativo pode ser salvo sem próximo passo, responsável e prazo.");
      return;
    }
    setErrors({});
    const v = parsed.data;
    try {
      const id = await savePatient.mutateAsync({
        ...(patient ? { id: patient.id } : {}),
        full_name: v.full_name,
        whatsapp: v.whatsapp,
        phone: v.whatsapp,
        consult_date: v.consult_date,
        unit_id: v.unit_id,
        doctor_name: v.doctor_name,
        owner_id: v.owner_id,
        next_step: v.next_step,
        next_step_due: v.next_step_due,
        alt_phone: v.alt_phone || null,
        email: v.email || null,
        birth_date: v.birth_date || null,
        city: v.city || null,
        source: form.source || null,
        payment_type: form.payment_type || null,
        external_record_id: v.external_record_id || null,
        main_goal: v.main_goal || null,
        operational_summary: v.operational_summary || null,
        stage: form.stage,
      });
      if (onSaved) await onSaved(id);
      toast.success(patient ? "Paciente atualizado" : "Paciente cadastrado");
      onOpenChange(false);
      if (!patient) setForm(initialState());
      if (openCommand) navigate({ to: "/comando/$id", params: { id } });
    } catch (err) {
      toast.error("Não foi possível salvar", {
        description: err instanceof Error ? err.message : undefined,
      });
    }
  }

  const err = (key: keyof FormState) =>
    errors[key] ? <p className="text-xs font-medium text-status-late">{errors[key]}</p> : null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle className="font-display text-primary">
            {patient ? "Editar paciente" : "Cadastro rápido do paciente"}
          </DialogTitle>
          <DialogDescription>
            A consulta acontece em outro sistema. Registre apenas o necessário para conduzir a
            jornada operacional.
          </DialogDescription>
        </DialogHeader>

        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            void save(false);
          }}
        >
          <section className="space-y-4">
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-primary">
              Obrigatórios
            </h3>
            <div className="space-y-2">
              <Label htmlFor="full_name">Nome completo *</Label>
              <Input
                id="full_name"
                maxLength={120}
                value={form.full_name}
                onChange={(e) => set("full_name", e.target.value)}
              />
              {err("full_name")}
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="whatsapp">WhatsApp *</Label>
                <Input
                  id="whatsapp"
                  inputMode="tel"
                  maxLength={20}
                  placeholder="(71) 90000-0000"
                  value={form.whatsapp}
                  onChange={(e) => set("whatsapp", e.target.value)}
                />
                {err("whatsapp")}
              </div>
              <div className="space-y-2">
                <Label htmlFor="consult_date">Data da consulta *</Label>
                <Input
                  id="consult_date"
                  type="date"
                  value={form.consult_date}
                  onChange={(e) => set("consult_date", e.target.value)}
                />
                {err("consult_date")}
              </div>
              <div className="space-y-2">
                <Label>Unidade de atendimento *</Label>
                <Select value={form.unit_id} onValueChange={(v) => set("unit_id", v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Selecione a unidade" />
                  </SelectTrigger>
                  <SelectContent>
                    {units
                      .filter((u) => u.active)
                      .map((u) => (
                        <SelectItem key={u.id} value={u.id}>
                          {u.name}
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
                {err("unit_id")}
              </div>
              <div className="space-y-2">
                <Label htmlFor="doctor_name">Médico responsável *</Label>
                <Input
                  id="doctor_name"
                  maxLength={120}
                  value={form.doctor_name}
                  onChange={(e) => set("doctor_name", e.target.value)}
                />
                {err("doctor_name")}
              </div>
              <div className="space-y-2">
                <Label>Responsável atual pela jornada *</Label>
                <Select value={form.owner_id} onValueChange={(v) => set("owner_id", v)}>
                  <SelectTrigger>
                    <SelectValue placeholder="Escolher da equipe" />
                  </SelectTrigger>
                  <SelectContent>
                    {team.map((m) => (
                      <SelectItem key={m.id} value={m.id}>
                        {m.full_name || "Sem nome"}
                        {m.job_title ? ` · ${m.job_title}` : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {err("owner_id")}
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_200px]">
              <div className="space-y-2">
                <Label htmlFor="next_step">Próximo passo *</Label>
                <Input
                  id="next_step"
                  maxLength={300}
                  placeholder="Ex.: Agendar ressonância lombar"
                  value={form.next_step}
                  onChange={(e) => set("next_step", e.target.value)}
                />
                {err("next_step")}
              </div>
              <div className="space-y-2">
                <Label htmlFor="next_step_due">Prazo do próximo passo *</Label>
                <Input
                  id="next_step_due"
                  type="date"
                  value={form.next_step_due}
                  onChange={(e) => set("next_step_due", e.target.value)}
                />
                {err("next_step_due")}
              </div>
            </div>
          </section>

          <section className="space-y-4 border-t border-border pt-4">
            <h3 className="font-display text-sm font-bold uppercase tracking-wide text-primary">
              Opcionais
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="alt_phone">Telefone alternativo</Label>
                <Input
                  id="alt_phone"
                  inputMode="tel"
                  maxLength={20}
                  value={form.alt_phone}
                  onChange={(e) => set("alt_phone", e.target.value)}
                />
                {err("alt_phone")}
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">E-mail</Label>
                <Input
                  id="email"
                  type="email"
                  maxLength={255}
                  value={form.email}
                  onChange={(e) => set("email", e.target.value)}
                />
                {err("email")}
              </div>
              <div className="space-y-2">
                <Label htmlFor="birth_date">Data de nascimento</Label>
                <Input
                  id="birth_date"
                  type="date"
                  value={form.birth_date}
                  onChange={(e) => set("birth_date", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="city">Cidade</Label>
                <Input
                  id="city"
                  maxLength={120}
                  value={form.city}
                  onChange={(e) => set("city", e.target.value)}
                />
              </div>
              <div className="space-y-2">
                <Label>Origem do paciente</Label>
                <Select
                  value={form.source || NONE}
                  onValueChange={(v) => set("source", v === NONE ? "" : (v as PatientSource))}
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Não informado</SelectItem>
                    {PATIENT_SOURCES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label>Convênio ou particular</Label>
                <Select
                  value={form.payment_type || NONE}
                  onValueChange={(v) =>
                    set("payment_type", v === NONE ? "" : (v as PaymentType))
                  }
                >
                  <SelectTrigger>
                    <SelectValue placeholder="Selecionar" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value={NONE}>Não informado</SelectItem>
                    {PAYMENT_TYPES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="external_record_id">Identificador no prontuário externo</Label>
                <Input
                  id="external_record_id"
                  maxLength={60}
                  value={form.external_record_id}
                  onChange={(e) => set("external_record_id", e.target.value)}
                />
                {err("external_record_id")}
              </div>
              <div className="space-y-2">
                <Label>Etapa do tratamento</Label>
                <Select value={form.stage} onValueChange={(v) => set("stage", v as PatientStage)}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {PATIENT_STAGES.map((s) => (
                      <SelectItem key={s.value} value={s.value}>
                        {s.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="main_goal">Objetivo principal informado pelo paciente</Label>
              <Input
                id="main_goal"
                maxLength={300}
                placeholder="Ex.: Voltar a caminhar sem dor"
                value={form.main_goal}
                onChange={(e) => set("main_goal", e.target.value)}
              />
              {err("main_goal")}
            </div>
            <div className="space-y-2">
              <Label htmlFor="operational_summary">Resumo operacional pós-consulta</Label>
              <Textarea
                id="operational_summary"
                rows={3}
                maxLength={OPERATIONAL_SUMMARY_MAX}
                placeholder="Ex.: Paciente precisa realizar ressonância lombar, aplicar Oswestry e receber encaminhamento para fisioterapia."
                value={form.operational_summary}
                onChange={(e) => set("operational_summary", e.target.value)}
              />
              <p className="text-right text-xs text-muted-foreground">
                {form.operational_summary.length}/{OPERATIONAL_SUMMARY_MAX}
              </p>
              {err("operational_summary")}
            </div>
          </section>

          <div className="flex flex-col gap-2 border-t border-border pt-4 sm:flex-row sm:justify-end">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="outline" disabled={savePatient.isPending}>
              Salvar paciente
            </Button>
            <Button type="button" disabled={savePatient.isPending} onClick={() => void save(true)}>
              Salvar e abrir tela de comando
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
