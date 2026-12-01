CREATE POLICY qr_select ON storage.objects FOR SELECT TO authenticated USING (bucket_id = 'questionnaire-results');
CREATE POLICY qr_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'questionnaire-results');
CREATE POLICY qr_update ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'questionnaire-results') WITH CHECK (bucket_id = 'questionnaire-results');
CREATE POLICY qr_delete ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'questionnaire-results' AND public.has_role(auth.uid(),'admin'));