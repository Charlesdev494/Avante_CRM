-- 1. Links públicos de triagem
CREATE TABLE public.screening_links (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token text NOT NULL UNIQUE,
  patient_id uuid REFERENCES public.patients(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES public.crm_leads(id) ON DELETE CASCADE,
  questionnaire_id uuid REFERENCES public.questionnaires(id) ON DELETE CASCADE,
  unit_id uuid REFERENCES public.business_units(id),
  questionnaire_name text NOT NULL,
  patient_name text NOT NULL,
  expires_at timestamptz NOT NULL DEFAULT (now() + interval '14 days'),
  answered_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX screening_links_patient_idx ON public.screening_links(patient_id);
CREATE INDEX screening_links_lead_idx ON public.screening_links(lead_id);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.screening_links TO authenticated;
GRANT ALL ON public.screening_links TO service_role;
ALTER TABLE public.screening_links ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe le links de triagem" ON public.screening_links
  FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));
CREATE POLICY "Equipe cria links de triagem" ON public.screening_links
  FOR INSERT TO authenticated
  WITH CHECK (public.can_access_unit(unit_id));
CREATE POLICY "Equipe atualiza links de triagem" ON public.screening_links
  FOR UPDATE TO authenticated
  USING (public.can_access_unit(unit_id));

CREATE TRIGGER screening_links_updated_at BEFORE UPDATE ON public.screening_links
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 2. Respostas de questionário
CREATE TABLE public.questionnaire_responses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  questionnaire_id uuid REFERENCES public.questionnaires(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  link_id uuid REFERENCES public.screening_links(id) ON DELETE SET NULL,
  questionnaire_name text NOT NULL,
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  score numeric,
  source text NOT NULL DEFAULT 'paciente',
  submitted_at timestamptz NOT NULL DEFAULT now(),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX questionnaire_responses_patient_idx ON public.questionnaire_responses(patient_id);

GRANT SELECT ON public.questionnaire_responses TO authenticated;
GRANT ALL ON public.questionnaire_responses TO service_role;
ALTER TABLE public.questionnaire_responses ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe clinica le respostas" ON public.questionnaire_responses
  FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

-- 3. Preferencias do resumo semanal
CREATE TABLE public.weekly_digest_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  enabled boolean NOT NULL DEFAULT true,
  scope text NOT NULL DEFAULT 'meus_pacientes',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.weekly_digest_settings TO authenticated;
GRANT ALL ON public.weekly_digest_settings TO service_role;
ALTER TABLE public.weekly_digest_settings ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Cada um gerencia seu resumo" ON public.weekly_digest_settings
  FOR ALL TO authenticated
  USING (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (user_id = auth.uid() OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER weekly_digest_settings_updated_at BEFORE UPDATE ON public.weekly_digest_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- 4. Controle de lembretes diarios
CREATE TABLE public.screening_reminders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  item_kind text NOT NULL,
  item_id uuid NOT NULL,
  sent_on date NOT NULL DEFAULT CURRENT_DATE,
  message text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (item_kind, item_id, sent_on)
);

GRANT SELECT ON public.screening_reminders TO authenticated;
GRANT ALL ON public.screening_reminders TO service_role;
ALTER TABLE public.screening_reminders ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe le lembretes" ON public.screening_reminders
  FOR SELECT TO authenticated
  USING (public.can_access_patient(patient_id));

-- 5. Registro de envio do resumo semanal
CREATE TABLE public.weekly_digest_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  recipient text NOT NULL,
  week_start date NOT NULL,
  scope text NOT NULL,
  status text NOT NULL DEFAULT 'enviado',
  detail text,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (recipient, week_start, scope)
);

GRANT SELECT ON public.weekly_digest_log TO authenticated;
GRANT ALL ON public.weekly_digest_log TO service_role;
ALTER TABLE public.weekly_digest_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Admin le envios do resumo" ON public.weekly_digest_log
  FOR SELECT TO authenticated
  USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'medico'));