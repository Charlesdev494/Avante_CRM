CREATE TYPE public.payment_status AS ENUM ('pendente','pago','cancelado');

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  sale_id uuid REFERENCES public.package_sales(id) ON DELETE SET NULL,
  description text NOT NULL DEFAULT '',
  amount_cents integer NOT NULL DEFAULT 0,
  installment_no integer NOT NULL DEFAULT 1,
  installments_total integer NOT NULL DEFAULT 1,
  due_date date,
  method text,
  status public.payment_status NOT NULL DEFAULT 'pendente',
  paid_at timestamptz,
  receipt text,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.payments TO authenticated;
GRANT ALL ON public.payments TO service_role;

ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;

CREATE POLICY payments_select ON public.payments FOR SELECT TO authenticated USING (true);
CREATE POLICY payments_insert ON public.payments FOR INSERT TO authenticated
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY payments_update ON public.payments FOR UPDATE TO authenticated
  USING (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'))
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY payments_delete ON public.payments FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER payments_updated_at BEFORE UPDATE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE TRIGGER audit_payments AFTER INSERT OR UPDATE OR DELETE ON public.payments FOR EACH ROW EXECUTE FUNCTION public.record_audit();

ALTER TABLE public.payments REPLICA IDENTITY FULL;
ALTER PUBLICATION supabase_realtime ADD TABLE public.payments;