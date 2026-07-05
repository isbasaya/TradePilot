// UN Comtrade public preview API — no subscription key required, up to 500
// records per call. https://comtradeapi.un.org
const DATA_URL = "https://comtradeapi.un.org/public/v1/preview/C/A/HS";
const PARTNER_REFERENCE_URL = "https://comtradeapi.un.org/files/v1/app/reference/partnerAreas.json";
const SOUTH_AFRICA_REPORTER_CODE = "710";
export const WORLD_PARTNER_ISO = "WLD";

export type FlowDirection = "M" | "X";

export interface TradeFlowRow {
  partnerCountryIso: string;
  tradeValueUsd: number;
  quantity: number | null;
  unit: string | null;
}

interface ComtradeRecord {
  partnerCode: number;
  primaryValue: number | null;
  qty: number | null;
  qtyUnitAbbr: string | null;
}

interface ComtradeResponse {
  count: number;
  data: ComtradeRecord[];
  error: string;
}

let partnerIsoCachePromise: Promise<Map<number, string>> | null = null;

async function getPartnerIsoMap(): Promise<Map<number, string>> {
  if (!partnerIsoCachePromise) {
    partnerIsoCachePromise = fetch(PARTNER_REFERENCE_URL).then(async (res) => {
      if (!res.ok) {
        throw new Error(`Comtrade partner reference request failed (${res.status})`);
      }
      const json = (await res.json()) as {
        results: Array<{ PartnerCode: number; PartnerCodeIsoAlpha3?: string }>;
      };
      return new Map(
        json.results
          .filter((p) => p.PartnerCodeIsoAlpha3)
          .map((p) => [p.PartnerCode, p.PartnerCodeIsoAlpha3!]),
      );
    });
  }
  return partnerIsoCachePromise;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

// The public preview endpoint enforces a tight per-second rate limit (observed:
// HTTP 429 "Try again in 1 seconds"). Retry with the server-suggested backoff
// rather than dropping data, since this runs unattended as a nightly cron job.
async function fetchWithRetry(url: URL, maxRetries = 5): Promise<Response> {
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    const res = await fetch(url);
    if (res.status !== 429) return res;
    const body = await res.text();
    const waitSeconds = Number(/try again in (\d+(\.\d+)?) seconds?/i.exec(body)?.[1] ?? "2");
    await sleep((waitSeconds + 0.5) * 1000);
  }
  throw new Error(`Comtrade request still rate-limited after ${maxRetries} retries: ${url}`);
}

// Comtrade calls are made one at a time (never in parallel) to stay under the
// rate limit above — see callers in scripts/ingest.ts.
async function queryComtrade(
  hsCode: string,
  year: number,
  flow: FlowDirection,
  partnerCode?: string,
): Promise<ComtradeRecord[]> {
  const url = new URL(DATA_URL);
  url.searchParams.set("reporterCode", SOUTH_AFRICA_REPORTER_CODE);
  url.searchParams.set("period", String(year));
  url.searchParams.set("cmdCode", hsCode);
  url.searchParams.set("flowCode", flow);
  url.searchParams.set("customsCode", "C00"); // total across all customs procedures
  url.searchParams.set("motCode", "0"); // total across all modes of transport
  url.searchParams.set("format_output", "JSON");
  if (partnerCode !== undefined) {
    url.searchParams.set("partnerCode", partnerCode);
  }

  const res = await fetchWithRetry(url);
  if (!res.ok) {
    throw new Error(`Comtrade request failed (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as ComtradeResponse;
  return json.data ?? [];
}

// World-aggregate trade value for one HS code/year/flow, stored under the
// pseudo-ISO "WLD" so trend queries don't need to sum per-partner rows.
export async function fetchTradeFlowWorldTotal(
  hsCode: string,
  year: number,
  flow: FlowDirection,
): Promise<TradeFlowRow | null> {
  const records = await queryComtrade(hsCode, year, flow, "0");
  const record = records[0];
  if (!record || record.primaryValue === null) return null;
  return {
    partnerCountryIso: WORLD_PARTNER_ISO,
    tradeValueUsd: record.primaryValue,
    quantity: record.qty,
    unit: record.qtyUnitAbbr,
  };
}

// Per-partner breakdown for one HS code/year/flow (only partners with
// reported trade are returned, so this stays well under the 500-record cap).
export async function fetchTradeFlowsByPartner(
  hsCode: string,
  year: number,
  flow: FlowDirection,
): Promise<TradeFlowRow[]> {
  const [records, partnerIso] = await Promise.all([
    queryComtrade(hsCode, year, flow),
    getPartnerIsoMap(),
  ]);

  return records
    .filter((r) => r.partnerCode !== 0 && r.primaryValue !== null)
    .map((r) => ({
      partnerCountryIso: partnerIso.get(r.partnerCode) ?? `UNK-${r.partnerCode}`,
      tradeValueUsd: r.primaryValue!,
      quantity: r.qty,
      unit: r.qtyUnitAbbr,
    }));
}
