ALTER TYPE public.task_type ADD VALUE IF NOT EXISTS 'questionario';
ALTER TYPE public.task_type ADD VALUE IF NOT EXISTS 'teste_funcional';
ALTER TYPE public.task_type ADD VALUE IF NOT EXISTS 'tratamento';
ALTER TYPE public.task_type ADD VALUE IF NOT EXISTS 'acompanhamento';

ALTER TABLE public.tasks
  ADD COLUMN IF NOT EXISTS expected_result text,
  ADD COLUMN IF NOT EXISTS depends_on_task_id uuid REFERENCES public.tasks(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS observation text,
  ADD COLUMN IF NOT EXISTS needs_doctor_review boolean NOT NULL DEFAULT false;