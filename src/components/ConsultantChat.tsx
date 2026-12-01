import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useChat } from "@ai-sdk/react";
import { DefaultChatTransport, type UIMessage } from "ai";
import { Link, useNavigate } from "@tanstack/react-router";
import { BotMessageSquare, Plus, Trash2, Copy } from "lucide-react";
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
import { Button } from "@/components/ui/button";
import {
  useAiMessages,
  useAiThreads,
  useCreateAiThread,
  useDeleteAiThread,
  saveAiMessage,
  ensureThreadTitle,
  messageText,
} from "@/lib/ai-consultant";

const SUGESTOES = [
  "O paciente disse que precisa conversar com a esposa antes de decidir. Como respondo?",
  "Monte a fala do contato do dia 3 para um paciente que achou o valor alto.",
  "Como orientar a enfermeira a explicar o pacote de coluna sem pressionar?",
  "O paciente sumiu depois do orçamento. Qual a melhor abordagem agora?",
];

export function ConsultantChat({ threadId }: { threadId: string }) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { data: threads = [] } = useAiThreads();
  const createThread = useCreateAiThread();
  const deleteThread = useDeleteAiThread();
  const { data: initialMessages, isLoading } = useAiMessages(threadId);
  const [input, setInput] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const { messages, sendMessage, status, error } = useChat({
    id: threadId,
    messages: initialMessages ?? [],
    transport: new DefaultChatTransport({
      api: "/api/chat",
      headers: async () => {
        const { data } = await supabase.auth.getSession();
        const token = data.session?.access_token;
        return token ? { Authorization: `Bearer ${token}` } : {};
      },
    }),
    onFinish: ({ message }: { message: UIMessage }) => {
      void saveAiMessage(threadId, message).catch(() =>
        toast.error("Não foi possível salvar a resposta da IA."),
      );
    },
    onError: (err: Error) => toast.error("A consultora IA não respondeu", { description: err.message }),
  });

  useEffect(() => {
    textareaRef.current?.focus();
  }, [threadId, status]);

  async function submit(text: string) {
    const clean = text.trim();
    if (!clean || status === "submitted" || status === "streaming") return;
    setInput("");
    const userMessage: UIMessage = {
      id: crypto.randomUUID(),
      role: "user",
      parts: [{ type: "text", text: clean }],
    };
    void saveAiMessage(threadId, userMessage).catch(() => undefined);
    void ensureThreadTitle(threadId, clean)
      .then(() => queryClient.invalidateQueries({ queryKey: ["ai-threads"] }))
      .catch(() => undefined);
    await sendMessage(userMessage);
  }

  async function novaConversa() {
    const id = await createThread.mutateAsync(undefined);
    void navigate({ to: "/consultor/$threadId", params: { threadId: id } });
  }

  const busy = status === "submitted" || status === "streaming";

  return (
    <div className="grid gap-4 lg:grid-cols-[260px_minmax(0,1fr)]">
      <aside className="rounded-xl border border-border bg-card p-3">
        <Button className="w-full" size="sm" onClick={() => void novaConversa()}>
          <Plus className="size-4" /> Nova conversa
        </Button>
        <ul className="mt-3 max-h-[50vh] space-y-1 overflow-y-auto lg:max-h-[60vh]">
          {threads.map((thread) => (
            <li
              key={thread.id}
              className={`flex items-center gap-1 rounded-lg px-1 ${
                thread.id === threadId ? "bg-muted" : ""
              }`}
            >
              <Link
                to="/consultor/$threadId"
                params={{ threadId: thread.id }}
                className="min-w-0 flex-1 truncate py-2 text-xs text-foreground"
              >
                {thread.title}
              </Link>
              <button
                type="button"
                aria-label="Excluir conversa"
                className="rounded p-1 text-muted-foreground hover:text-status-late"
                onClick={async () => {
                  await deleteThread.mutateAsync(thread.id);
                  if (thread.id === threadId) void navigate({ to: "/consultor" });
                }}
              >
                <Trash2 className="size-3.5" />
              </button>
            </li>
          ))}
          {threads.length === 0 ? (
            <li className="px-2 py-3 text-xs text-muted-foreground">Nenhuma conversa ainda.</li>
          ) : null}
        </ul>
      </aside>

      <section className="flex h-[70vh] flex-col rounded-xl border border-border bg-card">
        <Conversation className="flex-1">
          <ConversationContent>
            {isLoading ? (
              <p className="text-sm text-muted-foreground">Carregando conversa...</p>
            ) : messages.length === 0 ? (
              <ConversationEmptyState
                icon={<BotMessageSquare className="size-8 text-primary" />}
                title="Consultor sênior (IA)"
                description="Peço contexto, sugiro o próximo passo e escrevo a fala pronta para o paciente."
              >
                <div className="mt-3 grid w-full gap-2">
                  {SUGESTOES.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void submit(s)}
                      className="rounded-lg border border-border px-3 py-2 text-left text-xs text-muted-foreground hover:border-primary hover:text-foreground"
                    >
                      {s}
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
                    {message.role === "assistant" ? (
                      <button
                        type="button"
                        className="mt-2 inline-flex items-center gap-1 text-[11px] text-muted-foreground hover:text-primary"
                        onClick={() => {
                          void navigator.clipboard.writeText(messageText(message));
                          toast.success("Texto copiado");
                        }}
                      >
                        <Copy className="size-3" /> Copiar
                      </button>
                    ) : null}
                  </MessageContent>
                </Message>
              ))
            )}
            {status === "submitted" ? <Shimmer>Pensando na melhor orientação...</Shimmer> : null}
            {error ? (
              <p className="text-xs text-status-late">
                Não foi possível responder agora. Tente novamente em instantes.
              </p>
            ) : null}
          </ConversationContent>
          <ConversationScrollButton />
        </Conversation>

        <div className="border-t border-border p-3">
          <PromptInput
            onSubmit={(_message, event) => {
              event.preventDefault();
              void submit(input);
            }}
          >
            <PromptInputTextarea
              ref={textareaRef}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Descreva a situação do paciente ou a objeção que você ouviu..."
            />
            <PromptInputFooter className="justify-end">
              <PromptInputSubmit status={status} disabled={busy || !input.trim()} />
            </PromptInputFooter>
          </PromptInput>
        </div>
      </section>
    </div>
  );
}
