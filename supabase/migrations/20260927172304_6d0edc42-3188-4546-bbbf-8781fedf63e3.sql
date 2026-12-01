ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'atendimento';

CREATE OR REPLACE FUNCTION public.is_crm_only(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text='atendimento')
     AND NOT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text<>'atendimento');
$$;

CREATE OR REPLACE FUNCTION public.can_access_patient(_patient_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT public.is_crm_only(auth.uid()) AND EXISTS (
    SELECT 1 FROM public.patients p
    WHERE p.id = _patient_id AND public.can_access_unit(p.unit_id));
$$;

DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['patients','payments','package_sales','tasks','screening_links','stock_items','stock_movements','monthly_goals','funnel_entries'] LOOP
    EXECUTE format('CREATE POLICY "Atendimento CRM sem acesso" ON public.%I AS RESTRICTIVE FOR ALL TO authenticated USING (NOT public.is_crm_only(auth.uid())) WITH CHECK (NOT public.is_crm_only(auth.uid()))', t);
  END LOOP;
END $$;