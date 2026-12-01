CREATE TABLE public.monthly_goals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  unit_id uuid REFERENCES public.business_units(id) ON DELETE CASCADE,
  month date NOT NULL,
  consult_goal integer NOT NULL DEFAULT 60,
  indication_rate numeric NOT NULL DEFAULT 0.5,
  min_conversion numeric NOT NULL DEFAULT 0.4,
  ideal_conversion numeric NOT NULL DEFAULT 0.5,
  revenue_goal_cents bigint NOT NULL DEFAULT 0,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (unit_id, month)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.monthly_goals TO authenticated;
GRANT ALL ON public.monthly_goals TO service_role;

ALTER TABLE public.monthly_goals ENABLE ROW LEVEL SECURITY;

CREATE POLICY "goals_select" ON public.monthly_goals FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));
CREATE POLICY "goals_write" ON public.monthly_goals FOR ALL TO authenticated
  USING (public.can_access_unit(unit_id))
  WITH CHECK (public.can_access_unit(unit_id));

CREATE TRIGGER monthly_goals_updated_at BEFORE UPDATE ON public.monthly_goals
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();