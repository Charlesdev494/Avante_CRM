import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { Activity, ShieldCheck } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Acesso da equipe — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Entre na AVANTE Dashboard para acompanhar tarefas, exames, propostas e agendamentos da clínica de dor.",
      },
      { property: "og:title", content: "Acesso da equipe — AVANTE Dashboard" },
      {
        property: "og:description",
        content: "Área restrita da equipe da clínica de tratamento da dor.",
      },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fullName, setFullName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [recovering, setRecovering] = useState(false);
  const [recoverySent, setRecoverySent] = useState(false);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) navigate({ to: "/crm", replace: true });
    });
  }, [navigate]);

  async function doSignIn(mail: string, pass: string) {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email: mail, password: pass });
    setLoading(false);
    if (error) {
      toast.error("Não foi possível entrar", { description: error.message });
      return;
    }
    navigate({ to: "/crm", replace: true });
  }

  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    await doSignIn(email, password);
  }

  // Esqueci minha senha: o Supabase manda um link que abre /redefinir-senha.
  // Essa URL precisa constar em Authentication > URL Configuration > Redirect URLs.
  async function sendRecovery(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: `${window.location.origin}/redefinir-senha?equipe=1`,
    });
    setLoading(false);
    if (error) {
      toast.error("Não foi possível enviar o link", { description: error.message });
      return;
    }
    setRecoverySent(true);
  }

  async function signUp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: window.location.origin,
        data: { full_name: fullName, job_title: jobTitle },
      },
    });
    setLoading(false);
    if (error) {
      toast.error("Não foi possível criar o acesso", { description: error.message });
      return;
    }
    if (!data.session) {
      toast.success("Confirme seu e-mail", {
        description: "Enviamos um link de confirmação para concluir o cadastro.",
      });
      return;
    }
    navigate({ to: "/crm", replace: true });
  }

  // Login Google direto no Supabase (o broker da Lovable só funciona dentro dela).
  // O Google precisa estar ativo em Authentication > Providers, e esta URL
  // precisa constar em Authentication > URL Configuration > Redirect URLs.
  // Na volta, o useEffect acima encontra a sessão e leva para /crm.
  async function signInWithGoogle() {
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth` },
    });
    if (error) toast.error("Falha no acesso com Google", { description: error.message });
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-primary px-4 py-10">
      <div className="w-full max-w-md">
        <Link to="/" className="mb-6 flex items-center justify-center gap-2 text-primary-foreground">
          <Activity className="size-5" />
          <span className="font-display text-lg font-bold">AVANTE Dashboard</span>
        </Link>
        <div className="rounded-xl border border-border bg-card p-6 shadow-lg">
          {recovering ? (
            <div className="space-y-4">
              <div>
                <h1 className="font-display text-lg font-bold text-primary">Recuperar senha</h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  Digite o e-mail do seu acesso. Enviaremos um link para você criar uma nova senha.
                </p>
              </div>
              {recoverySent ? (
                <p className="rounded-lg border border-border bg-muted/40 p-3 text-sm">
                  Se existir um acesso com <strong>{email.trim()}</strong>, o link já foi enviado.
                  Confira a caixa de entrada e o spam. O link vale por 1 hora.
                </p>
              ) : (
                <form onSubmit={sendRecovery} className="space-y-4">
                  <div className="space-y-2">
                    <Label htmlFor="recovery-email">E-mail</Label>
                    <Input
                      id="recovery-email"
                      type="email"
                      required
                      autoFocus
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                  </div>
                  <Button type="submit" className="w-full" disabled={loading}>
                    {loading ? "Enviando..." : "Enviar link"}
                  </Button>
                </form>
              )}
              <Button variant="ghost" className="w-full" onClick={() => setRecovering(false)}>
                Voltar para o login
              </Button>
            </div>
          ) : (
          <>
          <Tabs defaultValue="entrar">
            <TabsList className="grid w-full grid-cols-2">
              <TabsTrigger value="entrar">Entrar</TabsTrigger>
              <TabsTrigger value="criar">Criar acesso</TabsTrigger>
            </TabsList>

            <TabsContent value="entrar">
              <form onSubmit={signIn} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="email">E-mail</Label>
                  <Input id="email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password">Senha</Label>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  Entrar
                </Button>
                <button
                  type="button"
                  className="block w-full text-center text-sm font-medium text-primary underline-offset-4 hover:underline"
                  onClick={() => {
                    setRecovering(true);
                    setRecoverySent(false);
                  }}
                >
                  Esqueci minha senha
                </button>
              </form>
            </TabsContent>

            <TabsContent value="criar">
              <form onSubmit={signUp} className="space-y-4 pt-4">
                <div className="space-y-2">
                  <Label htmlFor="name">Nome completo</Label>
                  <Input id="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="job">Função na clínica</Label>
                  <Input
                    id="job"
                    placeholder="Recepção, enfermagem, comercial..."
                    value={jobTitle}
                    onChange={(e) => setJobTitle(e.target.value)}
                  />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="email2">E-mail</Label>
                  <Input id="email2" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="password2">Senha</Label>
                  <Input
                    id="password2"
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                <Button type="submit" className="w-full" disabled={loading}>
                  Criar acesso
                </Button>
              </form>
            </TabsContent>
          </Tabs>

          <div className="my-5 flex items-center gap-3 text-xs text-muted-foreground">
            <span className="h-px flex-1 bg-border" />
            ou
            <span className="h-px flex-1 bg-border" />
          </div>
          <Button variant="outline" className="w-full" onClick={signInWithGoogle}>
            Continuar com Google
          </Button>
          </>
          )}

          <p className="mt-5 flex items-start gap-2 text-xs text-muted-foreground">
            <ShieldCheck className="mt-0.5 size-4 shrink-0" />
            Acesso restrito à equipe. Esta ferramenta não armazena anamnese, exame físico, prescrição
            ou evolução clínica.
          </p>
        </div>
      </div>
    </div>
  );
}
