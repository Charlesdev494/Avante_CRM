ALTER TABLE public.therapy_sessions ADD COLUMN IF NOT EXISTS status text NOT NULL DEFAULT 'agendada';
UPDATE public.therapy_sessions SET status = CASE WHEN attended THEN 'presente' WHEN attended = false THEN 'faltou' ELSE 'agendada' END;
ALTER TABLE public.lumbar_plans ALTER COLUMN block_threshold SET DEFAULT 70;
ALTER TABLE public.block_results ALTER COLUMN threshold SET DEFAULT 70;
UPDATE public.lumbar_plans SET block_threshold = 70 WHERE block_threshold = 80;