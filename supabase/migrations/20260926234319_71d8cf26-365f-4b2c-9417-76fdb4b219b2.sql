CREATE TABLE public.standard_costs (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  label text not null,
  match_terms text[] not null default '{}',
  unit_cost_cents bigint not null default 0,
  sort_order int not null default 0,
  updated_at timestamptz not null default now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.standard_costs TO authenticated;
GRANT ALL ON public.standard_costs TO service_role;
ALTER TABLE public.standard_costs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "read standard costs" ON public.standard_costs FOR SELECT TO authenticated USING (true);
CREATE POLICY "admin manage standard costs" ON public.standard_costs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'medico'))
  WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'medico'));
INSERT INTO public.standard_costs (key,label,match_terms,unit_cost_cents,sort_order) VALUES
 ('credit','Custo por crédito (terapia física)','{}',20000,1),
 ('hialuronico','Ácido hialurônico (ampola)','{hialur}',30000,2),
 ('agulha_rf','Agulha de radiofrequência','{agulha}',50000,3);