CREATE POLICY ft_files_select ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'functional-test-results');
CREATE POLICY ft_files_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'functional-test-results');
CREATE POLICY ft_files_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'functional-test-results') WITH CHECK (bucket_id = 'functional-test-results');
CREATE POLICY ft_files_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'functional-test-results');