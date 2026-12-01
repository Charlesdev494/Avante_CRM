ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS headache_meds jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS headache_diary_time text NOT NULL DEFAULT '21:00',
  ADD COLUMN IF NOT EXISTS headache_diary_token uuid UNIQUE,
  ADD COLUMN IF NOT EXISTS headache_baseline_waived boolean NOT NULL DEFAULT false;

CREATE TABLE public.headache_diary_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  had_pain boolean NOT NULL,
  attacks jsonb NOT NULL DEFAULT '[]'::jsonb,
  source text NOT NULL DEFAULT 'paciente',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, entry_date)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.headache_diary_entries TO authenticated;
GRANT ALL ON public.headache_diary_entries TO service_role;
ALTER TABLE public.headache_diary_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "hde_read" ON public.headache_diary_entries FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));
CREATE POLICY "hde_write" ON public.headache_diary_entries FOR ALL TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id))
  WITH CHECK (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));
CREATE TRIGGER hde_updated BEFORE UPDATE ON public.headache_diary_entries FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.headache_procedures (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  location text NOT NULL DEFAULT 'consultorio' CHECK (location IN ('consultorio','hospital')),
  opme text,
  post_check jsonb NOT NULL DEFAULT '[]'::jsonb,
  pre_text text,
  post_text text,
  active boolean NOT NULL DEFAULT false,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.headache_procedures TO authenticated;
GRANT ALL ON public.headache_procedures TO service_role;
ALTER TABLE public.headache_procedures ENABLE ROW LEVEL SECURITY;
CREATE POLICY "hp_read" ON public.headache_procedures FOR SELECT TO authenticated USING (public.is_clinical_reader(auth.uid()));
CREATE POLICY "hp_write" ON public.headache_procedures FOR ALL TO authenticated USING (public.is_supervisor(auth.uid())) WITH CHECK (public.is_supervisor(auth.uid()));
CREATE TRIGGER hp_updated BEFORE UPDATE ON public.headache_procedures FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.headache_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  sessions jsonb NOT NULL DEFAULT '[]'::jsonb,
  therapies integer NOT NULL DEFAULT 0 CHECK (therapies >= 0),
  opme text,
  phenotypes text[] NOT NULL DEFAULT '{}',
  judge_after text NOT NULL DEFAULT '3 meses',
  active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.headache_packages TO authenticated;
GRANT ALL ON public.headache_packages TO service_role;
ALTER TABLE public.headache_packages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "hpk_read" ON public.headache_packages FOR SELECT TO authenticated USING (public.is_clinical_reader(auth.uid()));
CREATE POLICY "hpk_write" ON public.headache_packages FOR ALL TO authenticated USING (public.is_supervisor(auth.uid())) WITH CHECK (public.is_supervisor(auth.uid()));
CREATE TRIGGER hpk_updated BEFORE UPDATE ON public.headache_packages FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();