import type { BusinessUnit, FunnelEntry } from "./data";
import { LEAD_SOURCES } from "./finance";

/** Linha agregada pronta para virar um lançamento do funil. */
export type ImportRow = Omit<FunnelEntry, "id" | "created_at"> & { unitName: string };

export interface ImportResult {
  rows: ImportRow[];
  totalLines: number;
  ignored: { line: number; reason: string }[];
}

const norm = (v: string) =>
  v
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

/** Divide uma linha de CSV respeitando aspas; aceita vírgula ou ponto e vírgula. */
function splitLine(line: string, delimiter: string) {
  const out: string[] = [];
  let cur = "";
  let quoted = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (quoted && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else quoted = !quoted;
    } else if (ch === delimiter && !quoted) {
      out.push(cur);
      cur = "";
    } else cur += ch;
  }
  out.push(cur);
  return out.map((c) => c.trim().replace(/^"|"$/g, ""));
}

const HEADER_ALIASES: Record<string, string[]> = {
  date: ["data", "data_contato", "data do lead", "entry_date", "date", "criado em", "created_at"],
  unit: ["base", "unidade", "clinica", "cidade", "unit", "local"],
  source: ["canal", "origem", "source", "fonte", "midia"],
  campaign: ["campanha", "campaign", "nome da campanha"],
  utm_source: ["utm_source", "utm source"],
  utm_medium: ["utm_medium", "utm medium"],
  utm_campaign: ["utm_campaign", "utm campaign"],
  utm_content: ["utm_content", "utm content", "anuncio", "criativo"],
  consultation: ["consulta", "virou consulta", "consulta realizada", "agendou"],
  payer: ["pagamento", "convenio", "tipo de consulta", "payer", "particular/unimed"],
  indication: ["indicacao", "indicacao de procedimento", "indicou procedimento"],
  procedure: ["procedimento", "procedimento fechado", "fechou", "fechou procedimento"],
  revenue: ["valor", "receita", "valor do procedimento", "revenue"],
  credit: ["credito", "valor no credito", "cartao", "credit"],
  leads: ["leads", "quantidade", "qtd", "total de leads"],
};

function mapHeaders(cells: string[]) {
  const map: Record<string, number> = {};
  cells.forEach((cell, idx) => {
    const c = norm(cell);
    for (const [key, aliases] of Object.entries(HEADER_ALIASES)) {
      if (map[key] === undefined && aliases.some((a) => norm(a) === c)) map[key] = idx;
    }
  });
  return map;
}

const TRUTHY = ["sim", "s", "true", "1", "x", "yes", "y", "sim.", "ok"];
const isYes = (v: string | undefined) => !!v && TRUTHY.includes(norm(v));

function parseNumber(v: string | undefined) {
  if (!v) return 0;
  const cleaned = v.replace(/[^\d,.-]/g, "");
  if (!cleaned) return 0;
  const normalized =
    cleaned.includes(",") && cleaned.lastIndexOf(",") > cleaned.lastIndexOf(".")
      ? cleaned.replace(/\./g, "").replace(",", ".")
      : cleaned.replace(/,/g, "");
  const n = Number(normalized);
  return Number.isFinite(n) ? n : 0;
}

function parseDate(v: string | undefined) {
  if (!v) return null;
  const s = v.trim();
  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
  const br = /^(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})/.exec(s);
  if (br) {
    const year = br[3]!.length === 2 ? `20${br[3]}` : br[3];
    return `${year}-${br[2]!.padStart(2, "0")}-${br[1]!.padStart(2, "0")}`;
  }
  return null;
}

function matchUnit(value: string | undefined, units: BusinessUnit[]) {
  if (!value) return null;
  const v = norm(value);
  return (
    units.find((u) => norm(u.name) === v) ??
    units.find((u) => norm(u.name).startsWith(v.slice(0, 5))) ??
    units.find((u) => v.startsWith(norm(u.name).slice(0, 5))) ??
    units.find((u) => (u.city ? norm(u.city) === v : false)) ??
    null
  );
}

function matchSource(...candidates: (string | undefined)[]) {
  for (const c of candidates) {
    if (!c) continue;
    const v = norm(c);
    const direct = LEAD_SOURCES.find((s) => s.value === v || norm(s.label) === v);
    if (direct) return direct.value;
    if (v.includes("google") || v.includes("adwords") || v.includes("search")) return "google";
    if (v.includes("insta") || v.includes("meta") || v.includes("face") || v.includes("ig"))
      return "instagram";
    if (v.includes("indic") || v.includes("referral") || v.includes("amigo")) return "indicacao";
  }
  return null;
}

/**
 * Lê um CSV de leads (uma linha por lead ou já agrupado) e devolve
 * lançamentos agregados por data + base + canal + campanha + UTM.
 */
export function parseLeadCsv(
  text: string,
  units: BusinessUnit[],
  fallbackUnitId?: string,
): ImportResult {
  const lines = text
    .replace(/^\uFEFF/, "")
    .split(/\r?\n/)
    .filter((l) => l.trim() !== "");
  const ignored: ImportResult["ignored"] = [];
  if (lines.length < 2) return { rows: [], totalLines: 0, ignored };

  const headerLine = lines[0]!;
  const delimiter = (headerLine.match(/;/g)?.length ?? 0) > (headerLine.match(/,/g)?.length ?? 0)
    ? ";"
    : ",";
  const headers = mapHeaders(splitLine(headerLine, delimiter));
  const get = (cells: string[], key: string) =>
    headers[key] !== undefined ? cells[headers[key]!] : undefined;

  const buckets = new Map<string, ImportRow>();
  let totalLines = 0;

  for (let i = 1; i < lines.length; i++) {
    const cells = splitLine(lines[i]!, delimiter);
    totalLines++;

    const date = parseDate(get(cells, "date"));
    if (!date) {
      ignored.push({ line: i + 1, reason: "data ausente ou inválida" });
      continue;
    }

    const unit = matchUnit(get(cells, "unit"), units);
    const unitId = unit?.id ?? fallbackUnitId;
    if (!unitId) {
      ignored.push({ line: i + 1, reason: "base não reconhecida" });
      continue;
    }

    const utm_source = get(cells, "utm_source") || null;
    const utm_medium = get(cells, "utm_medium") || null;
    const utm_campaign = get(cells, "utm_campaign") || null;
    const utm_content = get(cells, "utm_content") || null;
    const campaign = get(cells, "campaign") || utm_campaign || null;
    const source =
      matchSource(
        get(cells, "source"),
        utm_source ?? undefined,
        utm_medium ?? undefined,
        campaign ?? undefined,
      ) ?? "outros";

    const key = [date, unitId, source, campaign, utm_source, utm_medium, utm_campaign, utm_content]
      .map((v) => v ?? "")
      .join("|");

    const row =
      buckets.get(key) ??
      ({
        entry_date: date,
        unit_id: unitId,
        unitName: units.find((u) => u.id === unitId)?.name ?? "—",
        source,
        campaign,
        utm_source,
        utm_medium,
        utm_campaign,
        utm_content,
        leads: 0,
        consultations_particular: 0,
        consultations_unimed: 0,
        indications: 0,
        procedures_closed: 0,
        procedure_revenue_cents: 0,
        credit_revenue_cents: 0,
        notes: "Importado de CSV",
      } as ImportRow);

    const leadCount = headers["leads"] !== undefined ? parseNumber(get(cells, "leads")) : 1;
    row.leads += leadCount || 0;

    const payer = norm(get(cells, "payer") ?? "");
    const consultationsCell = get(cells, "consultation");
    const consultations =
      consultationsCell && !isYes(consultationsCell) && parseNumber(consultationsCell) > 0
        ? parseNumber(consultationsCell)
        : isYes(consultationsCell)
          ? 1
          : 0;
    if (payer.includes("unimed") || payer.includes("convenio")) {
      row.consultations_unimed += consultations;
    } else {
      row.consultations_particular += consultations;
    }

    const indCell = get(cells, "indication");
    row.indications += isYes(indCell) ? 1 : parseNumber(indCell);
    const procCell = get(cells, "procedure");
    row.procedures_closed += isYes(procCell) ? 1 : parseNumber(procCell);
    row.procedure_revenue_cents += Math.round(parseNumber(get(cells, "revenue")) * 100);
    row.credit_revenue_cents += Math.round(parseNumber(get(cells, "credit")) * 100);

    buckets.set(key, row);
  }

  return {
    rows: [...buckets.values()].sort((a, b) => a.entry_date.localeCompare(b.entry_date)),
    totalLines,
    ignored,
  };
}

const TEMPLATE_HEADER =
  "data,base,canal,campanha,utm_source,utm_medium,utm_campaign,utm_content,consulta,pagamento,indicacao,procedimento,valor,credito";

const TEMPLATE_ROWS = [
  "05/09/2026,Campinas,Google,Dor lombar setembro,google,cpc,dor-lombar-set,anuncio-1,sim,particular,sim,nao,0,0",
  "05/09/2026,Campinas,Google,Dor lombar setembro,google,cpc,dor-lombar-set,anuncio-1,sim,particular,sim,sim,7500,7500",
  "05/09/2026,Campinas,Instagram,Coluna setembro,instagram,social,coluna-set,reels-1,nao,,nao,nao,0,0",
  "05/09/2026,Divinópolis,Instagram,Fibromialgia,instagram,social,fibro-set,reels-2,sim,unimed,nao,nao,0,0",
  "06/09/2026,Divinópolis,Google,Cefaleia setembro,google,cpc,cefaleia-set,anuncio-2,sim,particular,sim,sim,4500,4500",
  "06/09/2026,Divinópolis,Indicação,Indicação médica,,,,,sim,particular,sim,sim,3200,0",
];

export const LEAD_CSV_TEMPLATE = [TEMPLATE_HEADER, ...TEMPLATE_ROWS].join("\n");

/** Modelo pronto para Excel em português (separador ponto e vírgula + BOM). */
export const LEAD_CSV_TEMPLATE_EXCEL =
  "\uFEFF" +
  [TEMPLATE_HEADER, ...TEMPLATE_ROWS]
    .map((line) => line.split(",").join(";"))
    .join("\r\n");

