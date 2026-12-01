import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { ClinicalReferencesCard } from "@/components/ClinicalReferencesCard";
import {
  useDeleteMessageTemplate,
  useMessageTemplates,
  useSaveMessageTemplate,
  useSaveTaskTypeConfig,
  useTaskTypeConfigs,
  type MessageTemplate,
} from "@/lib/data";
import { useMyRoles, useSessionUser } from "@/lib/auth";
import { useDigestSettings, useSaveDigestSettings } from "@/lib/screening-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { toast } from "sonner";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({
    meta: [
      { title: "Configurações — AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Cadastro de tipos de tarefa, prazos padrão e modelos de mensagens usados pela equipe da clínica.",
      },
      { property: "og:title", content: "Configurações da central" },
      {
        property: "og:description",
        content: "Tipos de tarefa, prazos padrão e modelos de mensagens.",
      },
    ],
  }),
  component: Configuracoes,
});

function Configuracoes() {
  const { can, isLoading, hasRole } = useMyRoles();

  if (isLoading) {
    return (
      <AppShell>
        <p className="text-sm text-muted-foreground">Carregando...</p>
      </AppShell>
    );
  }

  if (!can("admin.config")) {
    return (
      <AppShell>
        <h1 className="font-display text-2xl font-extrabold text-primary">Configurações</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Apenas o administrador pode alterar tipos de tarefa, prazos e modelos de mensagens. Abaixo
          você ajusta o seu resumo semanal por e-mail.
        </p>
        <div className="mt-6 max-w-xl">
          <DigestCard />
        </div>
        {hasRole("medico") && (
          <div className="mt-6 grid gap-6 lg:grid-cols-2">
            <ClinicalReferencesCard />
          </div>
        )}
      </AppShell>
    );
  }

  return (
    <AppShell>
      <h1 className="font-display text-2xl font-extrabold text-primary">Configurações</h1>
      <p className="text-sm text-muted-foreground">
        Tipos de tarefa, prazos padrão, modelos de mensagens e resumo semanal por e-mail.
      </p>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <DigestCard />
        <TaskTypesCard />
        <TemplatesCard />
        <ClinicalReferencesCard />
      </div>
    </AppShell>
  );
}

/** Preferência de resumo semanal por e-mail da pessoa conectada. */
function DigestCard() {
  const { email } = useSessionUser();
  const { roles } = useMyRoles();
  const { data: settings } = useDigestSettings();
  const save = useSaveDigestSettings();
  const podeGeral = roles.includes("medico") || roles.includes("admin");

  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [scope, setScope] = useState<"meus_pacientes" | "geral" | "executivo" | null>(null);
  const [mail, setMail] = useState<string | null>(null);

  const ativo = enabled ?? settings?.enabled ?? false;
  const escopo = scope ?? settings?.scope ?? "meus_pacientes";
  const destino = mail ?? settings?.email ?? email ?? "";

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-lg font-bold text-primary">Resumo semanal por e-mail</h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Toda segunda-feira enviamos o panorama da semana para o e-mail escolhido.
      </p>

      <div className="mt-4 space-y-4">
        <div className="flex items-center justify-between gap-3">
          <Label htmlFor="digest-on">Quero receber o resumo</Label>
          <Switch id="digest-on" checked={ativo} onCheckedChange={setEnabled} />
        </div>

        <div>
          <Label htmlFor="digest-mail">E-mail</Label>
          <Input
            id="digest-mail"
            type="email"
            value={destino}
            onChange={(e) => setMail(e.target.value)}
            placeholder="voce@clinica.com.br"
          />
        </div>

        <div>
          <Label>Conteúdo</Label>
          <div className="mt-1 flex flex-wrap gap-2">
            <Button
              type="button"
              size="sm"
              variant={escopo === "meus_pacientes" ? "default" : "outline"}
              onClick={() => setScope("meus_pacientes")}
            >
              Meus pacientes
            </Button>
            {podeGeral && (
              <Button
                type="button"
                size="sm"
                variant={escopo === "geral" ? "default" : "outline"}
                onClick={() => setScope("geral")}
              >
                Panorama geral
              </Button>
            )}
            {podeGeral && (
              <Button
                type="button"
                size="sm"
                variant={escopo === "executivo" ? "default" : "outline"}
                onClick={() => setScope("executivo")}
              >
                Painel executivo
              </Button>
            )}
          </div>
        </div>

        <Button
          disabled={save.isPending}
          onClick={async () => {
            if (!destino.trim()) {
              toast.error("Informe um e-mail para receber o resumo.");
              return;
            }
            try {
              await save.mutateAsync({ email: destino.trim(), enabled: ativo, scope: escopo });
              toast.success("Preferência salva.");
            } catch {
              toast.error("Não foi possível salvar.");
            }
          }}
        >
          Salvar preferência
        </Button>
      </div>
    </section>
  );
}

function TaskTypesCard() {
  const { data: configs = [] } = useTaskTypeConfigs();
  const save = useSaveTaskTypeConfig();

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-lg font-bold text-primary">Tipos de tarefa e prazos</h2>
      <div className="mt-3 space-y-2">
        {configs.map((c) => (
          <div
            key={c.id}
            className="grid grid-cols-[minmax(0,1fr)_5rem_auto] items-center gap-3 rounded-lg border border-border p-3"
          >
            <Input
              defaultValue={c.label}
              onBlur={(e) => {
                if (e.target.value !== c.label) {
                  void save.mutateAsync({ id: c.id, label: e.target.value });
                  toast.success("Tipo atualizado");
                }
              }}
            />
            <Input
              type="number"
              min={0}
              defaultValue={c.default_days}
              title="Prazo padrão em dias"
              onBlur={(e) => {
                const days = Number(e.target.value);
                if (days !== c.default_days) {
                  void save.mutateAsync({ id: c.id, default_days: days });
                  toast.success("Prazo atualizado");
                }
              }}
            />
            <Switch
              checked={c.active}
              onCheckedChange={(v) => void save.mutateAsync({ id: c.id, active: v })}
            />
          </div>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        O prazo padrão em dias é sugerido automaticamente ao criar uma ação desse tipo.
      </p>
    </section>
  );
}

function TemplatesCard() {
  const { data: templates = [] } = useMessageTemplates();
  const save = useSaveMessageTemplate();
  const remove = useDeleteMessageTemplate();
  const [form, setForm] = useState({ title: "", channel: "whatsapp", body: "" });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim() || !form.body.trim()) return;
    await save.mutateAsync(form as Partial<MessageTemplate>);
    setForm({ title: "", channel: "whatsapp", body: "" });
    toast.success("Modelo cadastrado");
  }

  return (
    <section className="rounded-xl border border-border bg-card p-4">
      <h2 className="font-display text-lg font-bold text-primary">Modelos de mensagens</h2>
      <form onSubmit={submit} className="mt-3 space-y-2 rounded-lg border border-border p-3">
        <div className="space-y-1">
          <Label htmlFor="tpl-title">Título</Label>
          <Input
            id="tpl-title"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Ex.: Lembrete de exame"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tpl-body">Mensagem</Label>
          <Textarea
            id="tpl-body"
            rows={3}
            value={form.body}
            onChange={(e) => setForm({ ...form, body: e.target.value })}
          />
        </div>
        <Button type="submit" size="sm" variant="outline" className="w-full">
          <Plus className="size-4" /> Cadastrar modelo
        </Button>
      </form>

      <ul className="mt-4 space-y-2">
        {templates.map((t) => (
          <li key={t.id} className="rounded-lg border border-border p-3">
            <div className="flex items-start justify-between gap-2">
              <p className="text-sm font-semibold text-primary">{t.title}</p>
              <Button
                size="icon"
                variant="ghost"
                onClick={() => void remove.mutateAsync(t.id)}
                aria-label="Excluir modelo"
              >
                <Trash2 className="size-4" />
              </Button>
            </div>
            <p className="mt-1 whitespace-pre-wrap text-sm text-muted-foreground">{t.body}</p>
          </li>
        ))}
        {templates.length === 0 ? (
          <li className="text-sm text-muted-foreground">Nenhum modelo cadastrado.</li>
        ) : null}
      </ul>
    </section>
  );
}
