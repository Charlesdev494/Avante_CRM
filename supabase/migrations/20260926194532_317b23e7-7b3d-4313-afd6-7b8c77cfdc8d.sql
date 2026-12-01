ALTER TABLE public.treatment_packages
  ADD COLUMN IF NOT EXISTS doctor_commission_rate numeric NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS operational_hours numeric NOT NULL DEFAULT 0;
ALTER TABLE public.financial_settings
  ADD COLUMN IF NOT EXISTS ops_fixed_cost_cents bigint NOT NULL DEFAULT 3000000,
  ADD COLUMN IF NOT EXISTS nurse_hours numeric NOT NULL DEFAULT 160,
  ADD COLUMN IF NOT EXISTS doctor_hours numeric NOT NULL DEFAULT 80;