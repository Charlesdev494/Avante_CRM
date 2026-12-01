import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const tokenSchema = z.object({ token: z.string().uuid() });

/** Data de hoje e ontem no horário de Brasília (o lembrete das 10h cobre o dia anterior). */
function spDates() {
  const f = (d: Date) => new Date(d.getTime() - 3 * 3600_000).toISOString().slice(0, 10);
  const now = new Date();
  return { hoje: f(now), ontem: f(new Date(now.getTime() - 86400_000)) };
}

export const loadHeadacheDiary = createServerFn({ method: "GET" })
  .inputValidator((d) => tokenSchema.parse(d))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: p } = await supabaseAdmin
      .from("patients")
      .select("id, full_name, headache_meds, headache_phenotypes")
      .eq("headache_diary_token", data.token)
      .maybeSingle();
    if (!p) return null;
    const { hoje, ontem } = spDates();
    const { data: feitos } = await supabaseAdmin
      .from("headache_diary_entries")
      .select("entry_date")
      .eq("patient_id", p.id)
      .in("entry_date", [hoje, ontem]);
    const meds = ((p.headache_meds as { name?: string }[] | null) ?? []).map((m) => m.name).filter(Boolean) as string[];
    return {
      firstName: (p.full_name ?? "").split(" ")[0] ?? "",
      meds,
      phenotypes: (p.headache_phenotypes ?? []) as string[],
      hoje,
      ontem,
      respondidos: (feitos ?? []).map((f) => f.entry_date),
    };
  });

const attack = z.object({
  intensidade: z.number().int().min(0).max(10),
  duracao: z.enum(["< 1 h", "1–4 h", "4–24 h", "o dia todo"]).nullable().optional(),
  remedios: z.array(z.string().max(80)).max(20),
  parou: z.boolean(),
  choques: z.enum(["poucos", "muitos", "incontáveis"]).nullable().optional(),
});

export const submitHeadacheDiary = createServerFn({ method: "POST" })
  .inputValidator((d) =>
    z
      .object({
        token: z.string().uuid(),
        date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
        had_pain: z.boolean(),
        attacks: z.array(attack).max(12),
      })
      .parse(d),
  )
  .handler(async ({ data }) => {
    const { hoje, ontem } = spDates();
    if (data.date !== hoje && data.date !== ontem) throw new Error("Só é possível registrar hoje ou ontem.");
    if (data.had_pain && data.attacks.length === 0) throw new Error("Registre ao menos uma crise.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: p } = await supabaseAdmin
      .from("patients")
      .select("id")
      .eq("headache_diary_token", data.token)
      .maybeSingle();
    if (!p) throw new Error("Link inválido.");
    const { error } = await supabaseAdmin.from("headache_diary_entries").upsert(
      {
        patient_id: p.id,
        entry_date: data.date,
        had_pain: data.had_pain,
        attacks: data.had_pain ? data.attacks : [],
        source: "paciente",
      },
      { onConflict: "patient_id,entry_date" },
    );
    if (error) throw new Error("Não foi possível salvar.");
    return { ok: true };
  });
