CREATE TABLE public.sleep_axis_anchors (
  axis text PRIMARY KEY,
  direction text NOT NULL CHECK (direction IN ('maior_melhor','menor_melhor','faixa_ideal')),
  floor_value numeric NOT NULL,
  cutoff numeric NOT NULL,
  reference numeric NOT NULL,
  reference_max numeric,
  unit text NOT NULL,
  needs_review boolean NOT NULL DEFAULT true,
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sleep_axis_anchors TO authenticated;
GRANT ALL ON public.sleep_axis_anchors TO service_role;
ALTER TABLE public.sleep_axis_anchors ENABLE ROW LEVEL SECURITY;
CREATE POLICY saa_select ON public.sleep_axis_anchors FOR SELECT TO authenticated USING (is_clinical_reader(auth.uid()));
CREATE POLICY saa_write ON public.sleep_axis_anchors FOR ALL TO authenticated USING (is_supervisor(auth.uid())) WITH CHECK (is_supervisor(auth.uid()));
CREATE TRIGGER saa_updated BEFORE UPDATE ON public.sleep_axis_anchors FOR EACH ROW EXECUTE FUNCTION set_updated_at();
INSERT INTO public.sleep_axis_anchors (axis, direction, floor_value, cutoff, reference, reference_max, unit) VALUES
('insonia','menor_melhor',28,15,0,NULL,'pontos'),
('alerta','menor_melhor',24,11,4,NULL,'pontos'),
('via_aerea','menor_melhor',8,3,0,NULL,'pontos'),
('via_aerea_iah','menor_melhor',45,15,5,NULL,'eventos/h'),
('eficiencia','maior_melhor',65,85,95,NULL,'%'),
('duracao','faixa_ideal',4,6,7,9,'h'),
('regularidade','menor_melhor',120,60,30,NULL,'min');

ALTER TABLE public.patients
  ADD COLUMN psg_iah numeric,
  ADD COLUMN cpap_adherent boolean NOT NULL DEFAULT false,
  ADD COLUMN psg_iah_residual numeric;