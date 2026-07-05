// Frankfurter FX API — free, no auth, no published quota (rate-limited to prevent
// abuse only). https://frankfurter.dev/docs/
// Note: the docs describe a /v2/ surface, but that 404s in practice — /v1/ is
// what the live API actually serves.
const BASE_URL = "https://api.frankfurter.dev/v1";

export interface FxQuote {
  baseCurrency: string;
  quoteCurrency: string;
  rate: number;
  asOfDate: string;
}

interface FrankfurterResponse {
  amount: number;
  base: string;
  date: string;
  rates: Record<string, number>;
}

export async function fetchLatestFxRates(base: string, quotes: string[]): Promise<FxQuote[]> {
  const url = `${BASE_URL}/latest?from=${base}&to=${quotes.join(",")}`;
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Frankfurter request failed (${res.status}): ${await res.text()}`);
  }
  const json = (await res.json()) as FrankfurterResponse;
  return Object.entries(json.rates).map(([quoteCurrency, rate]) => ({
    baseCurrency: json.base,
    quoteCurrency,
    rate,
    asOfDate: json.date,
  }));
}
