ALTER TABLE public.questionnaires
  ADD COLUMN IF NOT EXISTS frequency text,
  ADD COLUMN IF NOT EXISTS pgic_score integer;

CREATE TABLE public.psfs_activities (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  questionnaire_id uuid NOT NULL REFERENCES public.questionnaires(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  position integer NOT NULL,
  activity text NOT NULL DEFAULT '',
  score integer,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now(),
  UNIQUE (questionnaire_id, position)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.psfs_activities TO authenticated;
GRANT ALL ON public.psfs_activities TO service_role;

ALTER TABLE public.psfs_activities ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe clinica le atividades PSFS"
  ON public.psfs_activities FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE POLICY "Equipe clinica gerencia atividades PSFS"
  ON public.psfs_activities FOR ALL TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id))
  WITH CHECK (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE INDEX idx_psfs_activities_patient ON public.psfs_activities (patient_id, created_at DESC);

CREATE TRIGGER set_psfs_activities_updated_at
  BEFORE UPDATE ON public.psfs_activities
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();