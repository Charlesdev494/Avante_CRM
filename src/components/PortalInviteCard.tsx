import { useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Smartphone } from "lucide-react";
import { toast } from "sonner";
import { createPortalInvite } from "@/lib/portal.functions";
import { Button } from "@/components/ui/button";

/** Gera o código para o paciente ligar a conta dele no aplicativo e abre o WhatsApp com o convite. */
export function PortalInviteCard({ patientId, phone }: { patientId: string; phone?: string | null }) {
  const invite = useServerFn(createPortalInvite);
  const [code, setCode] = useState<string | null>(null);
  async function gerar() {
    try {
      const r = await invite({ data: { patientId } });
      setCode(r.code);
    } catch (e) {
      toast.error("Não foi possível gerar", { description: e instanceof Error ? e.message : undefined });
    }
  }
  const msg = code
    ? `Olá! Sua área no aplicativo AVANTE está pronta. Crie sua conta em ${window.location.origin}/entrar-paciente e, depois de entrar, digite o código ${code}.`
    : "";
  const digits = (phone ?? "").replace(/\D/g, "");
  return (
    <div className="flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-3 text-sm">
      <Smartphone className="size-4 text-primary" />
      <span className="font-semibold text-primary">Aplicativo do paciente</span>
      {code ? (
        <>
          <span>Código: <strong className="font-mono">{code}</strong></span>
          <Button size="sm" variant="outline" asChild>
            <a href={`https://wa.me/${digits ? (digits.startsWith("55") ? digits : "55" + digits) : ""}?text=${encodeURIComponent(msg)}`} target="_blank" rel="noopener noreferrer">Enviar pelo WhatsApp</a>
          </Button>
        </>
      ) : (
        <Button size="sm" variant="outline" onClick={() => void gerar()}>Gerar convite</Button>
      )}
    </div>
  );
}
