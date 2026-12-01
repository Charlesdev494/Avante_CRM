-- 1) Perfil da clínica por unidade (base das respostas da IARA)
CREATE TABLE public.clinic_profiles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid REFERENCES public.business_units(id) ON DELETE CASCADE UNIQUE,
  doctor_name text NOT NULL DEFAULT '',
  doctor_bio text NOT NULL DEFAULT '',
  clinic_values text NOT NULL DEFAULT '',
  address text,
  phone text,
  hours_note text,
  payer_note text,
  price_note text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinic_profiles TO authenticated;
GRANT ALL ON public.clinic_profiles TO service_role;

ALTER TABLE public.clinic_profiles ENABLE ROW LEVEL SECURITY;

CREATE POLICY cp_profile_select ON public.clinic_profiles
  FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));

CREATE POLICY cp_profile_write ON public.clinic_profiles
  FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id))
  WITH CHECK (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id));

CREATE TRIGGER clinic_profiles_updated_at
  BEFORE UPDATE ON public.clinic_profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2) Treinamento da IARA por unidade
ALTER TABLE public.iara_training
  ADD COLUMN IF NOT EXISTS unit_id uuid REFERENCES public.business_units(id) ON DELETE CASCADE;

DROP POLICY IF EXISTS "Equipe ve o treinamento da IARA" ON public.iara_training;
DROP POLICY IF EXISTS "Gestores gerenciam o treinamento da IARA" ON public.iara_training;

CREATE POLICY iara_training_select ON public.iara_training
  FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));

CREATE POLICY iara_training_write ON public.iara_training
  FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id))
  WITH CHECK (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id));

-- 3) Modelos de mensagem por unidade
ALTER TABLE public.message_templates
  ADD COLUMN IF NOT EXISTS unit_id uuid REFERENCES public.business_units(id) ON DELETE CASCADE;

DROP POLICY IF EXISTS mt_select ON public.message_templates;
DROP POLICY IF EXISTS mt_admin ON public.message_templates;

CREATE POLICY mt_select ON public.message_templates
  FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));

CREATE POLICY mt_write ON public.message_templates
  FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id))
  WITH CHECK (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id));

-- 4) Planos terapeuticos isolados por unidade
DROP POLICY IF EXISTS tp_select ON public.treatment_packages;
DROP POLICY IF EXISTS tp_admin ON public.treatment_packages;

CREATE POLICY tp_select ON public.treatment_packages
  FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));

CREATE POLICY tp_write ON public.treatment_packages
  FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id))
  WITH CHECK (public.is_supervisor(auth.uid()) AND public.can_access_unit(unit_id));