REVOKE EXECUTE ON FUNCTION public.is_crm_only(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_crm_only(uuid) TO authenticated, service_role;