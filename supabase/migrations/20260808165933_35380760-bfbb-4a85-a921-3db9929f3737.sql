ALTER TABLE public.functional_tests
  ADD COLUMN IF NOT EXISTS elapsed_seconds numeric,
  ADD COLUMN IF NOT EXISTS ai_report text,
  ADD COLUMN IF NOT EXISTS ai_report_at timestamptz;