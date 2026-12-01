import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { BookOpen, CalendarDays, ClipboardList, FileText, HeartPulse, LogOut } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { getPortalData, linkPatientAccount } from "@/lib/portal.functions";
import { formatDate } from "@/lib/domain";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export const Route = createFileRoute("/_authenticated/portal")({
  head: () => ({
    meta: [
      { title: "Minha área — AVANTE" },
      { name: "description", content: "Orientações, relatórios, questionários e agenda do paciente AVANTE." },
      { property: "og:title", content: "Minha área — AVANTE" },
      { property: "og:description", content: "Área pessoal do paciente na clínica AVANTE." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Portal,
});

function Section({ icon, title, children }: { icon: React.ReactNode; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="mb-3 flex items-center gap-2 font-display text-base font-bold text-primary">{icon} {title}</h2>
      {children}
    </section>
  );
}

function Portal() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const fetchData = useServerFn(getPortalData);
  const link = useServerFn(linkPatientAccount);
  const [code, setCode] = useState("");
  const [open, setOpen] = useState<string | null>(null);
  const { data, isLoading } = useQuery({ queryKey: ["portal"], queryFn: () => fetchData() });

  async function sair() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/entrar-paciente", replace: true });
  }

  async function ligar(e: React.FormEvent) {
    e.preventDefault();
    try {
      await link({ data: { code } });
      toast.success("Conta ligada à sua ficha");
      void qc.invalidateQueries({ queryKey: ["portal"] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Código inválido");
    }
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="bg-primary text-primary-foreground">
        <div className="mx-auto flex max-w-3xl items-center justify-between px-4 py-3">
          <span className="flex items-center gap-2 font-display font-bold"><HeartPulse className="size-5" /> AVANTE</span>
          <Button size="sm" variant="secondary" onClick={() => void sair()}><LogOut className="size-4" /> Sair</Button>
        </div>
      </header>
      <main className="mx-auto grid max-w-3xl gap-4 px-4 py-6">
        {isLoading ? (
          <p className="text-sm text-muted-foreground">Carregando...</p>
        ) : !data?.linked ? (
          <form onSubmit={ligar} className="grid gap-3 rounded-xl border border-border bg-card p-4">
            <h1 className="font-display text-lg font-bold text-primary">Digite o código de convite</h1>
            <p className="text-sm text-muted-foreground">A clínica envia um código para ligar sua conta à sua ficha. Só assim suas informações aparecem aqui.</p>
            <Input value={code} placeholder="ABCD-EFGH" onChange={(e) => setCode(e.target.value)} required />
            <Button type="submit">Confirmar</Button>
          </form>
        ) : (
          <>
            <h1 className="font-display text-xl font-bold text-primary">Olá, {data.nome}</h1>

            <Section icon={<ClipboardList className="size-4" />} title="Para responder">
              {data.pendentes.length === 0 && !data.diarioCefaleia ? (
                <p className="text-sm text-muted-foreground">Nada pendente agora.</p>
              ) : (
                <div className="grid gap-2">
                  {data.diarioCefaleia && (
                    <Button asChild variant="outline" className="justify-start"><a href={data.diarioCefaleia}>Diário da dor de cabeça (hoje)</a></Button>
                  )}
                  {data.pendentes.map((p) => (
                    <Button key={p.url} asChild variant="outline" className="h-auto justify-start whitespace-normal py-2 text-left">
                      <a href={p.url}>{p.nome}<span className="ml-auto text-xs text-muted-foreground">até {formatDate(p.ate)}</span></a>
                    </Button>
                  ))}
                </div>
              )}
            </Section>

            <Section icon={<CalendarDays className="size-4" />} title="Minha agenda e plano">
              {data.agenda.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma data marcada.</p>
              ) : (
                <ul className="grid gap-1 text-sm">
                  {data.agenda.map((a, i) => (
                    <li key={i} className="flex gap-3 border-b border-border py-1 last:border-0"><span className="w-24 shrink-0 font-semibold">{formatDate(a.data)}</span>{a.o_que}</li>
                  ))}
                </ul>
              )}
            </Section>

            <Section icon={<FileText className="size-4" />} title="Meus relatórios">
              {data.relatorios.length === 0 ? (
                <p className="text-sm text-muted-foreground">Seus relatórios aparecem aqui depois de revisados pela equipe.</p>
              ) : (
                <div className="grid gap-2">
                  {data.relatorios.map((r, i) => (
                    <div key={i} className="rounded-lg border border-border">
                      <button className="flex w-full justify-between p-3 text-left text-sm font-semibold" onClick={() => setOpen(open === `r${i}` ? null : `r${i}`)}>
                        {r.titulo}<span className="text-xs font-normal text-muted-foreground">{formatDate(String(r.data))}</span>
                      </button>
                      {open === `r${i}` && <div className="whitespace-pre-wrap border-t border-border p-3 text-sm">{r.texto.replace(/\*\*/g, "")}</div>}
                    </div>
                  ))}
                </div>
              )}
            </Section>

            <Section icon={<BookOpen className="size-4" />} title="Orientações sobre o seu problema">
              {data.orientacoes.length === 0 ? (
                <p className="text-sm text-muted-foreground">A clínica ainda vai publicar orientações para você.</p>
              ) : (
                data.orientacoes.map((o, i) => (
                  <article key={i} className="mb-3 last:mb-0">
                    <h3 className="font-semibold">{o.titulo}</h3>
                    <p className="whitespace-pre-wrap text-sm text-muted-foreground">{o.texto}</p>
                  </article>
                ))
              )}
            </Section>
          </>
        )}
      </main>
    </div>
  );
}
