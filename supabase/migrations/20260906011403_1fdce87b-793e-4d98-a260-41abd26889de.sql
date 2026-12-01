ALTER TYPE public.crm_lead_status ADD VALUE IF NOT EXISTS 'faltou' AFTER 'compareceu';
ALTER TYPE public.crm_lead_status ADD VALUE IF NOT EXISTS 'procedimento_realizado' AFTER 'procedimento_fechado';
ALTER TYPE public.crm_lead_status ADD VALUE IF NOT EXISTS 'em_acompanhamento' AFTER 'procedimento_realizado';