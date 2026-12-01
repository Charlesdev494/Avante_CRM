import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { FileCheck2, Upload } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useMyRoles } from "@/lib/auth";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/_authenticated/instrumentos")({
  head: () => ({
    meta: [
      { title: "Instrumentos e licenças — AVANTE Dashboard" },
      { name: "description", content: "Licença de cada questionário, termo de autorização e substituto de acesso livre." },
      { property: "og:title", content: "Instrumentos e licenças — AVANTE Dashboard" },
      { property: "og:description", content: "Licença de cada questionário, termo de autorização e substituto de acesso livre." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: InstrumentosPage,
});

const LICENCAS = [
  { v: "livre", l: "Livre" },
  { v: "permissao_gratuita", l: "Permissão gratuita" },
  { v: "verificar", l: "Verificar" },
  { v: "paga", l: "Paga (desativado)" },
];

type Row = { id: string; name: string; panel: string; active: boolean; licenca: string; permissao_arquivo: string | null; substituto: string | null };

function InstrumentosPage() {
  const { hasRole } = useMyRoles();
  const canEdit = hasRole("medico") || hasRole("admin");
  const qc = useQueryClient();
  const { data: rows = [] } = useQuery({
    queryKey: ["instrument_licenses"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("questionnaire_instruments")
        .select("id, name, panel, active, licenca, permissao_arquivo, substituto")
        .order("panel")
        .order("name");
      if (error) throw error;
      return (data ?? []) as Row[];
    },
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["instrument_licenses"] });

  async function upd(id: string, patch: Partial<Row>) {
    const { error } = await supabase.from("questionnaire_instruments").update(patch).eq("id", id);
    if (error) toast.error("Não foi possível salvar", { description: error.message });
    refresh();
  }
  async function upload(r: Row, file: File) {
    const path = `${r.id}/${Date.now()}-${file.name.replace(/[^\w.-]+/g, "_")}`;
    const { error } = await supabase.storage.from("instrument-licenses").upload(path, file);
    if (error) return void toast.error("Falha no envio", { description: error.message });
    await upd(r.id, { permissao_arquivo: path });
    toast.success("Termo de autorização anexado");
  }
  async function abrir(path: string) {
    const { data, error } = await supabase.storage.from("instrument-licenses").createSignedUrl(path, 300);
    if (error || !data) return void toast.error("Não foi possível abrir o arquivo");
    window.open(data.signedUrl, "_blank");
  }

  return (
    <div className="mx-auto max-w-5xl p-6">
      <h1 className="font-display text-2xl font-extrabold text-primary">Instrumentos e licenças</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        Licença paga = desativado e não enviado. Ao enviar um link, instrumento desativado é trocado pelo substituto. Avaliações antigas continuam no histórico com o nome original ("instrumento alterado").
      </p>
      <div className="mt-4 overflow-x-auto rounded-xl border border-border">
        <table className="w-full text-sm">
          <thead className="bg-muted/50 text-left text-xs text-muted-foreground">
            <tr>
              <th className="p-2">Instrumento</th>
              <th className="p-2">Painel</th>
              <th className="p-2">Licença</th>
              <th className="p-2">Ativo</th>
              <th className="p-2">Substituto</th>
              <th className="p-2">Autorização</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.id} className={`border-t border-border ${r.licenca === "paga" ? "opacity-60" : ""}`}>
                <td className="p-2 font-medium">{r.name}</td>
                <td className="p-2 text-xs text-muted-foreground">{r.panel}</td>
                <td className="p-2">
                  <select
                    disabled={!canEdit}
                    className="rounded border border-input bg-background px-1 py-0.5 text-xs"
                    value={r.licenca}
                    onChange={(e) => upd(r.id, { licenca: e.target.value })}
                  >
                    {LICENCAS.map((l) => <option key={l.v} value={l.v}>{l.l}</option>)}
                  </select>
                </td>
                <td className="p-2">
                  <Switch
                    checked={r.active}
                    disabled={!canEdit || r.licenca === "paga"}
                    onCheckedChange={(v) => upd(r.id, { active: v })}
                    aria-label={`Ativar ${r.name}`}
                  />
                </td>
                <td className="p-2 text-xs">{r.substituto ?? "—"}</td>
                <td className="p-2">
                  <div className="flex items-center gap-2">
                    {r.permissao_arquivo && (
                      <button className="text-primary" onClick={() => abrir(r.permissao_arquivo!)} title="Abrir termo">
                        <FileCheck2 className="size-4" />
                      </button>
                    )}
                    {canEdit && r.licenca === "permissao_gratuita" && (
                      <label className="cursor-pointer text-muted-foreground" title="Anexar e-mail ou termo de autorização">
                        <Upload className="size-4" />
                        <input type="file" className="hidden" accept=".pdf,.png,.jpg,.jpeg,.eml,.msg" onChange={(e) => e.target.files?.[0] && upload(r, e.target.files[0])} />
                      </label>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
