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
    UPDATE public.lumbar_plan_steps SET status='pendente' WHERE plan_id=NEW.plan_id AND session_no=2 AND status='aguardando';
    IF NOT EXISTS (SELECT 1 FROM public.opme_requests WHERE plan_id=NEW.plan_id AND status NOT IN ('cancelado','negado')) THEN
      INSERT INTO public.opme_requests (plan_id, patient_id, package_name, status, owner_id)
      VALUES (NEW.plan_id, NEW.patient_id, v_plan.package_name, 'a_solicitar', auth.uid());
    END IF;
    INSERT INTO public.follow_ups (patient_id, channel, summary, created_by)
    VALUES (NEW.patient_id,'sistema','Bloqueio positivo confirmado pelo médico ('||COALESCE(round(NEW.relief_pct)::text,'?')||'% de alívio). Sessão 2 liberada e OPME aberta.', auth.uid());
  ELSIF NEW.decision = 'negativo' THEN
    UPDATE public.lumbar_plan_steps SET status='cancelado' WHERE plan_id=NEW.plan_id AND session_no=2 AND status<>'feito';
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
REVOKE EXECUTE ON FUNCTION public.block_decision_apply() FROM PUBLIC, anon, authenticated;