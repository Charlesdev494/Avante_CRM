CREATE TABLE public.clinical_references (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test_key text NOT NULL,
  sex text CHECK (sex IN ('F','M')),
  age_min integer NOT NULL DEFAULT 0,
  age_max integer NOT NULL DEFAULT 120,
  min_value numeric,
  max_value numeric,
  classification text NOT NULL CHECK (classification IN ('abaixo','limitrofe','adequado','acima')),
  label text,
  source text,
  sort_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.clinical_references TO authenticated;
GRANT ALL ON public.clinical_references TO service_role;
ALTER TABLE public.clinical_references ENABLE ROW LEVEL SECURITY;
CREATE POLICY cr_select ON public.clinical_references FOR SELECT TO authenticated USING (true);
CREATE POLICY cr_write ON public.clinical_references FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin'))
  WITH CHECK (public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin'));
CREATE TRIGGER cr_updated BEFORE UPDATE ON public.clinical_references FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.muscular_assessments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  assessed_on date NOT NULL DEFAULT current_date,
  assessor_label text,
  age integer,
  sex text CHECK (sex IN ('F','M')),
  weight_kg numeric, height_cm numeric,
  muscle_mass_kg numeric, muscle_mass_pct numeric,
  fat_mass_kg numeric, fat_pct numeric,
  lean_mass_kg numeric, lean_mass_pct numeric,
  appendicular_muscle_kg numeric,
  water_total_l numeric, water_intra_l numeric, water_extra_l numeric,
  water_lean_pct numeric, hydration_index numeric,
  phase_angle numeric, bmr_kcal numeric, muscle_fat_ratio numeric,
  device_model text,
  device_refs jsonb NOT NULL DEFAULT '{}'::jsonb,
  grip_right_kgf numeric, grip_left_kgf numeric, dominant_hand text CHECK (dominant_hand IN ('D','E')),
  sts5_seconds numeric, sts5_with_support boolean NOT NULL DEFAULT false,
  tug_seconds numeric, walking_aid boolean NOT NULL DEFAULT false,
  main_complaint text,
  pain_eva integer CHECK (pain_eva BETWEEN 0 AND 10),
  pain_during_test integer CHECK (pain_during_test BETWEEN 0 AND 10),
  assessor_notes text,
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','gerado_ia','em_revisao','aprovado','enviado')),
  classifications jsonb,
  goals jsonb,
  report_json jsonb,
  edited_report_json jsonb,
  approved_by uuid, approved_label text, approved_at timestamptz,
  sent_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.muscular_assessments TO authenticated;
GRANT ALL ON public.muscular_assessments TO service_role;
ALTER TABLE public.muscular_assessments ENABLE ROW LEVEL SECURITY;
CREATE POLICY ma_select ON public.muscular_assessments FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));
CREATE POLICY ma_insert ON public.muscular_assessments FOR INSERT TO authenticated
  WITH CHECK ((public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'admin')) AND public.can_access_patient(patient_id));
CREATE POLICY ma_update ON public.muscular_assessments FOR UPDATE TO authenticated
  USING ((public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'admin')) AND public.can_access_patient(patient_id))
  WITH CHECK ((public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'admin')) AND public.can_access_patient(patient_id));
CREATE POLICY ma_delete ON public.muscular_assessments FOR DELETE TO authenticated
  USING (public.is_supervisor(auth.uid()));
CREATE TRIGGER ma_updated BEFORE UPDATE ON public.muscular_assessments FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.muscular_approval_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF NEW.status IN ('aprovado','enviado') AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    IF NOT (public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin')) THEN
      RAISE EXCEPTION 'Somente o médico pode aprovar ou enviar o relatório.';
    END IF;
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('aprovado','enviado') AND NEW.status NOT IN ('aprovado','enviado')
     AND NOT (public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Relatório aprovado só pode ser reaberto pelo médico.';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER ma_approval_guard BEFORE INSERT OR UPDATE ON public.muscular_assessments FOR EACH ROW EXECUTE FUNCTION public.muscular_approval_guard();

INSERT INTO public.clinical_references (test_key, sex, age_min, age_max, min_value, max_value, classification, label, source, sort_order) VALUES
('grip','F',0,120,0,16,'abaixo','força baixa (< 16 kgf)','EWGSOP2 (Cruz-Jentoft 2019)',10),
('grip','F',0,120,16,NULL,'adequado','≥ 16 kgf','EWGSOP2 (Cruz-Jentoft 2019)',11),
('grip','M',0,120,0,27,'abaixo','força baixa (< 27 kgf)','EWGSOP2 (Cruz-Jentoft 2019)',12),
('grip','M',0,120,27,NULL,'adequado','≥ 27 kgf','EWGSOP2 (Cruz-Jentoft 2019)',13),
('sts5',NULL,0,79,0,12,'adequado','< 12 s','Tiedemann 2008; Bohannon 2006',20),
('sts5',NULL,0,79,12,15.001,'limitrofe','12 a 15 s: risco aumentado de quedas','Tiedemann 2008 (≥ 12 s)',21),
('sts5',NULL,0,79,15.001,NULL,'abaixo','> 15 s: força de membros inferiores baixa','EWGSOP2 (Cruz-Jentoft 2019)',22),
('sts5',NULL,80,120,0,15.001,'adequado','≤ 15 s (média 80-89 anos: 14,8 s)','Bohannon 2006; EWGSOP2',23),
('sts5',NULL,80,120,15.001,NULL,'abaixo','> 15 s: força de membros inferiores baixa','EWGSOP2 (Cruz-Jentoft 2019)',24),
('tug',NULL,0,120,0,12,'adequado','< 12 s','CDC STEADI',30),
('tug',NULL,0,120,12,20,'limitrofe','≥ 12 s: risco aumentado de quedas','CDC STEADI',31),
('tug',NULL,0,120,20,NULL,'abaixo','≥ 20 s: desempenho ruim','EWGSOP2 (Cruz-Jentoft 2019)',32),
('asmi','F',0,120,0,5.5,'abaixo','< 5,5 kg/m²','EWGSOP2 (Cruz-Jentoft 2019)',40),
('asmi','F',0,120,5.5,NULL,'adequado','≥ 5,5 kg/m²','EWGSOP2 (Cruz-Jentoft 2019)',41),
('asmi','M',0,120,0,7.0,'abaixo','< 7,0 kg/m²','EWGSOP2 (Cruz-Jentoft 2019)',42),
('asmi','M',0,120,7.0,NULL,'adequado','≥ 7,0 kg/m²','EWGSOP2 (Cruz-Jentoft 2019)',43),
('bmi',NULL,60,120,0,23,'abaixo','baixo peso (< 23)','OPAS (Lipschitz)',50),
('bmi',NULL,60,120,23,28,'adequado','adequado (23 a 28)','OPAS (Lipschitz)',51),
('bmi',NULL,60,120,28,30,'acima','sobrepeso (28 a 30)','OPAS (Lipschitz)',52),
('bmi',NULL,60,120,30,NULL,'acima','obesidade (≥ 30)','OPAS (Lipschitz)',53),
('bmi',NULL,0,59,0,18.5,'abaixo','baixo peso (< 18,5)','OMS',54),
('bmi',NULL,0,59,18.5,25,'adequado','adequado (18,5 a 25)','OMS',55),
('bmi',NULL,0,59,25,30,'acima','sobrepeso (25 a 30)','OMS',56),
('bmi',NULL,0,59,30,NULL,'acima','obesidade (≥ 30)','OMS',57),
('fat_pct','F',0,120,0,24,'abaixo','abaixo da faixa (ponto de partida; prefira a faixa do aparelho)','Gallagher 2000',60),
('fat_pct','F',0,120,24,36.001,'adequado','24 a 36%','Gallagher 2000',61),
('fat_pct','F',0,120,36.001,NULL,'acima','acima de 36%','Gallagher 2000',62),
('fat_pct','M',0,120,0,13,'abaixo','abaixo da faixa (ponto de partida; prefira a faixa do aparelho)','Gallagher 2000',63),
('fat_pct','M',0,120,13,25.001,'adequado','13 a 25%','Gallagher 2000',64),
('fat_pct','M',0,120,25.001,NULL,'acima','acima de 25%','Gallagher 2000',65),
('phase_angle',NULL,0,120,0,5,'abaixo','< 5° (ponto de partida; prefira a faixa do aparelho)','Literatura geral (Norman 2012)',70),
('phase_angle',NULL,0,120,5,NULL,'adequado','≥ 5°','Literatura geral (Norman 2012)',71);