
DROP POLICY IF EXISTS "ps_select_commercial" ON public.package_sales;

DROP VIEW IF EXISTS public.package_sales_commercial;

CREATE VIEW public.package_sales_commercial AS
  SELECT id, patient_id, package_id, package_name, seller_id, seller_label,
         status, price_cents, objection, follow_up_date, closed_at,
         doctor_approved, sent_to_commercial_at, created_at, updated_at
  FROM public.package_sales
  WHERE doctor_approved = true
    AND public.can_access_patient(patient_id);

GRANT SELECT ON public.package_sales_commercial TO authenticated;

REVOKE ALL ON FUNCTION public.record_lead_stage_event() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.is_clinical_reader(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_clinical_reader(uuid) TO authenticated;
