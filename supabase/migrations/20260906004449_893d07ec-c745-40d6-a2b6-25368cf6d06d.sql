REVOKE ALL ON FUNCTION public.user_is_unit_restricted(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_unit(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.can_access_patient(uuid) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.has_role(uuid, app_role) FROM PUBLIC, anon;
REVOKE ALL ON FUNCTION public.is_supervisor(uuid) FROM PUBLIC, anon;

GRANT EXECUTE ON FUNCTION public.user_is_unit_restricted(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_unit(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.can_access_patient(uuid) TO authenticated;
GRANT EXECUTE ON FUNCTION public.has_role(uuid, app_role) TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_supervisor(uuid) TO authenticated;