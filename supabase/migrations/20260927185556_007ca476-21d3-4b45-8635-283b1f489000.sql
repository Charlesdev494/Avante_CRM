ALTER TABLE public.patients
  ADD COLUMN IF NOT EXISTS auto_send_blocked boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS critical_alert text,
  ADD COLUMN IF NOT EXISTS critical_alert_at timestamptz,
  ADD COLUMN IF NOT EXISTS opioid_meds jsonb NOT NULL DEFAULT '[]'::jsonb;

CREATE OR REPLACE FUNCTION public.sleep_report_guard()
 RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public'
AS $function$
DECLARE is_doc boolean := public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin');
DECLARE blocked boolean;
BEGIN
  SELECT auto_send_blocked INTO blocked FROM public.patients WHERE id = NEW.patient_id;
  IF COALESCE(blocked,false) AND NEW.status = 'liberado' THEN
    RAISE EXCEPTION 'Paciente com alerta crítico: envio automático bloqueado. Exige aprovação médica.';
  END IF;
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
  IF NEW.status = 'enviado' AND COALESCE(blocked,false) AND (TG_OP='INSERT' OR OLD.status <> 'aprovado') AND NEW.status IS DISTINCT FROM OLD.status THEN
    RAISE EXCEPTION 'Paciente com alerta crítico: somente relatório aprovado pelo médico pode ser enviado.';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('aprovado','enviado') AND NOT is_doc
     AND (NEW.edited_md IS DISTINCT FROM OLD.edited_md OR NEW.status NOT IN ('aprovado','enviado')) THEN
    RAISE EXCEPTION 'Relatório aprovado só pode ser alterado pelo médico.';
  END IF;
  NEW.updated_at := now();
  RETURN NEW;
END $function$;