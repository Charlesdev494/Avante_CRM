-- Buckets de arquivos usados pelo app (no Lovable Cloud foram criados fora das migrations).
-- Privados: o app só usa upload, download e createSignedUrl.
-- As policies de storage.objects desses buckets já existem nas migrations
-- 20260805194542, 20260805195309 e 20260927193226.
INSERT INTO storage.buckets (id, name, public) VALUES
  ('questionnaire-results', 'questionnaire-results', false),
  ('functional-test-results', 'functional-test-results', false),
  ('instrument-licenses', 'instrument-licenses', false)
ON CONFLICT (id) DO NOTHING;

-- public.rls_auto_enable() é criada pelo próprio Supabase (event trigger ensure_rls)
-- e não deve ser chamável pela API. Só existe em alguns projetos, por isso a checagem.
DO $$
BEGIN
  IF to_regprocedure('public.rls_auto_enable()') IS NOT NULL THEN
    REVOKE EXECUTE ON FUNCTION public.rls_auto_enable() FROM PUBLIC, anon, authenticated;
  END IF;
END $$;
