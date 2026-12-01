ALTER TABLE public.diagnosis_maps
  ADD COLUMN IF NOT EXISTS sleep_items text[] NOT NULL DEFAULT '{}'::text[];