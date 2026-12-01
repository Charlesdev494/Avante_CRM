ALTER TABLE public.patients ADD COLUMN IF NOT EXISTS procedure_suggested boolean;

CREATE TABLE public.contact_checkins (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  day_offset integer NOT NULL,
  done_at timestamptz NOT NULL DEFAULT now(),
  outcome text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (patient_id, day_offset)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.contact_checkins TO authenticated;
GRANT ALL ON public.contact_checkins TO service_role;

ALTER TABLE public.contact_checkins ENABLE ROW LEVEL SECURITY;

CREATE POLICY cc_select ON public.contact_checkins FOR SELECT TO authenticated USING (true);
CREATE POLICY cc_insert ON public.contact_checkins FOR INSERT TO authenticated
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY cc_update ON public.contact_checkins FOR UPDATE TO authenticated
  USING (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'))
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY cc_delete ON public.contact_checkins FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

ALTER TABLE public.contact_checkins REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.contact_checkins;