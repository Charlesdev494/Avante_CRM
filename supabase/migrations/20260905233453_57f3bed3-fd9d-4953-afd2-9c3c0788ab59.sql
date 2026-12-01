CREATE TYPE public.cost_kind AS ENUM ('marketing','fixo','equipamento');
CREATE TYPE public.payer_kind AS ENUM ('particular','unimed');
CREATE TYPE public.lead_source AS ENUM ('google','instagram','indicacao','outros');

CREATE TABLE public.business_units (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  city text,
  sort_order integer NOT NULL DEFAULT 0,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.business_units TO authenticated;
GRANT ALL ON public.business_units TO service_role;
ALTER TABLE public.business_units ENABLE ROW LEVEL SECURITY;
CREATE POLICY "units_read" ON public.business_units FOR SELECT TO authenticated USING (true);
CREATE POLICY "units_write" ON public.business_units FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid())) WITH CHECK (public.is_supervisor(auth.uid()));
CREATE TRIGGER bu_updated_at BEFORE UPDATE ON public.business_units FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.consultation_prices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid NOT NULL REFERENCES public.business_units(id) ON DELETE CASCADE,
  payer public.payer_kind NOT NULL,
  price_cents integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, payer)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultation_prices TO authenticated;
GRANT ALL ON public.consultation_prices TO service_role;
ALTER TABLE public.consultation_prices ENABLE ROW LEVEL SECURITY;
CREATE POLICY "prices_read" ON public.consultation_prices FOR SELECT TO authenticated USING (true);
CREATE POLICY "prices_write" ON public.consultation_prices FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid())) WITH CHECK (public.is_supervisor(auth.uid()));
CREATE TRIGGER cp_updated_at BEFORE UPDATE ON public.consultation_prices FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.cost_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  kind public.cost_kind NOT NULL,
  amount_cents bigint NOT NULL DEFAULT 0,
  depreciation_rate numeric NOT NULL DEFAULT 0.20,
  unit_id uuid REFERENCES public.business_units(id) ON DELETE SET NULL,
  notes text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.cost_items TO authenticated;
GRANT ALL ON public.cost_items TO service_role;
ALTER TABLE public.cost_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "costs_read" ON public.cost_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "costs_write" ON public.cost_items FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid())) WITH CHECK (public.is_supervisor(auth.uid()));
CREATE TRIGGER ci_updated_at BEFORE UPDATE ON public.cost_items FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.funnel_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_date date NOT NULL DEFAULT CURRENT_DATE,
  unit_id uuid NOT NULL REFERENCES public.business_units(id) ON DELETE CASCADE,
  source public.lead_source NOT NULL DEFAULT 'outros',
  leads integer NOT NULL DEFAULT 0,
  consultations_particular integer NOT NULL DEFAULT 0,
  consultations_unimed integer NOT NULL DEFAULT 0,
  indications integer NOT NULL DEFAULT 0,
  procedures_closed integer NOT NULL DEFAULT 0,
  procedure_revenue_cents bigint NOT NULL DEFAULT 0,
  credit_revenue_cents bigint NOT NULL DEFAULT 0,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.funnel_entries TO authenticated;
GRANT ALL ON public.funnel_entries TO service_role;
ALTER TABLE public.funnel_entries ENABLE ROW LEVEL SECURITY;
CREATE POLICY "funnel_read" ON public.funnel_entries FOR SELECT TO authenticated USING (true);
CREATE POLICY "funnel_insert" ON public.funnel_entries FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY "funnel_update" ON public.funnel_entries FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
CREATE POLICY "funnel_delete" ON public.funnel_entries FOR DELETE TO authenticated USING (true);
CREATE TRIGGER fe_updated_at BEFORE UPDATE ON public.funnel_entries FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();
CREATE INDEX funnel_entries_date_idx ON public.funnel_entries (entry_date);

CREATE TABLE public.financial_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  monthly_goal_cents bigint NOT NULL DEFAULT 15000000,
  tax_rate numeric NOT NULL DEFAULT 0.15,
  card_fee_rate numeric NOT NULL DEFAULT 0.025,
  conversion_goal numeric NOT NULL DEFAULT 0.50,
  depreciation_rate numeric NOT NULL DEFAULT 0.20,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.financial_settings TO authenticated;
GRANT ALL ON public.financial_settings TO service_role;
ALTER TABLE public.financial_settings ENABLE ROW LEVEL SECURITY;
CREATE POLICY "fs_read" ON public.financial_settings FOR SELECT TO authenticated USING (true);
CREATE POLICY "fs_write" ON public.financial_settings FOR ALL TO authenticated
  USING (public.is_supervisor(auth.uid())) WITH CHECK (public.is_supervisor(auth.uid()));
CREATE TRIGGER fs_updated_at BEFORE UPDATE ON public.financial_settings FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.financial_settings (id) VALUES (gen_random_uuid());

INSERT INTO public.business_units (id, name, city, sort_order) VALUES
  ('11111111-1111-4111-8111-111111111111', 'Campinas', 'Campinas', 1),
  ('22222222-2222-4222-8222-222222222222', 'Divinópolis', 'Divinópolis', 2);

INSERT INTO public.consultation_prices (unit_id, payer, price_cents) VALUES
  ('11111111-1111-4111-8111-111111111111', 'particular', 100000),
  ('22222222-2222-4222-8222-222222222222', 'particular', 60000),
  ('22222222-2222-4222-8222-222222222222', 'unimed', 15200);

INSERT INTO public.cost_items (name, kind, amount_cents) VALUES
  ('Tráfego pago', 'marketing', 300000),
  ('Agência de Instagram', 'marketing', 150000),
  ('Videomaker', 'marketing', 100000),
  ('Impulsionamento Google', 'marketing', 200000),
  ('Impulsionamento Instagram', 'marketing', 100000),
  ('Enfermeira', 'fixo', 420000),
  ('Secretária', 'fixo', 180000),
  ('Locação', 'fixo', 120000),
  ('Insumos, ticket alimentação e plano de saúde', 'fixo', 400000),
  ('Inskra', 'equipamento', 17500000),
  ('Ultrassom', 'equipamento', 12500000),
  ('Laser', 'equipamento', 10000000),
  ('TOC', 'equipamento', 12500000);