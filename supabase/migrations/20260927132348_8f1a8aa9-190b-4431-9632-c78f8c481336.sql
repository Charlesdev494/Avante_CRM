CREATE TABLE public.sleep_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('R1','R2','R3','R4')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
  conduta text[] NOT NULL DEFAULT '{}',
  patient_md text,
  edited_md text,
  doctor_summary text,
  needs_approval boolean NOT NULL DEFAULT true,
  approval_reasons text[] NOT NULL DEFAULT '{}',
  status text NOT NULL DEFAULT 'rascunho' CHECK (status IN ('rascunho','aguardando_aprovacao','liberado','aprovado','enviado')),
  approved_by uuid,
  approved_label text,
  approved_at timestamptz,
  sent_at timestamptz,
  created_by uuid DEFAULT auth.uid(),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sleep_reports TO authenticated;
GRANT ALL ON public.sleep_reports TO service_role;
ALTER TABLE public.sleep_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY sr_select ON public.sleep_reports FOR SELECT TO authenticated
  USING (is_clinical_reader(auth.uid()) AND can_access_patient(patient_id));
CREATE POLICY sr_insert ON public.sleep_reports FOR INSERT TO authenticated
  WITH CHECK ((has_role(auth.uid(),'medico') OR has_role(auth.uid(),'enfermeira') OR has_role(auth.uid(),'admin')) AND can_access_patient(patient_id));
CREATE POLICY sr_update ON public.sleep_reports FOR UPDATE TO authenticated
  USING ((has_role(auth.uid(),'medico') OR has_role(auth.uid(),'enfermeira') OR has_role(auth.uid(),'admin')) AND can_access_patient(patient_id));
CREATE POLICY sr_delete ON public.sleep_reports FOR DELETE TO authenticated
  USING (has_role(auth.uid(),'medico') OR has_role(auth.uid(),'admin'));
CREATE INDEX sleep_reports_patient_idx ON public.sleep_reports(patient_id, created_at DESC);

CREATE OR REPLACE FUNCTION public.sleep_report_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE is_doc boolean := public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin');
BEGIN
  IF TG_OP = 'UPDATE' AND NOT is_doc AND NEW.needs_approval IS DISTINCT FROM OLD.needs_approval THEN
    RAISE EXCEPTION 'Somente o médico pode alterar a exigência de aprovação.';
  END IF;
  IF NEW.status = 'liberado' AND NEW.needs_approval THEN
    RAISE EXCEPTION 'Relatório com alerta ou faixa moderada/grave precisa de aprovação médica.';
  END IF;
  IF NEW.status = 'aprovado' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'aprovado') AND NOT is_doc THEN
    RAISE EXCEPTION 'Somente o médico pode aprovar o relatório.';
  END IF;
  IF NEW.status = 'enviado' AND (TG_OP = 'INSERT' OR OLD.status NOT IN ('aprovado','liberado','enviado')) THEN
    RAISE EXCEPTION 'O relatório precisa ser aprovado (ou liberado automaticamente) antes do envio.';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('aprovado','enviado') AND NOT is_doc
     AND (NEW.edited_md IS DISTINCT FROM OLD.edited_md OR NEW.status NOT IN ('aprovado','enviado')) THEN
    RAISE EXCEPTION 'Relatório aprovado só pode ser alterado pelo médico.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER sleep_report_guard BEFORE INSERT OR UPDATE ON public.sleep_reports
  FOR EACH ROW EXECUTE FUNCTION public.sleep_report_guard();