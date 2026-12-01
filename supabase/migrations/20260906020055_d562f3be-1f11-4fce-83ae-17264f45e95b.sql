CREATE TABLE public.iara_training (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  tema text NOT NULL DEFAULT 'geral',
  pergunta text NOT NULL,
  resposta text NOT NULL DEFAULT '',
  sort_order integer NOT NULL DEFAULT 0,
  created_by uuid,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.iara_training TO authenticated;
GRANT ALL ON public.iara_training TO service_role;

ALTER TABLE public.iara_training ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe ve o treinamento da IARA"
  ON public.iara_training FOR SELECT TO authenticated USING (true);

CREATE POLICY "Gestores gerenciam o treinamento da IARA"
  ON public.iara_training FOR ALL TO authenticated
  USING (public.has_role(auth.uid(), 'medico') OR public.has_role(auth.uid(), 'admin'))
  WITH CHECK (public.has_role(auth.uid(), 'medico') OR public.has_role(auth.uid(), 'admin'));

CREATE TRIGGER iara_training_set_updated_at
  BEFORE UPDATE ON public.iara_training
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();