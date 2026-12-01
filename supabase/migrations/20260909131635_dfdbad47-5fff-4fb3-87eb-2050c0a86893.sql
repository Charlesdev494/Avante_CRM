ALTER TABLE public.follow_ups
  ADD COLUMN lead_id uuid REFERENCES public.crm_leads(id) ON DELETE CASCADE;

ALTER TABLE public.follow_ups ALTER COLUMN patient_id DROP NOT NULL;

CREATE OR REPLACE FUNCTION public.follow_up_requires_subject()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  IF NEW.patient_id IS NULL AND NEW.lead_id IS NULL THEN
    RAISE EXCEPTION 'Contato precisa estar ligado a um paciente ou a um lead.';
  END IF;
  IF NEW.author NOT IN ('ia', 'humano') THEN
    RAISE EXCEPTION 'Autor do contato deve ser ia ou humano.';
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER follow_ups_requires_subject
  BEFORE INSERT OR UPDATE ON public.follow_ups
  FOR EACH ROW EXECUTE FUNCTION public.follow_up_requires_subject();

CREATE INDEX IF NOT EXISTS follow_ups_lead_id_idx ON public.follow_ups(lead_id);

DROP POLICY IF EXISTS "Equipe le contatos de leads" ON public.follow_ups;
CREATE POLICY "Equipe le contatos de leads"
  ON public.follow_ups FOR SELECT TO authenticated
  USING (lead_id IS NOT NULL);

DROP POLICY IF EXISTS "Equipe registra contatos de leads" ON public.follow_ups;
CREATE POLICY "Equipe registra contatos de leads"
  ON public.follow_ups FOR INSERT TO authenticated
  WITH CHECK (lead_id IS NOT NULL);