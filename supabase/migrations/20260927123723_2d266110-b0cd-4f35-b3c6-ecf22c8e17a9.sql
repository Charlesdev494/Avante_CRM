CREATE OR REPLACE FUNCTION public.muscular_approval_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
DECLARE is_doc boolean := public.has_role(auth.uid(),'medico') OR public.has_role(auth.uid(),'admin');
BEGIN
  IF NEW.status = 'aprovado' AND (TG_OP = 'INSERT' OR OLD.status IS DISTINCT FROM 'aprovado') AND NOT is_doc THEN
    RAISE EXCEPTION 'Somente o médico pode aprovar o relatório.';
  END IF;
  IF NEW.status = 'enviado' AND (TG_OP = 'INSERT' OR OLD.status NOT IN ('aprovado','enviado')) THEN
    RAISE EXCEPTION 'O relatório precisa ser aprovado pelo médico antes do envio.';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('aprovado','enviado') AND NEW.status NOT IN ('aprovado','enviado') AND NOT is_doc THEN
    RAISE EXCEPTION 'Relatório aprovado só pode ser reaberto pelo médico.';
  END IF;
  IF TG_OP = 'UPDATE' AND OLD.status IN ('aprovado','enviado') AND NOT is_doc
     AND NEW.edited_report_json IS DISTINCT FROM OLD.edited_report_json THEN
    RAISE EXCEPTION 'Relatório aprovado só pode ser alterado pelo médico.';
  END IF;
  RETURN NEW;
END $$;