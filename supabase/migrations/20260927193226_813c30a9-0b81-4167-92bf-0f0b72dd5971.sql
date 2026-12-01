ALTER TABLE public.questionnaire_instruments
  ADD COLUMN IF NOT EXISTS licenca text NOT NULL DEFAULT 'livre' CHECK (licenca IN ('livre','permissao_gratuita','paga','verificar')),
  ADD COLUMN IF NOT EXISTS permissao_arquivo text,
  ADD COLUMN IF NOT EXISTS substituto text;

CREATE OR REPLACE FUNCTION public.instrument_license_guard()
RETURNS trigger LANGUAGE plpgsql SET search_path TO 'public' AS $$
BEGIN
  IF NEW.licenca = 'paga' THEN NEW.active := false; END IF;
  RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS qi_license_guard ON public.questionnaire_instruments;
CREATE TRIGGER qi_license_guard BEFORE INSERT OR UPDATE ON public.questionnaire_instruments
  FOR EACH ROW EXECUTE FUNCTION public.instrument_license_guard();

CREATE POLICY "il_read" ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'instrument-licenses' AND public.is_supervisor(auth.uid()));
CREATE POLICY "il_write" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'instrument-licenses' AND public.is_supervisor(auth.uid()));
CREATE POLICY "il_delete" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'instrument-licenses' AND public.is_supervisor(auth.uid()));