ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS headache_gate text CHECK (headache_gate IN ('aguardando_conduta','liberado')),
  ADD COLUMN IF NOT EXISTS headache_conduct text,
  ADD COLUMN IF NOT EXISTS headache_conduct_at timestamptz,
  ADD COLUMN IF NOT EXISTS headache_phenotypes text[] NOT NULL DEFAULT '{}',
  ADD COLUMN IF NOT EXISTS headache_ichd3 text,
  ADD COLUMN IF NOT EXISTS headache_bni smallint CHECK (headache_bni BETWEEN 1 AND 5);

CREATE OR REPLACE FUNCTION public.headache_doctor_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE is_doc boolean := public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin');
BEGIN
  -- auth.uid() nulo = serviço (endpoint público) — só pode BLOQUEAR, nunca liberar.
  IF auth.uid() IS NULL THEN
    IF NEW.headache_gate IS DISTINCT FROM OLD.headache_gate AND NEW.headache_gate = 'liberado' THEN
      RAISE EXCEPTION 'Somente o médico libera a avaliação de cefaleia.';
    END IF;
    RETURN NEW;
  END IF;
  IF NOT is_doc AND (
       (NEW.headache_gate IS DISTINCT FROM OLD.headache_gate AND NEW.headache_gate = 'liberado')
    OR NEW.headache_conduct IS DISTINCT FROM OLD.headache_conduct
    OR NEW.headache_phenotypes IS DISTINCT FROM OLD.headache_phenotypes
    OR NEW.headache_ichd3 IS DISTINCT FROM OLD.headache_ichd3
    OR NEW.headache_bni IS DISTINCT FROM OLD.headache_bni) THEN
    RAISE EXCEPTION 'Somente o médico registra conduta, fenótipo, ICHD-3 e BNI.';
  END IF;
  IF NEW.headache_conduct IS DISTINCT FROM OLD.headache_conduct THEN NEW.headache_conduct_at := now(); END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS patients_headache_guard ON public.patients;
CREATE TRIGGER patients_headache_guard BEFORE UPDATE ON public.patients
  FOR EACH ROW EXECUTE FUNCTION public.headache_doctor_guard();