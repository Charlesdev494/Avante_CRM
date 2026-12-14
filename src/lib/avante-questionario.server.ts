import { timingSafeEqual } from "node:crypto";
import {
  AVANTE_Q_SYSTEM,
  avanteQName,
  avanteScoreValue,
  type AvanteAssessment,
} from "@/lib/avante-questionario";

/* eslint-disable @typescript-eslint/no-explicit-any */
type Db = { from: (table: string) => any };

// Endereço e chave pública do banco do Avante Questionários (não são segredos).
const DEFAULT_URL = "https://lpszrxuqoxgrtqzpgerz.supabase.co";
const DEFAULT_KEY = "sb_publishable_6K0QYLgMB3K9os4C4CiKnA_Nckxn1kN";
const DEFAULT_APP = "https://avante.drcharlesoliveira.com.br";

export function integracaoToken(): string {
  const t = process.env["INTEGRACAO_QUESTIONARIO_TOKEN"];
  if (!t) throw new Error("Integração com o Avante Questionários ainda não configurada.");
  return t;
}

export function tokenConfere(recebido: string | null): boolean {
  const esperado = process.env["INTEGRACAO_QUESTIONARIO_TOKEN"];
  if (!esperado || !recebido) return false;
  const a = Buffer.from(recebido);
  const b = Buffer.from(esperado);
  return a.length === b.length && timingSafeEqual(a, b);
}

export function linkResposta(token: string): string {
  const base = (process.env["QUESTIONARIO_APP_URL"] ?? DEFAULT_APP).replace(/\/$/, "");
  return `${base}/responder/${token}`;
}

/** Chama uma função (RPC) do banco do Avante Questionários. */
export async function chamarQuestionario<T>(fn: string, args: Record<string, unknown>): Promise<T> {
  const url = (process.env["QUESTIONARIO_SUPABASE_URL"] ?? DEFAULT_URL).replace(/\/$/, "");
  const key = process.env["QUESTIONARIO_SUPABASE_PUBLISHABLE_KEY"] ?? DEFAULT_KEY;
  const res = await fetch(`${url}/rest/v1/rpc/${fn}`, {
    method: "POST",
    headers: { "Content-Type": "application/json", apikey: key },
    body: JSON.stringify({ _token: integracaoToken(), ...args }),
  });
  const text = await res.text();
  if (!res.ok) {
    let msg = text;
    try {
      msg = (JSON.parse(text) as { message?: string }).message ?? text;
    } catch {
      /* mantém o texto */
    }
    throw new Error(`Avante Questionários: ${msg}`);
  }
  return JSON.parse(text) as T;
}

const ABERTOS = ["solicitado", "enviado", "em_preenchimento"];

/**
 * Espelha no CRM as avaliações do Avante Questionários de um paciente.
 * - db: cliente que grava em questionnaires (do usuário logado ou admin).
 * - admin: cliente com service role, único que grava questionnaire_responses.
 * Pode rodar quantas vezes quiser: nada é duplicado.
 */
export async function espelharAvaliacoes(opts: {
  db: Db;
  admin: Db;
  patientId: string;
  assessments: AvanteAssessment[];
  createdBy: string | null;
  revisaoMedica?: boolean;
}): Promise<{ criados: number; respondidos: number }> {
  const { db, admin, patientId, assessments, createdBy } = opts;
  let criados = 0;
  let respondidos = 0;

  for (const a of assessments) {
    const { data: existente, error: selErr } = await db
      .from("questionnaires")
      .select("id, status, name")
      .eq("external_ref", a.id)
      .maybeSingle();
    if (selErr) throw new Error(selErr.message);

    let qId: string | null = existente?.id ?? null;
    const name = existente?.name ?? avanteQName(a.questionnaire_type, a.day);

    if (!qId) {
      const { data: novo, error } = await db
        .from("questionnaires")
        .insert({
          patient_id: patientId,
          name,
          panel: "geral",
          is_custom: false,
          external_system: AVANTE_Q_SYSTEM,
          external_ref: a.id,
          due_date: a.scheduled_date,
          result_link: linkResposta(a.token),
          guidance: `Dia ${a.day} do protocolo. Envie o link ao paciente; a resposta volta sozinha para o CRM.`,
          status: a.responded_at ? "resultado_recebido" : "enviado",
          needs_doctor_review: opts.revisaoMedica ?? false,
          created_by: createdBy,
        })
        .select("id")
        .single();
      if (error) throw new Error(error.message);
      qId = novo.id as string;
      criados++;
    } else if (a.responded_at && ABERTOS.includes(existente.status)) {
      const { error } = await db
        .from("questionnaires")
        .update({ status: "resultado_recebido" })
        .eq("id", qId);
      if (error) throw new Error(error.message);
    }

    if (a.responded_at && qId) {
      const { data: resp } = await admin
        .from("questionnaire_responses")
        .select("id")
        .eq("questionnaire_id", qId)
        .eq("source", "avante_questionarios")
        .maybeSingle();
      const linha = {
        questionnaire_id: qId,
        patient_id: patientId,
        questionnaire_name: name,
        payload: {
          assessment_id: a.id,
          questionnaire_type: a.questionnaire_type,
          day: a.day,
          score: a.score,
        },
        score: avanteScoreValue(a.score),
        source: "avante_questionarios",
        submitted_at: a.responded_at,
      };
      const { error } = resp
        ? await admin.from("questionnaire_responses").update(linha).eq("id", resp.id)
        : await admin.from("questionnaire_responses").insert(linha);
      if (error) throw new Error(error.message);
      if (!resp) respondidos++;
    }
  }
  return { criados, respondidos };
}
