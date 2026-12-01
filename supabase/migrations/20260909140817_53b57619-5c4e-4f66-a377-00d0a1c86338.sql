
DROP VIEW IF EXISTS public.package_sales_commercial;

CREATE OR REPLACE FUNCTION public.commercial_package_sales()
RETURNS TABLE (
  id uuid,
  patient_id uuid,
  package_id uuid,
  package_name text,
  seller_id uuid,
  seller_label text,
  status package_sale_status,
  price_cents integer,
  objection text,
  follow_up_date date,
  closed_at timestamptz,
  doctor_approved boolean,
  sent_to_commercial_at timestamptz,
  created_at timestamptz,
  updated_at timestamptz
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT s.id, s.patient_id, s.package_id, s.package_name, s.seller_id, s.seller_label,
         s.status, s.price_cents, s.objection, s.follow_up_date, s.closed_at,
         s.doctor_approved, s.sent_to_commercial_at, s.created_at, s.updated_at
  FROM public.package_sales s
  WHERE s.doctor_approved = true
    AND public.can_access_patient(s.patient_id)
  ORDER BY s.created_at DESC
$$;

REVOKE ALL ON FUNCTION public.commercial_package_sales() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.commercial_package_sales() TO authenticated;
