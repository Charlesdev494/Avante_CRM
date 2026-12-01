CREATE TABLE public.diagnosis_maps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  aliases text[] NOT NULL DEFAULT '{}',
  questionnaires text[] NOT NULL DEFAULT '{}',
  functional_tests text[] NOT NULL DEFAULT '{}',
  function_items text[] NOT NULL DEFAULT '{}',
  notes text,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.diagnosis_maps TO authenticated;
GRANT ALL ON public.diagnosis_maps TO service_role;

ALTER TABLE public.diagnosis_maps ENABLE ROW LEVEL SECURITY;

CREATE POLICY "diagnosis_maps_select" ON public.diagnosis_maps
  FOR SELECT TO authenticated USING (true);

CREATE POLICY "diagnosis_maps_write" ON public.diagnosis_maps
  FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'medico') OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'medico') OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER set_diagnosis_maps_updated_at
  BEFORE UPDATE ON public.diagnosis_maps
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();