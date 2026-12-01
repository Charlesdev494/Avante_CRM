import { Bot, User } from "lucide-react";
import type { InteractionAuthor } from "@/lib/data";

/** Mostra quem escreveu a interação: um agente de IA ou alguém da equipe. */
export function AuthorBadge({ author }: { author: InteractionAuthor | null | undefined }) {
  const isAi = author === "ia";
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold ${
        isAi ? "bg-primary/10 text-primary" : "bg-muted text-muted-foreground"
      }`}
    >
      {isAi ? <Bot className="size-3" /> : <User className="size-3" />}
      {isAi ? "IA" : "Equipe"}
    </span>
  );
}
