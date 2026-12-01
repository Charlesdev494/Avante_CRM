import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { HeartPulse } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

export const Route = createFileRoute("/entrar-paciente")({
  head: () => ({
    meta: [
      { title: "Área do paciente — AVANTE" },
      { name: "description", content: "Entre na sua área AVANTE para ver orientações, relatórios, questionários e sua agenda." },
      { property: "og:title", content: "Área do paciente — AVANTE" },
      { property: "og:description", content: "Sua área pessoal na clínica AVANTE, no celular ou no computador." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PatientAuth,
});

function PatientAuth() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);

  async function entrar(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) { toast.error("E-mail ou senha incorretos"); return; }
    navigate({ to: "/portal", replace: true });
  }

  async function criar(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: { emailRedirectTo: `${window.location.origin}/entrar-paciente`, data: { full_name: name } },
    });
    setBusy(false);
    if (error) { toast.error("Não foi possível criar a conta", { description: error.message }); return; }
    if (!data.session) { toast.success("Confirme seu e-mail", { description: "Enviamos um link. Depois entre com seu e-mail e senha." }); return; }
    navigate({ to: "/portal", replace: true });
  }

  async function esqueci() {
    if (!email) { toast.error("Digite seu e-mail primeiro"); return; }
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/redefinir-senha` });
    if (error) { toast.error("Não foi possível enviar", { description: error.message }); return; }
    toast.success("Enviamos um link para criar uma nova senha");
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-primary px-4 py-10">
      <div className="w-full max-w-md">
        <p className="mb-6 flex items-center justify-center gap-2 font-display text-lg font-bold text-primary-foreground">
          <HeartPulse className="size-5" /> AVANTE · Área do paciente
        </p>
        <div className="rounded-xl border border-border bg-card p-6 shadow-lg">
          <Tabs defaultValue="entrar">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="entrar">Entrar</TabsTrigger>
              <TabsTrigger value="criar">Criar minha conta</TabsTrigger>
            </TabsList>
            <TabsContent value="entrar">
              <form onSubmit={entrar} className="space-y-4 pt-4">
                <div className="space-y-2"><Label htmlFor="pe">E-mail</Label><Input id="pe" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="ps">Senha</Label><Input id="ps" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button type="submit" className="w-full" disabled={busy}>Entrar</Button>
                <Button type="button" variant="link" className="w-full" onClick={() => void esqueci()}>Esqueci minha senha</Button>
              </form>
            </TabsContent>
            <TabsContent value="criar">
              <form onSubmit={criar} className="space-y-4 pt-4">
                <div className="space-y-2"><Label htmlFor="cn">Seu nome</Label><Input id="cn" required value={name} onChange={(e) => setName(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="ce">E-mail</Label><Input id="ce" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></div>
                <div className="space-y-2"><Label htmlFor="cs">Senha (mínimo 8 caracteres)</Label><Input id="cs" type="password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></div>
                <Button type="submit" className="w-full" disabled={busy}>Criar conta</Button>
                <p className="text-center text-xs text-muted-foreground">Depois de entrar, digite o código de convite que a clínica enviou.</p>
              </form>
            </TabsContent>
          </Tabs>
        </div>
      </div>
    </div>
  );
}
