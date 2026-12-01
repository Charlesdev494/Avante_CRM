import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Clock, MessageCircleHeart, ShieldAlert } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { SectionTabs, IA_TABS } from "@/components/SectionTabs";
import { IaraChat } from "@/components/IaraChat";
import { IaraTraining } from "@/components/IaraTraining";
import { useIaraTraining } from "@/lib/data";
import { MANUAL_CULTURA, MANUAL_CULTURA_TITULO } from "@/lib/clinic-culture-manual";

import {
  DIAS,
  DR_CHARLES,
  HORARIO_PADRAO,
  VALORES,
  foraDoHorario,
  proximoAtendimento,
} from "@/lib/iara";
import { Button } from "@/components/ui/button";

const CONTEXTO_PADRAO = [
  "Unidade INOR — Rua Paraíba, 140, Centro, Divinópolis/MG. Consulta particular R$ 600. Atende também Unimed, em dias específicos de agenda.",
  "Unidade Singular — Rua Maria Monteiro, 968, Cambuí, Campinas/SP. Consulta particular R$ 1.000. Somente particular.",
  "Pacientes que moram em Minas Gerais são atendidos em Divinópolis; pacientes de outros estados, em Campinas. Se o paciente pedir outra unidade, respeite a escolha dele.",
  "Informe endereço e valor de uma unidade só, nunca os dois na mesma resposta.",
  "A clínica trabalha com planos de acompanhamento (articulações, cefaleia, fibromialgia, coluna) com parcelamento.",
].join("\n");

const UNIDADES = ["Campinas", "Divinópolis"];

export const Route = createFileRoute("/_authenticated/iara")({
  head: () => ({
    meta: [
      { title: "IARA — secretária virtual | AVANTE Dashboard" },
      {
        name: "description",
        content:
          "Configure e teste a IARA, secretária virtual que atende os pacientes fora do horário comercial da clínica.",
      },
      { property: "og:title", content: "IARA — secretária virtual" },
      {
        property: "og:description",
        content:
          "Atendimento acolhedor fora do horário comercial, com registro automático do contato.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: IaraPage,
});

function IaraPage() {
  const [contexto, setContexto] = useState(CONTEXTO_PADRAO);
  const { data: treinamento } = useIaraTraining();

  const contextoCompleto = useMemo(() => {
    const aprendido = (treinamento ?? [])
      .filter((t) => t.resposta?.trim())
      .map((t) => `- ${t.pergunta}\n  ${t.resposta.trim()}`)
      .join("\n");
    return aprendido ? `${contexto}\n\nTreinamento da equipe:\n${aprendido}` : contexto;
  }, [contexto, treinamento]);

  const agora = useMemo(() => new Date(), []);
  const foraAgora = foraDoHorario(agora);
  const [simularFora, setSimularFora] = useState(true);

  return (
    <AppShell>
      <SectionTabs tabs={IA_TABS} />
      <div className="space-y-6">
        <header className="space-y-1">
          <h1 className="flex items-center gap-2 text-2xl font-semibold text-primary">
            <MessageCircleHeart className="size-6" /> IARA — secretária virtual
          </h1>
          <p className="text-sm text-muted-foreground">
            Neste início a IARA responde apenas com as informações do Dr. Charles Oliveira. Outros
            perfis de médico poderão ser criados mais adiante.
          </p>
        </header>

        <div className="grid gap-4 lg:grid-cols-3">
          <article className="rounded-xl border border-border bg-card p-4">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
              <Clock className="size-4" /> Situação agora
            </h2>
            <p className="mt-2 text-sm text-foreground">
              {foraAgora
                ? "Fora do horário — IARA responde."
                : "Horário comercial — a equipe atende."}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Retorno humano: {proximoAtendimento(agora)}
            </p>
            <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
              {Object.entries(HORARIO_PADRAO).map(([dia, faixa]) => (
                <li key={dia}>
                  {DIAS[Number(dia)]}:{" "}
                  {faixa ? `${faixa.inicio} às ${faixa.fim}` : "sem atendimento humano"}
                </li>
              ))}
            </ul>
          </article>

          <article className="rounded-xl border border-border bg-card p-4 lg:col-span-2">
            <h2 className="text-sm font-semibold text-primary">Quem a IARA representa</h2>
            <p className="mt-2 whitespace-pre-line text-xs text-muted-foreground">{DR_CHARLES}</p>
            <h3 className="mt-3 text-xs font-semibold text-foreground">
              Valores que guiam as respostas
            </h3>
            <p className="mt-1 whitespace-pre-line text-xs text-muted-foreground">{VALORES}</p>
          </article>
        </div>

        <details className="rounded-xl border border-border bg-card p-4">
          <summary className="cursor-pointer text-sm font-semibold text-primary">
            {MANUAL_CULTURA_TITULO}
          </summary>
          <p className="mt-1 text-xs text-muted-foreground">
            A IARA já segue este manual em todas as respostas: missão, princípios, jornada do
            paciente, papéis e condutas que não são aceitas.
          </p>
          <p className="mt-3 whitespace-pre-line text-xs text-muted-foreground">
            {MANUAL_CULTURA}
          </p>
        </details>

        <IaraTraining
          unitId={null}
          onContexto={(texto) => {
            setContexto(`${CONTEXTO_PADRAO}\n\nTreinamento da equipe:\n${texto}`.trim());
          }}
        />

        <article className="rounded-xl border border-border bg-card p-4">
          <h2 className="text-sm font-semibold text-primary">
            Informações da clínica que a IARA pode usar
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Edite livremente: valores, unidades, convênios e regras de agenda. A IARA só informa o
            que estiver aqui.
          </p>
          <textarea
            value={contexto}
            onChange={(e) => setContexto(e.target.value)}
            rows={6}
            className="mt-3 w-full rounded-lg border border-border bg-background p-3 text-sm"
          />
        </article>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="sm"
            variant={simularFora ? "default" : "outline"}
            onClick={() => setSimularFora(true)}
          >
            Testar fora do horário
          </Button>
          <Button
            size="sm"
            variant={simularFora ? "outline" : "default"}
            onClick={() => setSimularFora(false)}
          >
            Testar em horário comercial
          </Button>
        </div>

        <IaraChat
          contexto={contextoCompleto}
          foraDoHorario={simularFora}
          medico="Dr. Charles Oliveira"
          bio={DR_CHARLES}
          valores={VALORES}
          unidades={UNIDADES}
        />

        <article className="rounded-xl border border-border bg-card p-4">
          <h2 className="flex items-center gap-2 text-sm font-semibold text-primary">
            <ShieldAlert className="size-4" /> Conectar ao WhatsApp
          </h2>
          <p className="mt-2 text-xs text-muted-foreground">
            A IARA já tem um canal pronto para receber as mensagens do WhatsApp por qualquer
            integrador (Z-API, 360dialog, Twilio, n8n). Basta enviar cada mensagem recebida para o
            endereço abaixo, com a chave de segurança já criada. Cada contato novo vira lead
            automaticamente no CRM.
          </p>
          <pre className="mt-3 overflow-x-auto rounded-lg bg-muted p-3 text-[11px] text-foreground">
            {`POST /api/public/iara
x-iara-token: (chave IARA_WEBHOOK_TOKEN)
{ "nome": "Maria", "telefone": "37999998888", "mensagem": "Boa noite, atendem coluna?" }
→ { "resposta": "...", "fora_do_horario": true, "lead_id": "..." }`}
          </pre>
        </article>
      </div>
    </AppShell>
  );
}
