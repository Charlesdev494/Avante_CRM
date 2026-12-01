ALTER TABLE public.package_sales
  ADD COLUMN IF NOT EXISTS doctor_approved boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS approved_by uuid,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz;

ALTER TABLE public.follow_ups
  ADD COLUMN IF NOT EXISTS author text NOT NULL DEFAULT 'humano';

ALTER TABLE public.crm_leads
  ADD COLUMN IF NOT EXISTS acquisition_cost_cents bigint NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.agent_runs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  agent text NOT NULL,
  subject_kind text NOT NULL DEFAULT 'geral',
  subject_id uuid,
  unit_id uuid REFERENCES public.business_units(id),
  title text NOT NULL DEFAULT '',
  input jsonb NOT NULL DEFAULT '{}'::jsonb,
  output text NOT NULL DEFAULT '',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.agent_runs TO authenticated;
GRANT ALL ON public.agent_runs TO service_role;

ALTER TABLE public.agent_runs ENABLE ROW LEVEL SECURITY;

CREATE POLICY "agent_runs_select" ON public.agent_runs
  FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));

CREATE POLICY "agent_runs_insert" ON public.agent_runs
  FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit(unit_id) AND created_by = auth.uid());

CREATE INDEX IF NOT EXISTS agent_runs_agent_idx ON public.agent_runs (agent, created_at DESC);
CREATE INDEX IF NOT EXISTS agent_runs_subject_idx ON public.agent_runs (subject_id, created_at DESC);