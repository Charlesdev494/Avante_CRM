ALTER TABLE public.patients
  ALTER COLUMN financial_capacity TYPE text
  USING CASE WHEN financial_capacity IS TRUE THEN 'sim' WHEN financial_capacity IS FALSE THEN 'nao' ELSE NULL END;