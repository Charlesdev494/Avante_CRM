CREATE TYPE public.crm_lead_status AS ENUM ('novo','em_contato','agendado','compareceu','procedimento_indicado','procedimento_fechado','perdido');

CREATE TABLE public.crm_leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  phone text,
  whatsapp text,
  unit_id uuid REFERENCES public.business_units(id),
  payer payer_kind NOT NULL DEFAULT 'particular',
  source lead_source NOT NULL DEFAULT 'outros',
  campaign text,
  utm_source text,
  utm_medium text,
  utm_campaign text,
  utm_content text,
  attendant_label text NOT NULL DEFAULT 'Aline',
  owner_label text,
  owner_id uuid REFERENCES public.profiles(id),
  status crm_lead_status NOT NULL DEFAULT 'novo',
  first_contact_at date NOT NULL DEFAULT CURRENT_DATE,
  scheduled_date date,
  unimed_slot_date date,
  transferred_from_unit_id uuid REFERENCES public.business_units(id),
  transferred_at timestamptz,
  attended boolean NOT NULL DEFAULT false,
  procedure_indicated boolean NOT NULL DEFAULT false,
  procedure_closed boolean NOT NULL DEFAULT false,
  procedure_revenue_cents bigint NOT NULL DEFAULT 0,
  patient_id uuid REFERENCES public.patients(id),
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_leads TO authenticated;
GRANT ALL ON public.crm_leads TO service_role;

ALTER TABLE public.crm_leads ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe autenticada ve leads" ON public.crm_leads FOR SELECT TO authenticated USING (true);
CREATE POLICY "Equipe autenticada cria leads" ON public.crm_leads FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "Equipe autenticada edita leads" ON public.crm_leads FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "Supervisores excluem leads" ON public.crm_leads FOR DELETE TO authenticated USING (public.is_supervisor(auth.uid()));

CREATE TRIGGER crm_leads_updated_at BEFORE UPDATE ON public.crm_leads
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX crm_leads_unit_idx ON public.crm_leads (unit_id, first_contact_at);
CREATE INDEX crm_leads_status_idx ON public.crm_leads (status);