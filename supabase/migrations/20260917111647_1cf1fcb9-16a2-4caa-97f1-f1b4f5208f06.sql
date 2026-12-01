ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS premium_wearable boolean NOT NULL DEFAULT false;
ALTER TABLE public.treatment_packages ADD COLUMN IF NOT EXISTS is_premium boolean NOT NULL DEFAULT false;

CREATE TABLE public.wearable_connections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  brand text NOT NULL,
  aggregator text,
  status text NOT NULL DEFAULT 'pendente',
  manual_only boolean NOT NULL DEFAULT false,
  external_user_id text,
  auth_url text,
  auth_expires_at timestamptz,
  last_sync_at timestamptz,
  last_error text,
  connected_at timestamptz,
  disconnected_at timestamptz,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wearable_connections TO authenticated;
GRANT ALL ON public.wearable_connections TO service_role;

ALTER TABLE public.wearable_connections ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinical readers can view wearable connections"
  ON public.wearable_connections FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE POLICY "Clinical readers can manage wearable connections"
  ON public.wearable_connections FOR ALL TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id))
  WITH CHECK (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE TRIGGER wearable_connections_updated_at
  BEFORE UPDATE ON public.wearable_connections
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX wearable_connections_patient_idx ON public.wearable_connections (patient_id, created_at DESC);

CREATE TABLE public.wearable_sleep_nights (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  connection_id uuid REFERENCES public.wearable_connections(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  night_date date NOT NULL,
  total_minutes integer,
  deep_minutes integer,
  light_minutes integer,
  rem_minutes integer,
  awake_minutes integer,
  latency_minutes integer,
  awakenings integer,
  avg_heart_rate integer,
  source text NOT NULL DEFAULT 'dispositivo',
  raw jsonb,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, night_date, source)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.wearable_sleep_nights TO authenticated;
GRANT ALL ON public.wearable_sleep_nights TO service_role;

ALTER TABLE public.wearable_sleep_nights ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Clinical readers can view wearable sleep"
  ON public.wearable_sleep_nights FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE POLICY "Clinical readers can manage wearable sleep"
  ON public.wearable_sleep_nights FOR ALL TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id))
  WITH CHECK (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE TRIGGER wearable_sleep_nights_updated_at
  BEFORE UPDATE ON public.wearable_sleep_nights
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE INDEX wearable_sleep_nights_patient_idx ON public.wearable_sleep_nights (patient_id, night_date DESC);