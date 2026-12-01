CREATE TYPE public.patient_source AS ENUM ('google','instagram','site','indicacao_paciente','indicacao_medica','convenio','retorno','outro');
CREATE TYPE public.payment_type AS ENUM ('convenio','particular');

ALTER TABLE public.patients
  ADD COLUMN whatsapp text,
  ADD COLUMN alt_phone text,
  ADD COLUMN birth_date date,
  ADD COLUMN city text,
  ADD COLUMN source public.patient_source,
  ADD COLUMN payment_type public.payment_type,
  ADD COLUMN external_record_id text,
  ADD COLUMN main_goal text,
  ADD COLUMN operational_summary text,
  ADD COLUMN owner_id uuid REFERENCES public.profiles(id) ON DELETE SET NULL,
  ADD COLUMN next_step text,
  ADD COLUMN next_step_due date;

UPDATE public.patients SET whatsapp = phone WHERE whatsapp IS NULL;

CREATE OR REPLACE FUNCTION public.validate_patient_row()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.operational_summary IS NOT NULL AND char_length(NEW.operational_summary) > 600 THEN
    RAISE EXCEPTION 'O resumo operacional deve ter no máximo 600 caracteres.';
  END IF;
  IF NEW.stage <> 'encerrado' THEN
    IF NEW.next_step IS NULL OR btrim(NEW.next_step) = '' THEN
      RAISE EXCEPTION 'Paciente ativo exige próximo passo.';
    END IF;
    IF NEW.owner_id IS NULL THEN
      RAISE EXCEPTION 'Paciente ativo exige responsável atual pela jornada.';
    END IF;
    IF NEW.next_step_due IS NULL THEN
      RAISE EXCEPTION 'Paciente ativo exige prazo do próximo passo.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER patients_validate
BEFORE INSERT OR UPDATE ON public.patients
FOR EACH ROW EXECUTE FUNCTION public.validate_patient_row();