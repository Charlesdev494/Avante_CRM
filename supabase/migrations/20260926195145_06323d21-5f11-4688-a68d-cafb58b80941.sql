ALTER TABLE public.business_units
  ADD COLUMN IF NOT EXISTS ops_fixed_cost_cents bigint,
  ADD COLUMN IF NOT EXISTS nurse_hours numeric,
  ADD COLUMN IF NOT EXISTS doctor_hours numeric;