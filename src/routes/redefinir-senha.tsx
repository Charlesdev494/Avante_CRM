import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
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

/**
 * Página aberta pelo link do e-mail de recuperação.
 * Com ?equipe=1 (enviado pelo login da equipe) volta para o CRM;
 * sem ele (área do paciente) volta para o portal.
 */
function Reset() {
  const navigate = useNavigate();
  const [ready, setReady] = useState(false);
  const [expired, setExpired] = useState(false);
  const [equipe, setEquipe] = useState(false);
  const [pass, setPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    setEquipe(new URLSearchParams(window.location.search).get("equipe") === "1");
    const hash = window.location.hash;
    if (hash.includes("error=") || hash.includes("error_code=")) setExpired(true);
    if (hash.includes("type=recovery")) setReady(true);
    const { data } = supabase.auth.onAuthStateChange((ev) => {
      if (ev === "PASSWORD_RECOVERY") setReady(true);
    });
    return () => data.subscription.unsubscribe();
  }, []);

  async function salvar(e: React.FormEvent) {
    e.preventDefault();
    if (pass.length < 8) {
      toast.error("A senha precisa ter pelo menos 8 caracteres.");
      return;
    }
    if (pass !== confirm) {
      toast.error("As duas senhas não são iguais.");
      return;
    }
    setSaving(true);
    const { error } = await supabase.auth.updateUser({ password: pass });
    setSaving(false);
    if (error) {
      toast.error("Não foi possível salvar", { description: error.message });
      return;
    }
    toast.success("Senha alterada");
    navigate({ to: equipe ? "/crm" : "/portal", replace: true });
  }

  const voltar = equipe ? "/auth" : "/entrar-paciente";

  return (
    <div className="flex min-h-screen items-center justify-center bg-primary px-4">
      <form
        onSubmit={salvar}
        className="w-full max-w-sm space-y-4 rounded-xl border border-border bg-card p-6"
      >
        <h1 className="font-display text-lg font-bold text-primary">Criar nova senha</h1>
        {expired ? (
          <p className="text-sm text-status-late">
            Este link expirou ou já foi usado. Peça um novo em “Esqueci minha senha”.
          </p>
        ) : (
          !ready && (
            <p className="text-sm text-muted-foreground">
              Abra esta página pelo link enviado ao seu e-mail.
            </p>
          )
        )}
        <div className="space-y-2">
          <Label htmlFor="np">Nova senha</Label>
          <Input
            id="np"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={pass}
            onChange={(e) => setPass(e.target.value)}
            disabled={!ready}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="np2">Repita a nova senha</Label>
          <Input
            id="np2"
            type="password"
            autoComplete="new-password"
            minLength={8}
            required
            value={confirm}
            onChange={(e) => setConfirm(e.target.value)}
            disabled={!ready}
          />
        </div>
        <Button type="submit" className="w-full" disabled={!ready || saving}>
          {saving ? "Salvando..." : "Salvar nova senha"}
        </Button>
        <Link
          to={voltar}
          className="block text-center text-sm text-muted-foreground underline-offset-4 hover:underline"
        >
          Voltar para o login
        </Link>
      </form>
    </div>
  );
}
