ALTER TABLE public.package_sales
  ADD COLUMN IF NOT EXISTS ai_review_status text NOT NULL DEFAULT 'pendente',
  ADD COLUMN IF NOT EXISTS ai_review_notes text,
  ADD COLUMN IF NOT EXISTS ai_reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS sent_to_commercial_at timestamptz;