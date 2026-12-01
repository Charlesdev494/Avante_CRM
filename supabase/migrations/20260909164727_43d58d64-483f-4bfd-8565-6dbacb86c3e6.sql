-- helper: quem enxerga dados comerciais
CREATE OR REPLACE FUNCTION public.is_commercial_reader(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.user_roles
    WHERE user_id = _user_id AND role IN ('comercial'::app_role, 'admin'::app_role, 'medico'::app_role)
  )
$$;

-- funil / canais de aquisicao
DROP POLICY IF EXISTS funnel_read ON public.funnel_entries;
DROP POLICY IF EXISTS funnel_insert ON public.funnel_entries;
DROP POLICY IF EXISTS funnel_update ON public.funnel_entries;
DROP POLICY IF EXISTS funnel_delete ON public.funnel_entries;

CREATE POLICY funnel_read ON public.funnel_entries FOR SELECT TO authenticated
  USING (public.is_commercial_reader(auth.uid()) AND public.can_access_unit(unit_id));
CREATE POLICY funnel_insert ON public.funnel_entries FOR INSERT TO authenticated
  WITH CHECK (public.is_commercial_reader(auth.uid()) AND public.can_access_unit(unit_id));
CREATE POLICY funnel_update ON public.funnel_entries FOR UPDATE TO authenticated
  USING (public.is_commercial_reader(auth.uid()) AND public.can_access_unit(unit_id))
  WITH CHECK (public.is_commercial_reader(auth.uid()) AND public.can_access_unit(unit_id));
CREATE POLICY funnel_delete ON public.funnel_entries FOR DELETE TO authenticated
  USING (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id));

-- custos: somente administrador
DROP POLICY IF EXISTS costs_read ON public.cost_items;
CREATE POLICY costs_read ON public.cost_items FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role) AND public.can_access_unit(unit_id));

-- log de acesso clinico
CREATE TABLE public.clinical_access_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  user_label text,
  patient_id uuid REFERENCES public.patients(id) ON DELETE SET NULL,
  patient_label text,
  resource text NOT NULL,
  context text,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.clinical_access_log TO authenticated;
GRANT ALL ON public.clinical_access_log TO service_role;
ALTER TABLE public.clinical_access_log ENABLE ROW LEVEL SECURITY;
CREATE POLICY cal_insert ON public.clinical_access_log FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid());
CREATE POLICY cal_select ON public.clinical_access_log FOR SELECT TO authenticated
  USING (public.is_supervisor(auth.uid()));
CREATE INDEX clinical_access_log_patient_idx ON public.clinical_access_log (patient_id, created_at DESC);
CREATE INDEX clinical_access_log_created_idx ON public.clinical_access_log (created_at DESC);

-- consentimento LGPD
CREATE TABLE public.patient_consents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  granted_on date NOT NULL DEFAULT CURRENT_DATE,
  method text NOT NULL,
  purposes text[] NOT NULL DEFAULT '{}',
  notes text,
  document_ref text,
  revoked_on date,
  revoke_reason text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.patient_consents TO authenticated;
GRANT ALL ON public.patient_consents TO service_role;
ALTER TABLE public.patient_consents ENABLE ROW LEVEL SECURITY;
CREATE POLICY consents_select ON public.patient_consents FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));
CREATE POLICY consents_insert ON public.patient_consents FOR INSERT TO authenticated
  WITH CHECK (public.can_access_patient(patient_id)
    AND (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(), 'secretaria'::app_role)));
CREATE POLICY consents_update ON public.patient_consents FOR UPDATE TO authenticated
  USING (public.can_access_patient(patient_id)
    AND (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(), 'secretaria'::app_role)))
  WITH CHECK (public.can_access_patient(patient_id)
    AND (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(), 'secretaria'::app_role)));
CREATE POLICY consents_delete ON public.patient_consents FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(), 'admin'::app_role));
CREATE INDEX patient_consents_patient_idx ON public.patient_consents (patient_id, granted_on DESC);
CREATE TRIGGER patient_consents_updated_at BEFORE UPDATE ON public.patient_consents
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();