CREATE TYPE public.package_sale_status AS ENUM ('proposta','negociacao','aceito','adiado','recusado');

CREATE TABLE public.treatment_packages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  family text NOT NULL DEFAULT 'Avante Movimento',
  category text NOT NULL DEFAULT 'articulacoes',
  name text NOT NULL,
  summary text,
  blocks_description text,
  blocks_count integer NOT NULL DEFAULT 0,
  therapy_sessions integer NOT NULL DEFAULT 0,
  price_cents integer,
  notes text,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.treatment_packages TO authenticated;
GRANT ALL ON public.treatment_packages TO service_role;
ALTER TABLE public.treatment_packages ENABLE ROW LEVEL SECURITY;

CREATE POLICY tp_select ON public.treatment_packages FOR SELECT TO authenticated USING (true);
CREATE POLICY tp_admin ON public.treatment_packages FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER tp_updated_at BEFORE UPDATE ON public.treatment_packages
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.package_sales (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  package_id uuid REFERENCES public.treatment_packages(id) ON DELETE SET NULL,
  package_name text NOT NULL,
  seller_id uuid,
  seller_label text,
  status public.package_sale_status NOT NULL DEFAULT 'proposta',
  price_cents integer,
  objection text,
  notes text,
  follow_up_date date,
  closed_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.package_sales TO authenticated;
GRANT ALL ON public.package_sales TO service_role;
ALTER TABLE public.package_sales ENABLE ROW LEVEL SECURITY;

CREATE POLICY ps_select ON public.package_sales FOR SELECT TO authenticated USING (true);
CREATE POLICY ps_write ON public.package_sales FOR INSERT TO authenticated
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY ps_update ON public.package_sales FOR UPDATE TO authenticated
  USING (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'))
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY ps_delete ON public.package_sales FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

CREATE TRIGGER ps_updated_at BEFORE UPDATE ON public.package_sales
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER audit_package_sales AFTER INSERT OR UPDATE OR DELETE ON public.package_sales
  FOR EACH ROW EXECUTE FUNCTION public.record_audit();

ALTER PUBLICATION supabase_realtime ADD TABLE public.package_sales;
ALTER PUBLICATION supabase_realtime ADD TABLE public.treatment_packages;

INSERT INTO public.treatment_packages (name, summary, blocks_description, blocks_count, therapy_sessions, sort_order) VALUES
('Avante Mobilidade','1 bloqueio com ultrassom + 4 terapias físicas','1 bloqueio guiado por ultrassom',1,4,1),
('Avante Evolução','1 bloqueio com ultrassom e radiofrequência + 4 terapias físicas','1 bloqueio guiado por ultrassom com radiofrequência',1,4,2),
('Avante em Movimento','1 bloqueio com ultrassom (PRP + radiofrequência na mesma sessão) + 8 terapias físicas','1 bloqueio guiado por ultrassom com PRP e radiofrequência na mesma sessão',1,8,3),
('Avante Articula','2 bloqueios com ultrassom (PRP e/ou radiofrequência) + 8 terapias físicas','2 bloqueios guiados por ultrassom com PRP e/ou radiofrequência',2,8,4);