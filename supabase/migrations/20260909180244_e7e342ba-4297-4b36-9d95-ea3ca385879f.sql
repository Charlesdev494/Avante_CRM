ALTER TABLE public.agent_culture DROP CONSTRAINT IF EXISTS agent_culture_question_key_key;

CREATE UNIQUE INDEX IF NOT EXISTS agent_culture_key_unit_idx
  ON public.agent_culture (question_key, unit_id) WHERE unit_id IS NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS agent_culture_key_global_idx
  ON public.agent_culture (question_key) WHERE unit_id IS NULL;