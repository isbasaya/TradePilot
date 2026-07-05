import type Anthropic from "@anthropic-ai/sdk";
import { getLatestTariffRates } from "@/lib/tariff-queries";
import { getTopPartners, getTradeValueTrend } from "@/lib/trade-flow-queries";

// Constrained tool-use over a fixed set of query functions, not open-ended
// text-to-SQL — see docs/DESIGN.md decision log. The model can only ask for
// data this app already knows how to fetch, and must say "insufficient
// data" rather than invent a plausible-but-wrong figure.
export const NL_QUERY_TOOLS: Anthropic.Tool[] = [
  {
    name: "get_tariff_rate",
    description:
      "Get the current South Africa MFN (general) import tariff rate for an HS6 product code, from the curated " +
      "Phase 1 dataset. Returns no_data if the HS code isn't in the curated set.",
    input_schema: {
      type: "object",
      properties: {
        hs_code: { type: "string", description: "6-digit HS code, e.g. 870323" },
      },
      required: ["hs_code"],
    },
  },
  {
    name: "get_trade_value_trend",
    description:
      "Get South Africa's annual trade value (USD) over time for an HS6 code and/or a partner country, from the " +
      "curated Phase 1 dataset. Omit partner_country_iso for South Africa's total (world) trade in that product.",
    input_schema: {
      type: "object",
      properties: {
        hs_code: { type: "string", description: "6-digit HS code, e.g. 870323" },
        partner_country_iso: { type: "string", description: "ISO3 partner country code, e.g. CHN" },
        flow_type: { type: "string", enum: ["import", "export"], description: "Omit for import+export combined" },
      },
    },
  },
  {
    name: "get_top_partners",
    description:
      "Get South Africa's top trading-partner countries for an HS6 code in a given year (defaults to the latest " +
      "year available), ranked by trade value.",
    input_schema: {
      type: "object",
      properties: {
        hs_code: { type: "string", description: "6-digit HS code, e.g. 870323" },
        flow_type: { type: "string", enum: ["import", "export"], description: "Omit for import+export combined" },
        year: { type: "number", description: "Calendar year; omit for the latest available" },
        limit: { type: "number", description: "Max partners to return, default 5" },
      },
      required: ["hs_code"],
    },
  },
];

export interface ToolExecutionResult {
  output: unknown;
  citation: string | null;
}

export async function executeNlQueryTool(name: string, input: Record<string, unknown>): Promise<ToolExecutionResult> {
  switch (name) {
    case "get_tariff_rate": {
      const hsCode = String(input.hs_code ?? "");
      const rates = await getLatestTariffRates(hsCode, "general");
      const rate = rates[0];
      if (!rate) {
        return { output: { no_data: true, hsCode }, citation: null };
      }
      return {
        output: {
          hsCode,
          rateCategory: rate.rateCategory,
          rateValue: Number(rate.rateValue),
          source: rate.source,
          snapshotDate: rate.snapshotDate.toISOString(),
        },
        citation: `${rate.source} tariff snapshot, ${rate.snapshotDate.toISOString().slice(0, 10)} (HS ${hsCode})`,
      };
    }

    case "get_trade_value_trend": {
      const hsCode = input.hs_code ? String(input.hs_code) : undefined;
      const partnerCountryIso = input.partner_country_iso ? String(input.partner_country_iso).toUpperCase() : undefined;
      const flowType = input.flow_type === "import" || input.flow_type === "export" ? input.flow_type : undefined;

      const trend = await getTradeValueTrend({ hsCode, partnerCountryIso, flowType });
      if (trend.length === 0) {
        return { output: { no_data: true, hsCode, partnerCountryIso }, citation: null };
      }
      const scope = [hsCode ? `HS ${hsCode}` : null, partnerCountryIso ? `partner ${partnerCountryIso}` : null]
        .filter(Boolean)
        .join(", ");
      return {
        output: { hsCode, partnerCountryIso, flowType, trend },
        citation: `UN Comtrade trade flow data${scope ? ` (${scope})` : ""}, ${trend[0].year}-${trend[trend.length - 1].year}`,
      };
    }

    case "get_top_partners": {
      const hsCode = String(input.hs_code ?? "");
      const flowType = input.flow_type === "import" || input.flow_type === "export" ? input.flow_type : undefined;
      const year = typeof input.year === "number" ? input.year : undefined;
      const limit = typeof input.limit === "number" ? input.limit : undefined;

      const result = await getTopPartners({ hsCode, flowType, year, limit });
      if (!result.year || result.partners.length === 0) {
        return { output: { no_data: true, hsCode }, citation: null };
      }
      return {
        output: { hsCode, ...result },
        citation: `UN Comtrade trade flow data (HS ${hsCode}), ${result.year}`,
      };
    }

    default:
      return { output: { error: `Unknown tool: ${name}` }, citation: null };
  }
}
