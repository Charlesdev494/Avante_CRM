DROP POLICY IF EXISTS cc_select ON public.contact_checkins;
CREATE POLICY cc_select ON public.contact_checkins FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));