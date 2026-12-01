/** Reconhecimento de queixa/diagnóstico digitado em texto livre. */

export interface DiagnosisMap {
  id: string;
  name: string;
  aliases: string[];
  questionnaires: string[];
  functional_tests: string[];
  sleep_items: string[];
  function_items: string[];
  notes: string | null;
  active: boolean;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

/** Minúsculas, sem acento, sem pontuação e sem espaços repetidos. */
export function normalize(text: string) {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Distância de edição simples, para tolerar erro de digitação. */
function editDistance(a: string, b: string) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev: number[] = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const row: number[] = [i];
    for (let j = 1; j <= b.length; j += 1) {
      const cost = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
      row[j] = Math.min(
        (row[j - 1] ?? 0) + 1,
        (prev[j] ?? 0) + 1,
        (prev[j - 1] ?? 0) + cost,
      );
    }
    prev = row;
  }
  return prev[b.length] ?? Math.max(a.length, b.length);
}

/** Tolerância proporcional ao tamanho da palavra. */
function isClose(a: string, b: string) {
  const max = Math.max(a.length, b.length);
  if (max < 5) return a === b;
  const allowed = max <= 8 ? 1 : max <= 14 ? 2 : 3;
  return editDistance(a, b) <= allowed;
}

export interface DiagnosisMatch {
  map: DiagnosisMap;
  /** exato, apelido, parcial ou aproximado (erro de digitação). */
  kind: "exato" | "apelido" | "parcial" | "aproximado";
  score: number;
}

function termsOf(map: DiagnosisMap) {
  return [map.name, ...map.aliases].map(normalize).filter(Boolean);
}

/** Procura os diagnósticos mais próximos do texto digitado. Nunca lança erro. */
export function matchDiagnosis(input: string, maps: DiagnosisMap[]): DiagnosisMatch[] {
  const query = normalize(input);
  if (query.length < 3) return [];
  const words = query.split(" ").filter((w) => w.length >= 3);
  const found: DiagnosisMatch[] = [];

  for (const map of maps) {
    if (!map.active) continue;
    const terms = termsOf(map);
    let best: DiagnosisMatch | null = null;

    for (const term of terms) {
      let candidate: DiagnosisMatch | null = null;
      if (term === query) {
        candidate = { map, kind: term === normalize(map.name) ? "exato" : "apelido", score: 100 };
      } else if (query.includes(term) || term.includes(query)) {
        candidate = { map, kind: "parcial", score: 70 + Math.min(term.length, 20) };
      } else if (isClose(term, query)) {
        candidate = { map, kind: "aproximado", score: 60 };
      } else if (
        words.some((w) => term.split(" ").some((t) => t === w || isClose(t, w)))
      ) {
        candidate = { map, kind: "aproximado", score: 50 };
      }
      if (candidate && (!best || candidate.score > best.score)) best = candidate;
    }

    if (best) found.push(best);
  }

  return found.sort((a, b) => b.score - a.score).slice(0, 5);
}

export function matchLabel(kind: DiagnosisMatch["kind"]) {
  if (kind === "exato") return "correspondência exata";
  if (kind === "apelido") return "reconhecido por sinônimo";
  if (kind === "parcial") return "correspondência parcial";
  return "aproximado (possível erro de digitação)";
}
