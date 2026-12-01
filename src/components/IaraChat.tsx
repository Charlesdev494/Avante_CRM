import { useState } from "react";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { MessageCircleHeart } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import {
  Conversation,
  ConversationContent,
  ConversationEmptyState,
  ConversationScrollButton,
} from "@/components/ai-elements/conversation";
import { Message, MessageContent, MessageResponse } from "@/components/ai-elements/message";
import {
  PromptInput,
  PromptInputTextarea,
  PromptInputFooter,
  PromptInputSubmit,
} from "@/components/ai-elements/prompt-input";
import { Shimmer } from "@/components/ai-elements/shimmer";

const EXEMPLOS = [
  "Boa noite, vocês atendem dor na coluna? Quanto custa a consulta?",
  "Tenho fibromialgia há 6 anos, ainda tem horário essa semana?",
  "Vocês atendem pela Unimed em Divinópolis?",
  "Estou com uma dor muito forte agora, o que eu faço?",
];

/** Bancada de teste da secretária virtual IARA. */
export function IaraChat({
  contexto,
  foraDoHorario,
  medico,
  bio,
  valores,
  unidades,
}: {
  contexto: string;
  foraDoHorario: boolean;
  medico?: string;
  bio?: string;
  valores?: string;
  unidades?: string[];
}) {
  const [input, setInput] = useState("");

  const { messages, sendMessage, status, error } = useChat({
    id: "iara-teste",
    transport: new DefaultChatTransport({
      api: "/api/iara",
      headers: async () => {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        return token ? { Authorization: `Bearer ${token}` } : {};
      },
      body: () => ({
        contexto,
        forcarForaDoHorario: foraDoHorario,
        medico,
        bio,
        valores,
        unidades,
      }),
    }),
    onError: (err: Error) => toast.error("IARA não respondeu", { description: err.message }),
  });

  const busy = status === "submitted" || status === "streaming";

  async function submit(text: string) {
    const clean = text.trim();
    if (!clean || busy) return;
    setInput("");
    await sendMessage({
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text: clean }],
    } as UIMessage);
  }

  return (
    <section className="flex h-[60vh] flex-col rounded-xl border border-border bg-card">
      <Conversation className="flex-1">
        <ConversationContent>
          {messages.length === 0 ? (
            <ConversationEmptyState
              icon={<MessageCircleHeart className="size-8 text-primary" />}
              title="Converse como se fosse um paciente"
              description="Teste as respostas da IARA antes de conectar o WhatsApp."
            >
              <div className="mt-3 grid w-full gap-2">
                {EXEMPLOS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => void submit(e)}
                    className="rounded-lg border border-border px-3 py-2 text-left text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                  >
                    {e}
                  </button>
                ))}
              </div>
            </ConversationEmptyState>
          ) : (
            messages.map((message) => (
              <Message from={message.role} key={message.id}>
                <MessageContent>
                  {message.parts.map((part, i) =>
                    part.type === "text" ? (
                      <MessageResponse key={`${message.id}-${i}`}>{part.text}</MessageResponse>
                    ) : null,
                  )}
                </MessageContent>
              </Message>
            ))
          )}
          {status === "submitted" ? <Shimmer>IARA está digitando...</Shimmer> : null}
          {error ? (
            <p className="text-xs text-status-late">Não foi possível responder agora. Tente novamente.</p>
          ) : null}
        </ConversationContent>
        <ConversationScrollButton />
      </Conversation>

      <div className="border-t border-border p-3">
        <PromptInput
          onSubmit={(_m, event) => {
            event.preventDefault();
            void submit(input);
          }}
        >
          <PromptInputTextarea
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Escreva como um paciente escreveria..."
          />
          <PromptInputFooter className="justify-end">
            <PromptInputSubmit status={status} disabled={busy || !input.trim()} />
          </PromptInputFooter>
        </PromptInput>
      </div>
    </section>
  );
}
