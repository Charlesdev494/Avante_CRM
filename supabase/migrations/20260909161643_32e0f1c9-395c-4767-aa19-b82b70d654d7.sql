ALTER TYPE package_sale_status ADD VALUE IF NOT EXISTS 'rascunho' BEFORE 'proposta';
ALTER TYPE package_sale_status ADD VALUE IF NOT EXISTS 'aprovada_medico';
ALTER TYPE package_sale_status ADD VALUE IF NOT EXISTS 'enviada';
ALTER TYPE package_sale_status ADD VALUE IF NOT EXISTS 'fechada';
ALTER TYPE package_sale_status ADD VALUE IF NOT EXISTS 'perdida';

ALTER TABLE public.package_sales
  ADD COLUMN IF NOT EXISTS loss_reason text,
  ADD COLUMN IF NOT EXISTS loss_notes text,
  ADD COLUMN IF NOT EXISTS closed_value_cents integer,
  ADD COLUMN IF NOT EXISTS sent_to_patient_at timestamptz,
  ADD COLUMN IF NOT EXISTS payment_terms text,
  ADD COLUMN IF NOT EXISTS ai_draft text;

DROP FUNCTION IF EXISTS public.commercial_package_sales();

CREATE OR REPLACE FUNCTION public.commercial_package_sales()
RETURNS TABLE(
  id uuid, patient_id uuid, package_id uuid, package_name text,
  seller_id uuid, seller_label text, status package_sale_status,
  price_cents integer, objection text, follow_up_date date,
  closed_at timestamp with time zone, doctor_approved boolean,
  sent_to_commercial_at timestamp with time zone,
  sent_to_patient_at timestamp with time zone,
  payment_terms text, closed_value_cents integer,
  loss_reason text, loss_notes text,
  created_at timestamp with time zone, updated_at timestamp with time zone
)
LANGUAGE sql
STABLE SECURITY DEFINER
SET search_path TO 'public'
AS $function$
  SELECT s.id, s.patient_id, s.package_id, s.package_name, s.seller_id, s.seller_label,
         s.status, s.price_cents, s.objection, s.follow_up_date, s.closed_at,
         s.doctor_approved, s.sent_to_commercial_at, s.sent_to_patient_at,
         s.payment_terms, s.closed_value_cents, s.loss_reason, s.loss_notes,
         s.created_at, s.updated_at
  FROM public.package_sales s
  WHERE s.doctor_approved = true
    AND public.can_access_patient(s.patient_id)
  ORDER BY s.created_at DESC
$function$;