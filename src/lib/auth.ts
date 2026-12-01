import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { permissionsOf, type AppRole, type Permission } from "@/lib/roles";

export function useSessionUser() {
  const [userId, setUserId] = useState<string | null>(null);
  const [email, setEmail] = useState<string | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let active = true;
    void supabase.auth.getUser().then(({ data }) => {
      if (!active) return;
      setUserId(data.user?.id ?? null);
      setEmail(data.user?.email ?? null);
      setReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  return { userId, email, ready };
}

export function useMyRoles() {
  const { userId, ready } = useSessionUser();
  const query = useQuery({
    queryKey: ["my-roles", userId],
    enabled: !!userId,
    queryFn: async (): Promise<AppRole[]> => {
      const { data, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userId!);
      if (error) throw error;
      return (data ?? []).map((r) => r.role as AppRole);
    },
  });

  const roles = query.data ?? [];
  const perms = permissionsOf(roles);

  return {
    userId,
    roles,
    isLoading: !ready || query.isLoading,
    can: (permission: Permission) => perms.has(permission),
    hasRole: (role: AppRole) => roles.includes(role),
  };
}
