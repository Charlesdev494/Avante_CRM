CREATE TABLE IF NOT EXISTS public.followup_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  reengage_days integer[] NOT NULL DEFAULT '{2,7,15,30}',
  nps_days integer NOT NULL DEFAULT 7,
  enabled boolean NOT NULL DEFAULT true,
  notes text,
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE ON public.followup_settings TO authenticated;
GRANT ALL ON public.followup_settings TO service_role;

ALTER TABLE public.followup_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "followup_settings_read" ON public.followup_settings
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "followup_settings_write" ON public.followup_settings
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER followup_settings_updated_at
  BEFORE UPDATE ON public.followup_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.followup_settings (reengage_days, nps_days) VALUES ('{2,7,15,30}', 7);

ALTER TABLE public.follow_ups
  ADD COLUMN IF NOT EXISTS kind text NOT NULL DEFAULT 'manual',
  ADD COLUMN IF NOT EXISTS sale_id uuid REFERENCES public.package_sales(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS step_day integer,
  ADD COLUMN IF NOT EXISTS outcome text,
  ADD COLUMN IF NOT EXISTS outcome_at timestamptz,
  ADD COLUMN IF NOT EXISTS outcome_notes text;

CREATE UNIQUE INDEX IF NOT EXISTS follow_ups_auto_step_uidx
  ON public.follow_ups (sale_id, kind, step_day)
  WHERE sale_id IS NOT NULL AND step_day IS NOT NULL;

CREATE POLICY "follow_ups_outcome_update" ON public.follow_ups
  FOR UPDATE TO authenticated
  USING (true) WITH CHECK (true);