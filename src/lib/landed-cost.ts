import { getLatestFxRate, getLatestTariffRates } from "@/lib/tariff-queries";
import {
  SUPPORTED_CURRENCIES,
  SHIPPING_MODES,
  type SupportedCurrency,
  type ShippingMode,
} from "@/lib/landed-cost-constants";

export { SUPPORTED_CURRENCIES, SHIPPING_MODES };
export type { SupportedCurrency, ShippingMode };

// Mocked flat-rate freight estimate, as a percentage of goods value — per
// docs/DESIGN.md assumption #4, freight is mocked for Phase 1 while duty and
// FX are real. Not sourced from a carrier rate feed.
const FREIGHT_RATE_PERCENT: Record<ShippingMode, number> = {
  sea: 3,
  air: 12,
  road: 6,
};

export interface LandedCostInput {
  hsCode: string;
  originCountry: string;
  value: number;
  currency: SupportedCurrency;
  shippingMode: ShippingMode;
}

type ParseResult =
  | { ok: true; data: LandedCostInput }
  | { ok: false; error: string };

export function parseLandedCostInput(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const b = body as Record<string, unknown>;

  if (typeof b.hsCode !== "string" || b.hsCode.trim() === "") {
    return { ok: false, error: "hsCode is required." };
  }
  if (typeof b.originCountry !== "string" || b.originCountry.trim() === "") {
    return { ok: false, error: "originCountry is required." };
  }
  if (typeof b.value !== "number" || !Number.isFinite(b.value) || b.value <= 0) {
    return { ok: false, error: "value must be a positive number." };
  }
  if (typeof b.currency !== "string" || !SUPPORTED_CURRENCIES.includes(b.currency as SupportedCurrency)) {
    return { ok: false, error: `currency must be one of: ${SUPPORTED_CURRENCIES.join(", ")}.` };
  }
  if (typeof b.shippingMode !== "string" || !SHIPPING_MODES.includes(b.shippingMode as ShippingMode)) {
    return { ok: false, error: `shippingMode must be one of: ${SHIPPING_MODES.join(", ")}.` };
  }

  return {
    ok: true,
    data: {
      hsCode: b.hsCode.trim(),
      originCountry: b.originCountry.trim(),
      value: b.value,
      currency: b.currency as SupportedCurrency,
      shippingMode: b.shippingMode as ShippingMode,
    },
  };
}

export interface LandedCostBreakdown {
  hsCode: string;
  originCountry: string;
  goodsValue: { amount: number; currency: SupportedCurrency };
  valueZar: number;
  fx: { zarPerUnit: number; asOfDate: string | null; source: string | null };
  duty: {
    ratePercent: number;
    rateCategory: string;
    amountZar: number;
    source: string;
    snapshotDate: string;
  };
  freight: { mode: ShippingMode; ratePercent: number; amountZar: number; note: string };
  total: { amountZar: number };
}

type CalcResult = { ok: true; data: LandedCostBreakdown } | { ok: false; error: string };

export async function calculateLandedCost(input: LandedCostInput): Promise<CalcResult> {
  const rates = await getLatestTariffRates(input.hsCode, "general");
  const dutyRate = rates[0];
  if (!dutyRate) {
    return {
      ok: false,
      error: `No tariff data available yet for HS code ${input.hsCode} (curated MVP set only — see docs/DESIGN.md).`,
    };
  }

  let zarPerUnit: number;
  let fxAsOfDate: string | null = null;
  let fxSource: string | null = null;

  if (input.currency === "ZAR") {
    zarPerUnit = 1;
  } else {
    const zarRate = await getLatestFxRate("ZAR");
    if (!zarRate) {
      return { ok: false, error: "No FX data available for ZAR." };
    }
    if (input.currency === "USD") {
      zarPerUnit = Number(zarRate.rate);
      fxAsOfDate = zarRate.asOfDate.toISOString();
      fxSource = zarRate.source;
    } else {
      const quoteRate = await getLatestFxRate(input.currency);
      if (!quoteRate) {
        return { ok: false, error: `No FX data available for ${input.currency}.` };
      }
      zarPerUnit = Number(zarRate.rate) / Number(quoteRate.rate);
      fxAsOfDate = quoteRate.asOfDate.toISOString();
      fxSource = quoteRate.source;
    }
  }

  const valueZar = input.value * zarPerUnit;
  const dutyRatePercent = Number(dutyRate.rateValue);
  const dutyZar = valueZar * (dutyRatePercent / 100);
  const freightRatePercent = FREIGHT_RATE_PERCENT[input.shippingMode];
  const freightZar = valueZar * (freightRatePercent / 100);
  const totalZar = valueZar + dutyZar + freightZar;

  return {
    ok: true,
    data: {
      hsCode: input.hsCode,
      originCountry: input.originCountry,
      goodsValue: { amount: input.value, currency: input.currency },
      valueZar,
      fx: { zarPerUnit, asOfDate: fxAsOfDate, source: fxSource },
      duty: {
        ratePercent: dutyRatePercent,
        rateCategory: dutyRate.rateCategory,
        amountZar: dutyZar,
        source: dutyRate.source,
        snapshotDate: dutyRate.snapshotDate.toISOString(),
      },
      freight: {
        mode: input.shippingMode,
        ratePercent: freightRatePercent,
        amountZar: freightZar,
        note: "Mocked flat-rate estimate — not a real carrier quote (see docs/DESIGN.md assumption #4).",
      },
      total: { amountZar: totalZar },
    },
  };
}
