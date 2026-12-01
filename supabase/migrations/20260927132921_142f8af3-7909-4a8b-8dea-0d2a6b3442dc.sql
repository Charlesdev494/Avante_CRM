ALTER TABLE public.muscular_assessments
  ADD COLUMN gait_t1_s numeric, ADD COLUMN gait_t2_s numeric,
  ADD COLUMN gait_aid text CHECK (gait_aid IN ('nenhum','bengala','muleta','andador')),
  ADD COLUMN gait_pain numeric, ADD COLUMN gait_not_done boolean NOT NULL DEFAULT false,
  ADD COLUMN gait_not_done_reason text, ADD COLUMN gait_notes text,
  ADD COLUMN bal_r1 numeric, ADD COLUMN bal_r2 numeric, ADD COLUMN bal_r3 numeric,
  ADD COLUMN bal_l1 numeric, ADD COLUMN bal_l2 numeric, ADD COLUMN bal_l3 numeric,
  ADD COLUMN bal_closed_r numeric, ADD COLUMN bal_closed_l numeric,
  ADD COLUMN bal_not_done boolean NOT NULL DEFAULT false,
  ADD COLUMN bal_not_done_reason text, ADD COLUMN bal_notes text,
  ADD COLUMN hexagon_scores jsonb, ADD COLUMN normative_version text;

CREATE TABLE public.normative_refs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  test text NOT NULL,
  sex text CHECK (sex IN ('F','M')),
  age_min int NOT NULL DEFAULT 0,
  age_max int NOT NULL DEFAULT 120,
  reference numeric NOT NULL,
  cutoff numeric NOT NULL,
  direction text NOT NULL CHECK (direction IN ('maior_melhor','menor_melhor')),
  unit text NOT NULL,
  source text,
  needs_review boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.normative_refs TO authenticated;
GRANT ALL ON public.normative_refs TO service_role;
ALTER TABLE public.normative_refs ENABLE ROW LEVEL SECURITY;
CREATE POLICY nr_select ON public.normative_refs FOR SELECT TO authenticated USING (is_clinical_reader(auth.uid()));
CREATE POLICY nr_write ON public.normative_refs FOR ALL TO authenticated USING (is_supervisor(auth.uid())) WITH CHECK (is_supervisor(auth.uid()));
CREATE TRIGGER nr_updated BEFORE UPDATE ON public.normative_refs FOR EACH ROW EXECUTE FUNCTION set_updated_at();

INSERT INTO public.normative_refs (test, sex, age_min, age_max, reference, cutoff, direction, unit, source) VALUES
('marcha','M',20,29,1.36,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','M',30,39,1.43,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','M',40,49,1.43,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','M',50,59,1.43,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','M',60,69,1.34,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','M',70,79,1.26,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','M',80,120,0.97,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','F',20,29,1.34,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','F',30,39,1.34,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','F',40,49,1.39,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','F',50,59,1.40,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','F',60,69,1.24,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','F',70,79,1.13,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('marcha','F',80,120,0.94,0.8,'maior_melhor','m/s','Bohannon 2011 / EWGSOP2'),
('unipodal',NULL,18,59,30,5,'maior_melhor','s','Springer 2007'),
('unipodal',NULL,60,69,27,5,'maior_melhor','s','Springer 2007'),
('unipodal',NULL,70,79,17,5,'maior_melhor','s','Springer 2007'),
('unipodal',NULL,80,120,9,5,'maior_melhor','s','Springer 2007'),
('preensao','M',20,39,45,27,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','M',40,49,44,27,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','M',50,59,42,27,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','M',60,69,38,27,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','M',70,79,33,27,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','M',80,120,28,27,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','F',20,39,28,16,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','F',40,49,27,16,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','F',50,59,25,16,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','F',60,69,23,16,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','F',70,79,20,16,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('preensao','F',80,120,18,16,'maior_melhor','kgf','Dodds 2014 / EWGSOP2'),
('sts5',NULL,20,59,8.0,15,'menor_melhor','s','Bohannon 2006 / EWGSOP2'),
('sts5',NULL,60,69,11.4,15,'menor_melhor','s','Bohannon 2006 / EWGSOP2'),
('sts5',NULL,70,79,12.6,15,'menor_melhor','s','Bohannon 2006 / EWGSOP2'),
('sts5',NULL,80,120,13.0,15,'menor_melhor','s','Bohannon 2006 / EWGSOP2'),
('tug',NULL,20,59,7.0,13.5,'menor_melhor','s','Bohannon 2006 / Shumway-Cook'),
('tug',NULL,60,69,8.1,13.5,'menor_melhor','s','Bohannon 2006 / Shumway-Cook'),
('tug',NULL,70,79,9.2,13.5,'menor_melhor','s','Bohannon 2006 / Shumway-Cook'),
('tug',NULL,80,120,11.0,13.5,'menor_melhor','s','Bohannon 2006 / Shumway-Cook'),
('imme','M',0,120,8.5,7.0,'maior_melhor','kg/m²','EWGSOP2'),
('imme','F',0,120,6.5,5.5,'maior_melhor','kg/m²','EWGSOP2');