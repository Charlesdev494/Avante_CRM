import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/redefinir-senha")({
  head: () => ({
    meta: [
      { title: "Criar nova senha — AVANTE" },
      { name: "description", content: "Crie uma nova senha para sua conta AVANTE." },
      { property: "og:title", content: "Criar nova senha — AVANTE" },
      { property: "og:description", content: "Redefinição de senha da conta AVANTE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [pass, setPass] = useState("");
  useEffect(() => {
    if (window.location.hash.includes("type=recovery")) setReady(true);
    const { data } = supabase.auth.onAuthStateChange((ev) => ev === "PASSWORD_RECOVERY" && setReady(true));
    return () => data.subscription.unsubscribe();
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password: pass });
    if (error) { toast.error("Não foi possível salvar", { description: error.message }); return; }
    toast.success("Senha alterada");
    navigate({ to: "/portal", replace: true });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-primary px-4">
      <form onSubmit={salvar} className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-card p-6">
        <h1 className="font-display text-lg font-bold text-primary">Criar nova senha</h1>
        {!ready && <p className="text-sm text-muted-foreground">Abra esta página pelo link enviado ao seu e-mail.</p>}
        <div className="space-y-2"><Label htmlFor="np">Nova senha</Label><Input id="np" type="password" minLength={8} required value={pass} onChange={(e) => setPass(e.target.value)} disabled={!ready} /></div>
        <Button type="submit" className="w-full" disabled={!ready}>Salvar</Button>
      </form>
    </div>
  );
}
