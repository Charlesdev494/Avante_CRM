CREATE TABLE public.spine_reports (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  patient_id uuid NOT NULL REFERENCES public.patients(id) ON DELETE CASCADE,
  plan_id uuid REFERENCES public.lumbar_plans(id) ON DELETE SET NULL,
  region text NOT NULL DEFAULT 'lombar' CHECK (region IN ('lombar','cervical')),
  kind text NOT NULL CHECK (kind IN ('L1','L2','L3','RM')),
  payload jsonb NOT NULL DEFAULT '{}'::jsonb,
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
CREATE INDEX spine_reports_patient_idx ON public.spine_reports(patient_id, created_at DESC);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.spine_reports TO authenticated;
GRANT ALL ON public.spine_reports TO service_role;
ALTER TABLE public.spine_reports ENABLE ROW LEVEL SECURITY;
CREATE POLICY spr_select ON public.spine_reports FOR SELECT TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));
CREATE POLICY spr_insert ON public.spine_reports FOR INSERT TO authenticated
  WITH CHECK (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));
CREATE POLICY spr_update ON public.spine_reports FOR UPDATE TO authenticated
  USING (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id))
  WITH CHECK (public.is_clinical_reader(auth.uid()) AND public.can_access_patient(patient_id));
CREATE POLICY spr_delete ON public.spine_reports FOR DELETE TO authenticated
  USING (public.is_supervisor(auth.uid()));

CREATE OR REPLACE FUNCTION public.spine_report_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
DECLARE is_doc boolean := public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin');
DECLARE blocked boolean;
BEGIN
  SELECT auto_send_blocked INTO blocked FROM public.patients WHERE id = NEW.patient_id;
  IF NEW.kind IN ('L2','RM') THEN NEW.needs_approval := true; END IF;
  IF COALESCE(blocked,false) AND NEW.status = 'liberado' THEN
    RAISE EXCEPTION 'Paciente com alerta crítico: envio automático bloqueado. Exige aprovação médica.';
  END IF;
  IF TG_OP = 'UPDATE' AND NOT is_doc AND NEW.needs_approval IS DISTINCT FROM OLD.needs_approval THEN
    RAISE EXCEPTION 'Somente o médico pode alterar a exigência de aprovação.';
  END IF;
  IF NEW.status = 'liberado' AND NEW.needs_approval THEN
    RAISE EXCEPTION 'Este relatório precisa de aprovação médica.';
  END IF;
  IF NEW.status = 'aprovado' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'aprovado') AND NOT is_doc THEN
    RAISE EXCEPTION 'Somente o médico pode aprovar o relatório.';
  END IF;
  IF NEW.status = 'enviado' AND (TG_OP = 'INSERT' OR OLD.status NOT IN ('aprovado','liberado','enviado')) THEN
    RAISE EXCEPTION 'O relatório precisa ser aprovado (ou liberado automaticamente) antes do envio.';
  END IF;
  IF NEW.status = 'enviado' AND NEW.kind = 'RM' THEN
    RAISE EXCEPTION 'O resumo técnico é interno e não é enviado ao paciente.';
  END IF;
  IF TG_OP = 'UPDATE' AND NEW.status = 'enviado' AND OLD.status = 'liberado' AND COALESCE(blocked,false) THEN
    RAISE EXCEPTION 'Paciente com alerta crítico: somente relatório aprovado pelo médico pode ser enviado.';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('aprovado','enviado') AND NOT is_doc
     AND (NEW.edited_md IS DISTINCT FROM OLD.edited_md OR NEW.status NOT IN ('aprovado','enviado')) THEN
    RAISE EXCEPTION 'Relatório aprovado só pode ser alterado pelo médico.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $$;
CREATE TRIGGER spine_report_guard BEFORE INSERT OR UPDATE ON public.spine_reports FOR EACH ROW EXECUTE FUNCTION public.spine_report_guard();