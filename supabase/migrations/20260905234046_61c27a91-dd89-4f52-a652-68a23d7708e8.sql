ALTER TABLE public.funnel_entries
  ADD COLUMN IF NOT EXISTS campaign text,
  ADD COLUMN IF NOT EXISTS utm_source text,
  ADD COLUMN IF NOT EXISTS utm_medium text,
  ADD COLUMN IF NOT EXISTS utm_campaign text,
  ADD COLUMN IF NOT EXISTS utm_content text;

ALTER TABLE public.cost_items
  ADD COLUMN IF NOT EXISTS source lead_source,
  ADD COLUMN IF NOT EXISTS campaign text;

CREATE INDEX IF NOT EXISTS funnel_entries_unit_source_idx
  ON public.funnel_entries (unit_id, source, entry_date);
CREATE INDEX IF NOT EXISTS funnel_entries_campaign_idx
  ON public.funnel_entries (campaign);
CREATE INDEX IF NOT EXISTS cost_items_source_idx
  ON public.cost_items (source);