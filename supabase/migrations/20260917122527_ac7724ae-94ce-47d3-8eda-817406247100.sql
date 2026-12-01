CREATE TABLE public.questionnaire_instruments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  panel text NOT NULL DEFAULT 'geral',
  intro text,
  items jsonb NOT NULL DEFAULT '[]'::jsonb,
  scoring jsonb NOT NULL DEFAULT '{"type":"none"}'::jsonb,
  active boolean NOT NULL DEFAULT true,
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT ON public.questionnaire_instruments TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.questionnaire_instruments TO authenticated;
GRANT ALL ON public.questionnaire_instruments TO service_role;

ALTER TABLE public.questionnaire_instruments ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Definicao de instrumentos e publica para leitura"
  ON public.questionnaire_instruments FOR SELECT
  TO anon, authenticated
  USING (true);

CREATE POLICY "Medico e admin editam instrumentos"
  ON public.questionnaire_instruments FOR ALL
  TO authenticated
  USING (public.is_supervisor(auth.uid()))
  WITH CHECK (public.is_supervisor(auth.uid()));

CREATE TRIGGER questionnaire_instruments_updated_at
  BEFORE UPDATE ON public.questionnaire_instruments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.screening_links
  ADD COLUMN IF NOT EXISTS items jsonb NOT NULL DEFAULT '[]'::jsonb;