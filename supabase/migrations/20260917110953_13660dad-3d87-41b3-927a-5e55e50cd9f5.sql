ALTER TABLE public.questionnaires
  ADD COLUMN IF NOT EXISTS panel text NOT NULL DEFAULT 'geral';

UPDATE public.questionnaires SET panel = 'sono' WHERE name ILIKE 'ISI%';

CREATE TABLE public.sleep_diary_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  questionnaire_id uuid NOT NULL REFERENCES public.questionnaires(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  entry_date date NOT NULL,
  bed_time time,
  sleep_time time,
  wake_time time,
  awakenings integer,
  quality integer,
  notes text,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (questionnaire_id, entry_date)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.sleep_diary_entries TO authenticated;
GRANT ALL ON public.sleep_diary_entries TO service_role;

ALTER TABLE public.sleep_diary_entries ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinical readers can view sleep diary"
  ON public.sleep_diary_entries FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE POLICY "Clinical readers can manage sleep diary"
  ON public.sleep_diary_entries FOR ALL TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id))
  WITH CHECK (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE TRIGGER sleep_diary_entries_updated_at
  BEFORE UPDATE ON public.sleep_diary_entries
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX sleep_diary_entries_patient_idx ON public.sleep_diary_entries (patient_id, entry_date DESC);