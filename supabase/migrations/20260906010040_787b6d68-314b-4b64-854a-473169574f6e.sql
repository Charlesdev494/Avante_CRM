ALTER TABLE public.crm_leads
  ADD COLUMN IF NOT EXISTS owner_role text,
  ADD COLUMN IF NOT EXISTS handoff_at timestamptz,
  ADD COLUMN IF NOT EXISTS handoff_note text,
  ADD COLUMN IF NOT EXISTS is_demo boolean NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.crm_lead_handoffs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  from_label text,
  to_label text NOT NULL,
  to_role text NOT NULL,
  from_unit_id uuid REFERENCES public.business_units(id),
  to_unit_id uuid REFERENCES public.business_units(id),
  note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.crm_lead_handoffs TO authenticated;
GRANT ALL ON public.crm_lead_handoffs TO service_role;

ALTER TABLE public.crm_lead_handoffs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Handoffs visíveis por unidade" ON public.crm_lead_handoffs
  FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = lead_id AND public.can_access_unit(l.unit_id)));

CREATE POLICY "Registrar handoff na unidade" ON public.crm_lead_handoffs
  FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.crm_leads l WHERE l.id = lead_id AND public.can_access_unit(l.unit_id)));

CREATE INDEX IF NOT EXISTS crm_lead_handoffs_lead_idx ON public.crm_lead_handoffs(lead_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.crm_lead_consultation_rule()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.unit_id IS NOT NULL AND NEW.scheduled_date IS NOT NULL
     AND NEW.status IN ('novo','em_contato') THEN
    NEW.status := 'agendado';
  END IF;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS crm_leads_consultation_rule ON public.crm_leads;
CREATE TRIGGER crm_leads_consultation_rule
  BEFORE INSERT OR UPDATE ON public.crm_leads
  FOR EACH ROW EXECUTE FUNCTION public.crm_lead_consultation_rule();