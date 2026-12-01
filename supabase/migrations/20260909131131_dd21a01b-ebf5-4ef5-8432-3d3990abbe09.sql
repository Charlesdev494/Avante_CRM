CREATE TABLE public.agent_culture (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  question_key text NOT NULL UNIQUE,
  question text NOT NULL,
  answer text NOT NULL DEFAULT '',
  unit_id uuid REFERENCES public.business_units(id),
  updated_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.agent_culture TO authenticated;
GRANT ALL ON public.agent_culture TO service_role;

ALTER TABLE public.agent_culture ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe autenticada le a cultura dos agentes"
  ON public.agent_culture FOR SELECT TO authenticated USING (true);

CREATE POLICY "Equipe autenticada escreve a cultura dos agentes"
  ON public.agent_culture FOR ALL TO authenticated USING (true) WITH CHECK (true);

CREATE TRIGGER agent_culture_updated_at
  BEFORE UPDATE ON public.agent_culture
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();