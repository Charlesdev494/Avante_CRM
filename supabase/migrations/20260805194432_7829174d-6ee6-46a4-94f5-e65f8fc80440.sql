CREATE TYPE public.questionnaire_status AS ENUM ('solicitado','enviado','em_preenchimento','concluido','resultado_recebido','encaminhado_medico','revisado','cancelado');

CREATE TABLE public.questionnaires (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_custom boolean NOT NULL DEFAULT false,
  assignee_id uuid REFERENCES public.profiles(id),
  assignee_label text,
  due_date date,
  external_system text,
  guidance text,
  expected_result text,
  result_link text,
  result_file_path text,
  status public.questionnaire_status NOT NULL DEFAULT 'solicitado',
  needs_doctor_review boolean NOT NULL DEFAULT false,
  review_task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.questionnaires TO authenticated;
GRANT ALL ON public.questionnaires TO service_role;

ALTER TABLE public.questionnaires ENABLE ROW LEVEL SECURITY;

CREATE POLICY questionnaires_select ON public.questionnaires FOR SELECT TO authenticated USING (true);
CREATE POLICY questionnaires_insert ON public.questionnaires FOR INSERT TO authenticated
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY questionnaires_update ON public.questionnaires FOR UPDATE TO authenticated
  USING (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'))
  WITH CHECK (public.is_supervisor(auth.uid()) OR public.has_role(auth.uid(),'secretaria') OR public.has_role(auth.uid(),'enfermeira') OR public.has_role(auth.uid(),'consultor'));
CREATE POLICY questionnaires_delete ON public.questionnaires FOR DELETE TO authenticated
  USING (public.has_role(auth.uid(),'admin'));

CREATE INDEX questionnaires_patient_idx ON public.questionnaires(patient_id);

CREATE TRIGGER questionnaires_updated_at BEFORE UPDATE ON public.questionnaires
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TRIGGER audit_questionnaires AFTER INSERT OR UPDATE OR DELETE ON public.questionnaires
  FOR EACH ROW EXECUTE FUNCTION public.record_audit();

CREATE OR REPLACE FUNCTION public.questionnaire_review_task()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_task uuid;
BEGIN
  IF NEW.status = 'resultado_recebido'
     AND NEW.needs_doctor_review
     AND NEW.review_task_id IS NULL
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.tasks (patient_id, title, details, type, priority, status, due_date, needs_doctor_review, expected_result, created_by)
    VALUES (
      NEW.patient_id,
      'Revisar resultado do questionário ' || NEW.name,
      'Resultado recebido. Necessita revisão médica.',
      'acompanhamento',
      'alta',
      'pendente',
      CURRENT_DATE + 2,
      true,
      NEW.expected_result,
      NEW.created_by
    )
    RETURNING id INTO v_task;

    NEW.review_task_id := v_task;

    INSERT INTO public.follow_ups (patient_id, channel, summary, created_by)
    VALUES (NEW.patient_id, 'sistema', 'Resultado do questionário ' || NEW.name || ' recebido. Revisão médica solicitada automaticamente.', NEW.created_by);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER questionnaires_review BEFORE INSERT OR UPDATE ON public.questionnaires
  FOR EACH ROW EXECUTE FUNCTION public.questionnaire_review_task();