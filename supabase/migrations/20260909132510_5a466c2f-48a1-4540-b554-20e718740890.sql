CREATE TABLE public.stock_items (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  unit_id uuid REFERENCES public.business_units(id),
  name text NOT NULL,
  category text NOT NULL DEFAULT 'insumo',
  measure text NOT NULL DEFAULT 'unidade',
  quantity numeric NOT NULL DEFAULT 0,
  min_quantity numeric NOT NULL DEFAULT 0,
  expires_on date,
  notes text,
  active boolean NOT NULL DEFAULT true,
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  updated_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.stock_items TO authenticated;
GRANT ALL ON public.stock_items TO service_role;

ALTER TABLE public.stock_items ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe vê estoque da sua unidade"
  ON public.stock_items FOR SELECT TO authenticated
  USING (public.can_access_unit(unit_id));

CREATE POLICY "Equipe gerencia estoque da sua unidade"
  ON public.stock_items FOR ALL TO authenticated
  USING (public.can_access_unit(unit_id))
  WITH CHECK (public.can_access_unit(unit_id));

CREATE TRIGGER stock_items_updated_at
  BEFORE UPDATE ON public.stock_items
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE public.stock_movements (
  id uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
  item_id uuid NOT NULL REFERENCES public.stock_items(id) ON DELETE CASCADE,
  kind text NOT NULL DEFAULT 'saida',
  quantity numeric NOT NULL,
  reason text,
  patient_id uuid REFERENCES public.patients(id),
  created_by uuid,
  created_at timestamp with time zone NOT NULL DEFAULT now()
);

GRANT SELECT, INSERT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;

ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;

CREATE POLICY "Equipe vê movimentos do estoque da sua unidade"
  ON public.stock_movements FOR SELECT TO authenticated
  USING (EXISTS (SELECT 1 FROM public.stock_items i WHERE i.id = item_id AND public.can_access_unit(i.unit_id)));

CREATE POLICY "Equipe registra movimentos do estoque da sua unidade"
  ON public.stock_movements FOR INSERT TO authenticated
  WITH CHECK (EXISTS (SELECT 1 FROM public.stock_items i WHERE i.id = item_id AND public.can_access_unit(i.unit_id)));

CREATE INDEX stock_movements_item_idx ON public.stock_movements(item_id, created_at DESC);

INSERT INTO public.stock_items (name, category, measure, quantity, min_quantity) VALUES
  ('Agulha de radiofrequência 5 cm', 'material', 'unidade', 0, 5),
  ('Agulha de radiofrequência 10 cm', 'material', 'unidade', 0, 5),
  ('Agulha de radiofrequência 15 cm', 'material', 'unidade', 0, 5),
  ('Cateter St. Reed', 'material', 'unidade', 0, 2),
  ('Cateter de Racz', 'material', 'unidade', 0, 2),
  ('Ketamina', 'medicamento', 'ampola', 0, 5),
  ('Morfina', 'medicamento', 'ampola', 0, 5),
  ('Clonidina', 'medicamento', 'ampola', 0, 5),
  ('Bupivacaína', 'medicamento', 'ampola', 0, 10);