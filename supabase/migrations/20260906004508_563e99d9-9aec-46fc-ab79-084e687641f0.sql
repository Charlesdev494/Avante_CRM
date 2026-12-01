REVOKE ALL ON FUNCTION public.record_audit() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.handle_new_user_role() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.questionnaire_review_task() FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.functional_test_review_task() FROM PUBLIC, anon, authenticated;