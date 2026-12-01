REVOKE EXECUTE ON FUNCTION public.functional_test_review_task() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.questionnaire_review_task() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.record_audit() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user() FROM anon, authenticated;
REVOKE EXECUTE ON FUNCTION public.handle_new_user_role() FROM anon, authenticated;