
-- 1) quem pode ler dados clínicos
CREATE OR REPLACE FUNCTION public.is_clinical_reader(_user_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id
      AND role IN ('medico'::app_role, 'admin'::app_role, 'enfermeira'::app_role)
  )
$$;

DROP POLICY IF EXISTS "questionnaires_select" ON public.questionnaires;
CREATE POLICY "questionnaires_select" ON public.questionnaires
  FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

DROP POLICY IF EXISTS "ft_select" ON public.functional_tests;
CREATE POLICY "ft_select" ON public.functional_tests
  FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

DROP POLICY IF EXISTS "ps_select" ON public.package_sales;
CREATE POLICY "ps_select" ON public.package_sales
  FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

-- 2) visão comercial das propostas (sem dados clínicos, só aprovadas)
CREATE OR REPLACE VIEW public.package_sales_commercial
WITH (security_invoker = on) AS
  SELECT id, patient_id, package_id, package_name, seller_id, seller_label,
         status, price_cents, objection, follow_up_date, closed_at,
         doctor_approved, sent_to_commercial_at, created_at, updated_at
  FROM public.package_sales
  WHERE doctor_approved = true;

GRANT SELECT ON public.package_sales_commercial TO authenticated;

CREATE POLICY "ps_select_commercial" ON public.package_sales
  FOR SELECT TO authenticated
  USING (doctor_approved = true AND public.can_access_patient(patient_id));

-- 3) histórico de etapas do lead
CREATE TABLE public.crm_lead_stage_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lead_id uuid NOT NULL REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  unit_id uuid REFERENCES public.business_units(id),
  from_status crm_lead_status,
  to_status crm_lead_status NOT NULL,
  changed_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX crm_lead_stage_events_lead_idx ON public.crm_lead_stage_events (lead_id, created_at);

GRANT SELECT, INSERT ON public.crm_lead_stage_events TO authenticated;
GRANT ALL ON public.crm_lead_stage_events TO service_role;

ALTER TABLE public.crm_lead_stage_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "stage_events_select" ON public.crm_lead_stage_events
  FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));

CREATE POLICY "stage_events_insert" ON public.crm_lead_stage_events
  FOR INSERT TO authenticated
  WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.record_lead_stage_event()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    INSERT INTO public.crm_lead_stage_events (lead_id, unit_id, from_status, to_status, changed_by)
    VALUES (NEW.id, NEW.unit_id, NULL, NEW.status, auth.uid());
  ELSIF NEW.status IS DISTINCT FROM OLD.status THEN
    INSERT INTO public.crm_lead_stage_events (lead_id, unit_id, from_status, to_status, changed_by)
    VALUES (NEW.id, NEW.unit_id, OLD.status, NEW.status, auth.uid());
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER crm_leads_stage_events
AFTER INSERT OR UPDATE OF status ON public.crm_leads
FOR EACH ROW EXECUTE FUNCTION public.record_lead_stage_event();

-- ponto de partida com o estado atual dos leads
INSERT INTO public.crm_lead_stage_events (lead_id, unit_id, from_status, to_status, changed_by, created_at)
SELECT id, unit_id, NULL, status, created_by, COALESCE(updated_at, created_at)
FROM public.crm_leads;
