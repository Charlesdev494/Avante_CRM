/**
 * Relatórios do Plano de coluna (lombar | cervical): L1, L2, L3 e RM.
 * Números, status de resposta e regra de envio são calculados aqui — a IA só redige.
 */
import {
  CERVICAL_AXES,
  LUMBAR_AXES,
  LUMBAR_TEMPLATES,
  REGION_SERIES,
  anchorScore,
  evaluateResponse,
  type LumbarCode,
  type SpineRegion,
} from "@/lib/lumbar-plan";
import { mmeOf, totalMme, type OpioidMed } from "@/lib/lumbar";
import { predecessorsOf } from "@/lib/instruments";

export type SpineReportKind = "L1" | "L2" | "L3" | "RM";

export const SPINE_REPORT_LABEL: Record<SpineReportKind, string> = {
  L1: "L1 — Ponto de partida",
  L2: "L2 — Resultado do bloqueio",
  L3: "L3 — Sua evolução",
  RM: "RM — Resumo técnico (médico)",
};

export interface RespLike {
  questionnaire_name: string;
  submitted_at: string;
  payload: unknown;
}

const resOf = (r: RespLike) =>
  (r.payload as { resultado?: { score: number | null; label: string | null; parts?: { key: string; score: number }[] } }).resultado;

function series(responses: RespLike[], name: string) {
  return responses
    .filter((r) => r.questionnaire_name === name && resOf(r)?.score != null)
    .sort((a, b) => a.submitted_at.localeCompare(b.submitted_at))
    .map((r) => ({ date: r.submitted_at.slice(0, 10), v: resOf(r)!.score as number, label: resOf(r)!.label }));
}

export interface SpineInput {
  kind: SpineReportKind;
  firstName: string;
  plan: { package_code: string; package_name: string; session1_date: string; therapies_total: number };
  responses: RespLike[];
  sessionsDone: { date: string; code: string }[];
  therapiesDone: number;
  adherenceDays: number[];
  block: { nrs_pre: number; nrs_post: number; relief_pct: number | null; threshold: number; decision: string | null } | null;
  opme: { status: string; items: string | null }[];
  meds: OpioidMed[];
  medsBaseline: number | null;
  criticalAlert: string | null;
  previousHex: { chave: string; nota: number | null }[] | null;
}

export function buildSpinePayload(i: SpineInput) {
  const tpl = LUMBAR_TEMPLATES[i.plan.package_code as LumbarCode];
  const region: SpineRegion = tpl?.region ?? "lombar";
  const names = REGION_SERIES[region];
  const nrs = series(i.responses, names.nrs);
  const primary = series(i.responses, names.func);
  const altS = names.alt ? series(i.responses, names.alt.func) : [];
  const useAlt = !!names.alt && altS.length > 0 && (primary.length === 0 || altS[altS.length - 1]!.date > primary[primary.length - 1]!.date);
  const func = useAlt ? altS : primary;
  const funcName = useAlt ? names.alt!.func : names.func;
  const pgic = series(i.responses, "PGIC (percepção global de mudança)");
  const lastSession = i.sessionsDone.length ? i.sessionsDone[i.sessionsDone.length - 1]!.date : i.plan.session1_date;
  const months = Math.max(0, (Date.now() - Date.parse(lastSession)) / (30.4 * 86_400_000));

  const resp = evaluateResponse({
    code: i.plan.package_code as LumbarCode,
    nrsBase: nrs[0]?.v ?? null,
    nrsNow: nrs.length > 1 ? nrs[nrs.length - 1]!.v : null,
    nrsPrev: nrs.length > 1 ? nrs[nrs.length - 2]!.v : null,
    odiBase: func[0]?.v ?? null,
    odiNow: func.length > 1 ? func[func.length - 1]!.v : null,
    monthsSinceLast: months,
    pgicWorse: (pgic[pgic.length - 1]?.v ?? 0) >= 6,
    funcKind: useAlt ? "promis" : null,
  });

  const AXES = region === "cervical" ? CERVICAL_AXES : LUMBAR_AXES;
  const latest = (src: string | null) => {
    if (!src) return null;
    const [name, part] = src.split(":");
    const r = [...i.responses].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)).find((x) => x.questionnaire_name === name);
    if (!r) return null;
    const rr = resOf(r);
    return part ? rr?.parts?.find((p) => p.key === part)?.score ?? null : rr?.score ?? null;
  };
  const hexagono = AXES.map((a) => {
    const alt = "alt" in a && useAlt ? a.alt : null;
    const src = alt ? alt.source : a.source;
    const raw = latest(src);
    const [f, c, r] = alt ? [alt.floor, alt.cut, alt.ref] : [a.floor, a.cut, a.ref];
    return { chave: a.key, rotulo: a.label, valor_bruto: raw, nota: raw === null || !src ? null : anchorScore(raw, f, c, r) };
  });
  const fortes = hexagono.filter((e) => (e.nota ?? -1) >= 70).map((e) => e.rotulo);
  const atencao = hexagono.filter((e) => e.nota !== null && e.nota < 50).map((e) => e.rotulo);

  const strat = latest(region === "cervical" ? "Keele STarT MSK" : "STarT Back");
  const stratLabel = (() => {
    const name = region === "cervical" ? "Keele STarT MSK" : "STarT Back";
    const r = [...i.responses].sort((a, b) => b.submitted_at.localeCompare(a.submitted_at)).find((x) => x.questionnaire_name === name);
    return r ? resOf(r)?.label ?? null : null;
  })();

  const alertas = resp.cards.filter((c) => c.tone === "late").map((c) => c.text);
  if (i.criticalAlert) alertas.unshift(i.criticalAlert);

  const mmeNow = totalMme(i.meds);
  const adesaoMedia = i.adherenceDays.length ? Math.round((i.adherenceDays.reduce((a, b) => a + b, 0) / i.adherenceDays.length) * 10) / 10 : null;

  const payload = {
    tipo: i.kind,
    titulo:
      i.kind === "L1" ? (region === "cervical" ? "Seu pescoço: ponto de partida" : "Sua coluna: ponto de partida")
      : i.kind === "L2" ? "Resultado do seu bloqueio"
      : i.kind === "L3" ? "Sua evolução"
      : "Resumo técnico",
    regiao: region,
    primeiro_nome: i.firstName,
    pacote: { codigo: i.plan.package_code, nome: i.plan.package_name, julgar_resposta: tpl?.judgeLabel ?? null, biologico: !!tpl?.biologic },
    etapas: {
      sessoes_realizadas: i.sessionsDone,
      terapias: `${i.therapiesDone} de ${i.plan.therapies_total}`,
      adesao_exercicios_media_dias: adesaoMedia,
    },
    estratificacao: strat === null ? null : { escore: strat, faixa: stratLabel, acompanhamento_mais_proximo: /alto/i.test(stratLabel ?? "") },
    dor: { basal: nrs[0]?.v ?? null, atual: nrs.length > 1 ? nrs[nrs.length - 1]!.v : null, queda_pct: resp.nrsDropPct },
    funcao: { instrumento: funcName, maior_melhor: useAlt, basal: func[0]?.v ?? null, atual: func.length > 1 ? func[func.length - 1]!.v : null, queda_pontos: resp.odiDrop },
    status_resposta: resp.status,
    bloqueio: i.block
      ? { dor_antes: i.block.nrs_pre, dor_depois: i.block.nrs_post, alivio_pct: i.block.relief_pct, limiar: i.block.threshold, decisao_medica: i.block.decision }
      : null,
    hexagono,
    hexagono_anterior: i.previousHex,
    eixos_fortes: fortes,
    eixos_atencao: atencao,
    alertas,
    instrumentos_alterados: predecessorsOf(funcName).filter((n) => i.responses.some((r) => r.questionnaire_name === n)),
    // Somente no resumo técnico (RM): nunca vai para o texto do paciente.
    interno: {
      mme_atual: mmeNow,
      mme_basal: i.medsBaseline,
      medicacoes: i.meds.map((m) => ({ ...m, mme: mmeOf(m) })),
      opme: i.opme,
      cartoes: resp.cards.map((c) => c.text),
    },
  };

  const reasons: string[] = [];
  if (i.kind === "L2") reasons.push("L2 sempre exige aprovação médica");
  if (i.kind === "RM") reasons.push("Resumo técnico interno");
  if (alertas.length) reasons.push("Há alertas");
  if (i.kind === "L3" && resp.status !== "respondedor") reasons.push("Evolução não positiva ou indefinida");
  if (i.criticalAlert) reasons.push("Paciente com alerta crítico");
  if (i.kind === "L1" && /alto/i.test(stratLabel ?? "")) reasons.push("Estratificação de alto risco");
  return { payload, needsApproval: reasons.length > 0, reasons };
}

export function missingForSpine(kind: SpineReportKind, p: ReturnType<typeof buildSpinePayload>["payload"]) {
  if (kind === "L2" && !p.bloqueio) return "Registre e confirme o resultado do bloqueio antes do L2.";
  if (kind === "L2" && !p.bloqueio?.decisao_medica) return "O médico precisa confirmar o bloqueio antes do L2.";
  if (kind === "L3" && p.dor.atual === null) return "É preciso ao menos uma reavaliação de dor para o L3.";
  if (kind === "L1" && p.dor.basal === null) return "A avaliação inicial (D0) ainda não foi respondida.";
  return null;
}

export const SPINE_PATIENT_PROMPT = `Você redige relatórios para pacientes da AVANTE, clínica especializada em dor crônica, sobre o plano de tratamento da coluna (lombar ou cervical, campo "regiao"). Receberá um JSON com números já calculados.
Regras obrigatórias:
- Nunca recalcule nem altere números. Use exatamente os do JSON. Ignore campos null. NUNCA use o conteúdo do campo "interno".
- Português do Brasil, frases curtas, linguagem simples, tom acolhedor. Trate pelo primeiro nome; nunca use "Seu" ou "Dona".
- Nunca afirme diagnóstico. Nunca oriente, suspenda ou ajuste medicação.
- Não prometa resultado. Se pacote.biologico = true, explique que a melhora costuma ser gradual.
- Em status_resposta "nao_respondedor", piora ou alertas: tom neutro, foco em "seu médico vai rever o plano com você". Nunca cite os alertas técnicos.
- Não fale em "nota" nem "escore" do hexágono; fale em pontos fortes (eixos_fortes) e pontos de atenção (eixos_atencao).
- Estrutura em Markdown começando por "# " + campo "titulo":
  L1: onde você está hoje (dor, atividades do dia a dia, pontos fortes e de atenção); se estratificacao.acompanhamento_mais_proximo = true, diga "seu plano terá acompanhamento mais próximo"; o pacote indicado e o que esperar de cada etapa (sessões, checagens, terapias, reavaliações), sem prometer resultado.
  L2: como foi o bloqueio (dor antes → depois, alívio em %) e o próximo passo conforme decisao_medica (positivo: seguir para a próxima sessão; negativo: o médico vai rever o plano; confirmatorio: repetir o bloqueio).
  L3: antes → agora (dor e atividades), comparação do hexágono atual com o anterior em palavras, sessões e terapias realizadas, reconhecimento da adesão aos exercícios.
- Encerramento: "Seu médico acompanha estes resultados e vai conversar com você sobre os próximos passos."
- Máximo de 1 página. Retorne apenas o Markdown.`;

export const SPINE_DOCTOR_PROMPT = `Resumo técnico objetivo para o médico, a partir do JSON (números já calculados; não recalcule). Liste em tópicos Markdown: pacote e etapa; dor basal → atual (absoluto e %); função (Roland-Morris, NDI ou PROMIS Função Física — neste, maior = melhor) basal → atual; se "instrumentos_alterados" tiver itens, avise "instrumento alterado" e não compare com o antigo; status de resposta; bloqueio (alívio, limiar, decisão) se houver; MME atual vs. basal (campo interno); adesão média e terapias; OPME (status); estratificação; alertas e cartões de decisão. Não recomende fármacos. Máximo 14 linhas.`;
