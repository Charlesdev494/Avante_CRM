ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS financial_capacity boolean,
  ADD COLUMN IF NOT EXISTS close_propensity boolean,
  ADD COLUMN IF NOT EXISTS pain_urgent boolean,
  ADD COLUMN IF NOT EXISTS care_preference text,
  ADD COLUMN IF NOT EXISTS decision_notes text,
  ADD COLUMN IF NOT EXISTS decisions_at timestamptz;