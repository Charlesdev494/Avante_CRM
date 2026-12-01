ALTER TYPE crm_lead_status ADD VALUE IF NOT EXISTS 'sem_resposta';
ALTER TABLE public.crm_leads ADD COLUMN IF NOT EXISTS objection text;
ALTER TABLE public.crm_leads ADD COLUMN IF NOT EXISTS objection_notes text;