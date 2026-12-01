-- 1. Unidades por usuário
CREATE TABLE IF NOT EXISTS public.user_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  unit_id uuid NOT NULL REFERENCES public.business_units(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, unit_id)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_units TO authenticated;
GRANT ALL ON public.user_units TO service_role;

ALTER TABLE public.user_units ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "user_units_select" ON public.user_units;
CREATE POLICY "user_units_select" ON public.user_units FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "user_units_write" ON public.user_units;
CREATE POLICY "user_units_write" ON public.user_units FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

-- 2. Coluna de unidade nos registros
ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS unit_id uuid REFERENCES public.business_units(id);
ALTER TABLE public.treatment_packages ADD COLUMN IF NOT EXISTS unit_id uuid REFERENCES public.business_units(id);
ALTER TABLE public.follow_ups ADD COLUMN IF NOT EXISTS unit_id uuid REFERENCES public.business_units(id);

CREATE INDEX IF NOT EXISTS patients_unit_idx ON public.patients(unit_id);
CREATE INDEX IF NOT EXISTS packages_unit_idx ON public.treatment_packages(unit_id);

-- 3. Funções de escopo
CREATE OR REPLACE FUNCTION public.user_is_unit_restricted(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_units WHERE user_id = _user_id);
$$;

CREATE OR REPLACE FUNCTION public.can_access_unit(_unit_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT NOT EXISTS (SELECT 1 FROM public.user_units WHERE user_id = auth.uid())
      OR (_unit_id IS NOT NULL AND EXISTS (
            SELECT 1 FROM public.user_units WHERE user_id = auth.uid() AND unit_id = _unit_id));
$$;

CREATE OR REPLACE FUNCTION public.can_access_patient(_patient_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.patients p
    WHERE p.id = _patient_id AND public.can_access_unit(p.unit_id)
  );
$$;

REVOKE ALL ON FUNCTION public.user_is_unit_restricted(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.can_access_unit(uuid) FROM anon;
REVOKE ALL ON FUNCTION public.can_access_patient(uuid) FROM anon;

-- 4. Políticas por unidade
DROP POLICY IF EXISTS patients_select ON public.patients;
CREATE POLICY patients_select ON public.patients FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));
DROP POLICY IF EXISTS patients_insert ON public.patients;
CREATE POLICY patients_insert ON public.patients FOR INSERT TO authenticated
  WITH CHECK ((public.has_role(auth.uid(),'secretaria') OR public.is_supervisor(auth.uid())) AND public.can_access_unit(unit_id));
DROP POLICY IF EXISTS patients_update ON public.patients;
CREATE POLICY patients_update ON public.patients FOR UPDATE TO authenticated
  USING ((public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'consultor') OR public.is_supervisor(auth.uid())) AND public.can_access_unit(unit_id))
  WITH CHECK ((public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'consultor') OR public.is_supervisor(auth.uid())) AND public.can_access_unit(unit_id));

DROP POLICY IF EXISTS tasks_select ON public.tasks;
CREATE POLICY tasks_select ON public.tasks FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

DROP POLICY IF EXISTS follow_ups_select ON public.follow_ups;
CREATE POLICY follow_ups_select ON public.follow_ups FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

DROP POLICY IF EXISTS questionnaires_select ON public.questionnaires;
CREATE POLICY questionnaires_select ON public.questionnaires FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

DROP POLICY IF EXISTS ft_select ON public.functional_tests;
CREATE POLICY ft_select ON public.functional_tests FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

DROP POLICY IF EXISTS ps_select ON public.package_sales;
CREATE POLICY ps_select ON public.package_sales FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

DROP POLICY IF EXISTS payments_select ON public.payments;
CREATE POLICY payments_select ON public.payments FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

DROP POLICY IF EXISTS "Equipe autenticada ve leads" ON public.crm_leads;
CREATE POLICY "Equipe autenticada ve leads" ON public.crm_leads FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));
DROP POLICY IF EXISTS "Equipe autenticada cria leads" ON public.crm_leads;
CREATE POLICY "Equipe autenticada cria leads" ON public.crm_leads FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit(unit_id));
DROP POLICY IF EXISTS "Equipe autenticada edita leads" ON public.crm_leads;
CREATE POLICY "Equipe autenticada edita leads" ON public.crm_leads FOR UPDATE TO authenticated
  USING (public.can_access_unit(unit_id)) WITH CHECK (public.can_access_unit(unit_id));

DROP POLICY IF EXISTS costs_read ON public.cost_items;
CREATE POLICY costs_read ON public.cost_items FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));
DROP POLICY IF EXISTS costs_write ON public.cost_items;
CREATE POLICY costs_write ON public.cost_items FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id))
  WITH CHECK (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id));

DROP POLICY IF EXISTS prices_read ON public.consultation_prices;
CREATE POLICY prices_read ON public.consultation_prices FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));
DROP POLICY IF EXISTS prices_write ON public.consultation_prices;
CREATE POLICY prices_write ON public.consultation_prices FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id))
  WITH CHECK (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id));

DROP POLICY IF EXISTS funnel_read ON public.funnel_entries;
CREATE POLICY funnel_read ON public.funnel_entries FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));
DROP POLICY IF EXISTS funnel_insert ON public.funnel_entries;
CREATE POLICY funnel_insert ON public.funnel_entries FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit(unit_id));
DROP POLICY IF EXISTS funnel_update ON public.funnel_entries;
CREATE POLICY funnel_update ON public.funnel_entries FOR UPDATE TO authenticated
  USING (public.can_access_unit(unit_id)) WITH CHECK (public.can_access_unit(unit_id));
DROP POLICY IF EXISTS funnel_delete ON public.funnel_entries;
CREATE POLICY funnel_delete ON public.funnel_entries FOR DELETE TO authenticated
  USING (public.can_access_unit(unit_id));

DROP POLICY IF EXISTS units_read ON public.business_units;
CREATE POLICY units_read ON public.business_units FOR SELECT TO authenticated
  USING (public.can_access_unit(id));