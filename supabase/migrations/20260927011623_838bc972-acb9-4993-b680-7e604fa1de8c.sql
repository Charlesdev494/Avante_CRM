REVOKE EXECUTE ON FUNCTION public.commercial_package_sales() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_commercial_reader(uuid) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.commercial_package_sales() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_commercial_reader(uuid) TO authenticated;