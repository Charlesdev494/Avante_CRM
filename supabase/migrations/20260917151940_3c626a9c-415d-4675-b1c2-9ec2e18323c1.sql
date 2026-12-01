ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS journey_token text,
  ADD COLUMN IF NOT EXISTS journey_started_at timestamptz,
  ADD COLUMN IF NOT EXISTS journey_paused boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS hipervigilante boolean NOT NULL DEFAULT false;

CREATE UNIQUE INDEX IF NOT EXISTS patients_journey_token_key ON public.patients (journey_token) WHERE journey_token IS NOT NULL;

CREATE TABLE public.journey_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  unit_id uuid REFERENCES public.business_units(id),
  cycle_no integer NOT NULL DEFAULT 1,
  due_on date NOT NULL DEFAULT CURRENT_DATE,
  status text NOT NULL DEFAULT 'pendente',
  answers jsonb NOT NULL DEFAULT '{}'::jsonb,
  answered_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX journey_checkins_patient_cycle_key ON public.journey_checkins (patient_id, cycle_no);
CREATE INDEX journey_checkins_patient_idx ON public.journey_checkins (patient_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journey_checkins TO authenticated;
GRANT ALL ON public.journey_checkins TO service_role;

ALTER TABLE public.journey_checkins ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe vê check-ins dos seus pacientes"
  ON public.journey_checkins FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

CREATE POLICY "Equipe registra check-ins dos seus pacientes"
  ON public.journey_checkins FOR INSERT TO authenticated
  WITH CHECK (public.can_access_patient(patient_id));

CREATE POLICY "Equipe atualiza check-ins dos seus pacientes"
  ON public.journey_checkins FOR UPDATE TO authenticated
  USING (public.can_access_patient(patient_id))
  WITH CHECK (public.can_access_patient(patient_id));

CREATE TRIGGER journey_checkins_set_updated_at
  BEFORE UPDATE ON public.journey_checkins
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.journey_checkin_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  checkin_id uuid NOT NULL REFERENCES public.journey_checkins(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  key text NOT NULL,
  label text NOT NULL,
  value numeric,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX journey_checkin_scores_checkin_idx ON public.journey_checkin_scores (checkin_id);
CREATE INDEX journey_checkin_scores_patient_idx ON public.journey_checkin_scores (patient_id, created_at DESC);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.journey_checkin_scores TO authenticated;
GRANT ALL ON public.journey_checkin_scores TO service_role;

ALTER TABLE public.journey_checkin_scores ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe vê notas dos check-ins"
  ON public.journey_checkin_scores FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

CREATE POLICY "Equipe registra notas dos check-ins"
  ON public.journey_checkin_scores FOR INSERT TO authenticated
  WITH CHECK (public.can_access_patient(patient_id));