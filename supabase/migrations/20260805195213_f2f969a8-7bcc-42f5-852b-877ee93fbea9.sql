CREATE TYPE public.functional_test_status AS ENUM ('solicitado','agendado','realizado','resultado_registrado','encaminhado_medico','revisado','cancelado');

CREATE TABLE public.functional_tests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  name text NOT NULL,
  is_custom boolean NOT NULL DEFAULT false,
  assignee_id uuid,
  assignee_label text,
  location text,
  due_date date,
  guidance text,
  status public.functional_test_status NOT NULL DEFAULT 'solicitado',
  result_text text,
  result_file_path text,
  needs_doctor_review boolean NOT NULL DEFAULT false,
  review_task_id uuid,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.functional_tests TO authenticated;
GRANT ALL ON public.functional_tests TO service_role;

ALTER TABLE public.functional_tests ENABLE ROW LEVEL SECURITY;

CREATE POLICY ft_select ON public.functional_tests FOR SELECT TO authenticated USING (true);
CREATE POLICY ft_insert ON public.functional_tests FOR INSERT TO authenticated WITH CHECK (
  public.is_supervisor(auth.uid())
  OR public.has_role(auth.uid(),'enfermeira')
  OR public.has_role(auth.uid(),'secretaria')
  OR public.has_role(auth.uid(),'consultor')
);
CREATE POLICY ft_update ON public.functional_tests FOR UPDATE TO authenticated USING (
  public.is_supervisor(auth.uid())
  OR public.has_role(auth.uid(),'enfermeira')
  OR public.has_role(auth.uid(),'secretaria')
  OR public.has_role(auth.uid(),'consultor')
) WITH CHECK (
  public.is_supervisor(auth.uid())
  OR public.has_role(auth.uid(),'enfermeira')
  OR public.has_role(auth.uid(),'secretaria')
  OR public.has_role(auth.uid(),'consultor')
);
CREATE POLICY ft_delete ON public.functional_tests FOR DELETE TO authenticated USING (public.is_supervisor(auth.uid()));

CREATE TRIGGER ft_updated_at BEFORE UPDATE ON public.functional_tests
FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE OR REPLACE FUNCTION public.functional_test_review_task()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path TO 'public'
AS $$
DECLARE
  v_task uuid;
BEGIN
  IF NEW.status = 'resultado_registrado'
     AND NEW.needs_doctor_review
     AND NEW.review_task_id IS NULL
     AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM NEW.status) THEN
    INSERT INTO public.tasks (patient_id, title, details, type, priority, status, due_date, needs_doctor_review, created_by)
    VALUES (
      NEW.patient_id,
      'Revisar resultado do teste funcional ' || NEW.name,
      'Resultado registrado. Necessita revisão médica.',
      'acompanhamento',
      'alta',
      'pendente',
      CURRENT_DATE + 2,
      true,
      NEW.created_by
    )
    RETURNING id INTO v_task;

    NEW.review_task_id := v_task;

    INSERT INTO public.follow_ups (patient_id, channel, summary, created_by)
    VALUES (NEW.patient_id, 'sistema', 'Resultado do teste funcional ' || NEW.name || ' registrado. Revisão médica solicitada automaticamente.', NEW.created_by);
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER functional_tests_review
BEFORE INSERT OR UPDATE ON public.functional_tests
FOR EACH ROW EXECUTE FUNCTION public.functional_test_review_task();

ALTER PUBLICATION supabase_realtime ADD TABLE public.functional_tests;