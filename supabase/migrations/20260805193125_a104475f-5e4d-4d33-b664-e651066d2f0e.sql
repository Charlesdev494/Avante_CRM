
-- 1. Roles
CREATE TYPE public.app_role AS ENUM ('medico','enfermeira','secretaria','consultor','admin');

CREATE TABLE public.user_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  role public.app_role NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, role)
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_roles TO authenticated;
GRANT ALL ON public.user_roles TO service_role;
ALTER TABLE public.user_roles ENABLE ROW LEVEL SECURITY;

CREATE OR REPLACE FUNCTION public.has_role(_user_id uuid, _role public.app_role)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role = _role);
$$;

CREATE OR REPLACE FUNCTION public.is_supervisor(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.user_roles WHERE user_id = _user_id AND role IN ('medico','admin'));
$$;

CREATE POLICY user_roles_select ON public.user_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY user_roles_admin_write ON public.user_roles FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));

-- first user becomes admin, everyone else gets no role until admin assigns
CREATE OR REPLACE FUNCTION public.handle_new_user_role()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM public.user_roles) THEN
    INSERT INTO public.user_roles (user_id, role) VALUES (NEW.id, 'admin') ON CONFLICT DO NOTHING;
  END IF;
  RETURN NEW;
END; $$;

CREATE TRIGGER on_auth_user_created_role
AFTER INSERT ON auth.users FOR EACH ROW EXECUTE FUNCTION public.handle_new_user_role();

-- backfill: existing users all become admin-less except the oldest one
INSERT INTO public.user_roles (user_id, role)
SELECT id, 'admin' FROM auth.users ORDER BY created_at ASC LIMIT 1
ON CONFLICT DO NOTHING;

-- 2. Audit log
CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid,
  user_label text,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  patient_id uuid,
  old_data jsonb,
  new_data jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.audit_logs TO authenticated;
GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

CREATE POLICY audit_logs_select ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_supervisor(auth.uid()));
CREATE POLICY audit_logs_insert ON public.audit_logs FOR INSERT TO authenticated WITH CHECK (true);

CREATE OR REPLACE FUNCTION public.record_audit()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  v_patient uuid;
  v_label text;
BEGIN
  SELECT full_name INTO v_label FROM public.profiles WHERE id = auth.uid();
  IF TG_TABLE_NAME = 'patients' THEN
    v_patient := COALESCE(NEW.id, OLD.id);
  ELSE
    v_patient := COALESCE(NEW.patient_id, OLD.patient_id);
  END IF;

  INSERT INTO public.audit_logs (user_id, user_label, action, entity, entity_id, patient_id, old_data, new_data)
  VALUES (
    auth.uid(), v_label, lower(TG_OP), TG_TABLE_NAME, COALESCE(NEW.id, OLD.id), v_patient,
    CASE WHEN TG_OP = 'INSERT' THEN NULL ELSE to_jsonb(OLD) END,
    CASE WHEN TG_OP = 'DELETE' THEN NULL ELSE to_jsonb(NEW) END
  );
  RETURN COALESCE(NEW, OLD);
END; $$;

CREATE TRIGGER audit_patients AFTER INSERT OR UPDATE OR DELETE ON public.patients
FOR EACH ROW EXECUTE FUNCTION public.record_audit();
CREATE TRIGGER audit_tasks AFTER INSERT OR UPDATE OR DELETE ON public.tasks
FOR EACH ROW EXECUTE FUNCTION public.record_audit();
CREATE TRIGGER audit_follow_ups AFTER INSERT OR UPDATE OR DELETE ON public.follow_ups
FOR EACH ROW EXECUTE FUNCTION public.record_audit();

-- 3. Admin configuration tables
CREATE TABLE public.task_type_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type public.task_type NOT NULL,
  label text NOT NULL,
  default_days integer NOT NULL DEFAULT 3,
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (type)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.task_type_configs TO authenticated;
GRANT ALL ON public.task_type_configs TO service_role;
ALTER TABLE public.task_type_configs ENABLE ROW LEVEL SECURITY;
CREATE POLICY ttc_select ON public.task_type_configs FOR SELECT TO authenticated USING (true);
CREATE POLICY ttc_admin ON public.task_type_configs FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER ttc_updated_at BEFORE UPDATE ON public.task_type_configs
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.message_templates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  channel text NOT NULL DEFAULT 'whatsapp',
  body text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.message_templates TO authenticated;
GRANT ALL ON public.message_templates TO service_role;
ALTER TABLE public.message_templates ENABLE ROW LEVEL SECURITY;
CREATE POLICY mt_select ON public.message_templates FOR SELECT TO authenticated USING (true);
CREATE POLICY mt_admin ON public.message_templates FOR ALL TO authenticated
  USING (public.has_role(auth.uid(),'admin')) WITH CHECK (public.has_role(auth.uid(),'admin'));
CREATE TRIGGER mt_updated_at BEFORE UPDATE ON public.message_templates
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

INSERT INTO public.task_type_configs (type, label, default_days) VALUES
  ('exame','Exame',5),('encaminhamento','Encaminhamento',7),('documento','Documento',3),
  ('proposta','Proposta / Orçamento',2),('agendamento','Agendamento',2),
  ('contato','Contato com paciente',1),('outro','Outro',3);

-- 4. Replace blanket policies with role-aware ones
DROP POLICY IF EXISTS patients_all_authenticated ON public.patients;
CREATE POLICY patients_select ON public.patients FOR SELECT TO authenticated USING (true);
CREATE POLICY patients_insert ON public.patients FOR INSERT TO authenticated
  WITH CHECK (public.has_role(auth.uid(),'secretaria') OR public.is_supervisor(auth.uid()));
CREATE POLICY patients_update ON public.patients FOR UPDATE TO authenticated
  USING (public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'consultor') OR public.is_supervisor(auth.uid()))
  WITH CHECK (public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'consultor') OR public.is_supervisor(auth.uid()));
CREATE POLICY patients_delete ON public.patients FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

DROP POLICY IF EXISTS tasks_all_authenticated ON public.tasks;
CREATE POLICY tasks_select ON public.tasks FOR SELECT TO authenticated
  USING (public.is_supervisor(auth.uid()) OR assignee_id = auth.uid() OR created_by = auth.uid());
CREATE POLICY tasks_insert ON public.tasks FOR INSERT TO authenticated
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY tasks_update ON public.tasks FOR UPDATE TO authenticated
  USING (public.is_supervisor(auth.uid()) OR assignee_id = auth.uid() OR created_by = auth.uid())
  WITH CHECK (public.is_supervisor(auth.uid()) OR assignee_id = auth.uid() OR created_by = auth.uid());
CREATE POLICY tasks_delete ON public.tasks FOR DELETE TO authenticated
  USING (public.is_supervisor(auth.uid()));

DROP POLICY IF EXISTS follow_ups_all_authenticated ON public.follow_ups;
CREATE POLICY follow_ups_select ON public.follow_ups FOR SELECT TO authenticated USING (true);
CREATE POLICY follow_ups_insert ON public.follow_ups FOR INSERT TO authenticated WITH CHECK (true);
CREATE POLICY follow_ups_delete ON public.follow_ups FOR DELETE TO authenticated
  USING (created_by = auth.uid() OR public.is_supervisor(auth.uid()));
