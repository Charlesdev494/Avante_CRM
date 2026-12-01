CREATE TABLE public.lumbar_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  package_id uuid REFERENCES public.treatment_packages(id) ON DELETE SET NULL,
  package_code text NOT NULL,
  package_name text NOT NULL,
  session1_date date NOT NULL,
  therapies_total integer NOT NULL DEFAULT 0,
  block_threshold integer NOT NULL DEFAULT 80,
  status text NOT NULL DEFAULT 'ativo',
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lumbar_plans TO authenticated;
GRANT ALL ON public.lumbar_plans TO service_role;
ALTER TABLE public.lumbar_plans ENABLE ROW LEVEL SECURITY;
CREATE POLICY lp_rw ON public.lumbar_plans FOR ALL TO authenticated
  USING (public.can_access_patient(patient_id)) WITH CHECK (public.can_access_patient(patient_id));
CREATE TRIGGER lp_updated BEFORE UPDATE ON public.lumbar_plans FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.lumbar_plan_steps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.lumbar_plans(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  kind text NOT NULL,
  label text NOT NULL,
  session_no integer,
  due_date date NOT NULL,
  status text NOT NULL DEFAULT 'pendente',
  requires_opme boolean NOT NULL DEFAULT false,
  instruments text[] NOT NULL DEFAULT '{}',
  notes text,
  done_at timestamptz,
  sort integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lps_plan_idx ON public.lumbar_plan_steps(plan_id);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lumbar_plan_steps TO authenticated;
GRANT ALL ON public.lumbar_plan_steps TO service_role;
ALTER TABLE public.lumbar_plan_steps ENABLE ROW LEVEL SECURITY;
CREATE POLICY lps_rw ON public.lumbar_plan_steps FOR ALL TO authenticated
  USING (public.can_access_patient(patient_id)) WITH CHECK (public.can_access_patient(patient_id));
CREATE TRIGGER lps_updated BEFORE UPDATE ON public.lumbar_plan_steps FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.opme_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid REFERENCES public.lumbar_plans(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  package_name text,
  items text,
  supplier text,
  payer text NOT NULL DEFAULT 'particular',
  status text NOT NULL DEFAULT 'a_solicitar',
  requested_at timestamptz,
  authorized_at timestamptz,
  delivered_at timestamptz,
  owner_id uuid,
  notes text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.opme_requests TO authenticated;
GRANT ALL ON public.opme_requests TO service_role;
ALTER TABLE public.opme_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY opme_rw ON public.opme_requests FOR ALL TO authenticated
  USING (public.can_access_patient(patient_id)) WITH CHECK (public.can_access_patient(patient_id));
CREATE TRIGGER opme_updated BEFORE UPDATE ON public.opme_requests FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.block_results (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.lumbar_plans(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  nrs_pre numeric NOT NULL,
  nrs_post numeric NOT NULL,
  anesthetic text,
  relief_pct numeric,
  threshold integer NOT NULL DEFAULT 80,
  suggestion text,
  decision text,
  decided_by uuid,
  decided_at timestamptz,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.block_results TO authenticated;
GRANT ALL ON public.block_results TO service_role;
ALTER TABLE public.block_results ENABLE ROW LEVEL SECURITY;
CREATE POLICY br_rw ON public.block_results FOR ALL TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id))
  WITH CHECK (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));

CREATE TABLE public.therapy_partners (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  unit_id uuid REFERENCES public.business_units(id),
  phone text,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.therapy_partners TO authenticated;
GRANT ALL ON public.therapy_partners TO service_role;
ALTER TABLE public.therapy_partners ENABLE ROW LEVEL SECURITY;
CREATE POLICY tp_read ON public.therapy_partners FOR SELECT TO authenticated USING (NOT public.is_crm_only(auth.uid()));
CREATE POLICY tp_write ON public.therapy_partners FOR ALL TO authenticated
  USING (NOT public.is_crm_only(auth.uid())) WITH CHECK (NOT public.is_crm_only(auth.uid()));

CREATE TABLE public.therapy_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES public.lumbar_plans(id) ON DELETE CASCADE,
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  location text NOT NULL DEFAULT 'avante',
  partner_id uuid REFERENCES public.therapy_partners(id) ON DELETE SET NULL,
  session_date date NOT NULL,
  attended boolean,
  notes text,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.therapy_sessions TO authenticated;
GRANT ALL ON public.therapy_sessions TO service_role;
ALTER TABLE public.therapy_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY ts_rw ON public.therapy_sessions FOR ALL TO authenticated
  USING (public.can_access_patient(patient_id)) WITH CHECK (public.can_access_patient(patient_id));

-- Sessão hospitalar só é feita com OPME autorizada/entregue.
CREATE OR REPLACE FUNCTION public.lumbar_step_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.requires_opme AND NEW.status = 'feito' AND (TG_OP='INSERT' OR OLD.status IS DISTINCT FROM 'feito')
     AND NOT EXISTS (SELECT 1 FROM public.opme_requests o WHERE o.plan_id = NEW.plan_id AND o.status IN ('autorizado','entregue','utilizado')) THEN
    RAISE EXCEPTION 'Sessão hospitalar só pode ser confirmada com OPME autorizada ou entregue.';
  END IF;
  IF NEW.status = 'feito' AND NEW.done_at IS NULL THEN NEW.done_at := now(); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER lps_guard BEFORE INSERT OR UPDATE ON public.lumbar_plan_steps FOR EACH ROW EXECUTE FUNCTION public.lumbar_step_guard();

-- Decisão do bloqueio: somente médico; aplica efeitos.
CREATE OR REPLACE FUNCTION public.block_decision_apply()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO 'public' AS $$
DECLARE v_plan public.lumbar_plans;
BEGIN
  IF NEW.decision IS NOT DISTINCT FROM OLD.decision THEN RETURN NEW; END IF;
  IF NOT (public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin')) THEN
    RAISE EXCEPTION 'Somente o médico confirma o resultado do bloqueio.';
  END IF;
  NEW.decided_by := auth.uid();
  NEW.decided_at := now();
  SELECT * INTO v_plan FROM public.lumbar_plans WHERE id = NEW.plan_id;
  IF NEW.decision = 'positivo' THEN
    UPDATE public.lumbar_plan_steps SET status='pendente' WHERE plan_id=NEW.plan_id AND kind='sessao' AND session_no=2 AND status='aguardando';
    IF NOT EXISTS (SELECT 1 FROM public.opme_requests WHERE plan_id=NEW.plan_id AND status NOT IN ('cancelado','negado')) THEN
      INSERT INTO public.opme_requests (plan_id, patient_id, package_name, status, owner_id)
      VALUES (NEW.plan_id, NEW.patient_id, v_plan.package_name, 'a_solicitar', auth.uid());
    END IF;
    INSERT INTO public.follow_ups (patient_id, channel, summary, created_by)
    VALUES (NEW.patient_id,'sistema','Bloqueio positivo confirmado pelo médico ('||COALESCE(round(NEW.relief_pct)::text,'?')||'% de alívio). Sessão 2 liberada e OPME aberta.', auth.uid());
  ELSIF NEW.decision = 'negativo' THEN
    UPDATE public.lumbar_plan_steps SET status='cancelado' WHERE plan_id=NEW.plan_id AND kind='sessao' AND session_no=2 AND status<>'feito';
    UPDATE public.opme_requests SET status='cancelado' WHERE plan_id=NEW.plan_id AND status IN ('a_solicitar','solicitado','autorizado');
    INSERT INTO public.tasks (patient_id, title, details, type, priority, status, due_date, needs_doctor_review, created_by)
    VALUES (NEW.patient_id,'Revisão diagnóstica — bloqueio negativo','Bloqueio negativo confirmado. Sessão 2 e OPME canceladas.','acompanhamento','alta','pendente',CURRENT_DATE+2,true,auth.uid());
    INSERT INTO public.follow_ups (patient_id, channel, summary, created_by)
    VALUES (NEW.patient_id,'sistema','Bloqueio negativo confirmado. Sessão 2 e OPME pendente canceladas; paciente volta para revisão médica.', auth.uid());
  ELSIF NEW.decision = 'confirmatorio' THEN
    INSERT INTO public.lumbar_plan_steps (plan_id, patient_id, kind, label, session_no, due_date, sort)
    VALUES (NEW.plan_id, NEW.patient_id, 'sessao', 'Bloqueio confirmatório (repetir sessão 1)', 1, CURRENT_DATE+7, 5);
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER br_decision BEFORE UPDATE ON public.block_results FOR EACH ROW EXECUTE FUNCTION public.block_decision_apply();