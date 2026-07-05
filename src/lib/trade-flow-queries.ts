import { and, desc, eq, ne } from "drizzle-orm";
import { db } from "@/db";
import { tradeFlows } from "@/db/schema";

export interface TradeValueTrendPoint {
  year: number;
  totalUsd: number;
}

export async function getTradeValueTrend(filters: {
  hsCode?: string;
  partnerCountryIso?: string;
  flowType?: "import" | "export";
}): Promise<TradeValueTrendPoint[]> {
  const conditions = [];
  if (filters.hsCode) conditions.push(eq(tradeFlows.hsCode, filters.hsCode));
  if (filters.partnerCountryIso) conditions.push(eq(tradeFlows.partnerCountryIso, filters.partnerCountryIso));
  if (filters.flowType) conditions.push(eq(tradeFlows.flowType, filters.flowType));

  const rows = await db
    .select({ year: tradeFlows.year, value: tradeFlows.tradeValueUsd })
    .from(tradeFlows)
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const totalsByYear = new Map<number, number>();
  for (const row of rows) {
    totalsByYear.set(row.year, (totalsByYear.get(row.year) ?? 0) + Number(row.value));
  }

  return [...totalsByYear.entries()]
    .map(([year, totalUsd]) => ({ year, totalUsd }))
    .sort((a, b) => a.year - b.year);
}

export interface TopPartner {
  partnerCountryIso: string;
  totalUsd: number;
}

export interface TopPartnersResult {
  year: number | null;
  partners: TopPartner[];
}

// "WLD" is the world-aggregate pseudo-partner from ingestion — excluded here
// since this ranks actual partner countries against each other.
export async function getTopPartners(filters: {
  hsCode: string;
  flowType?: "import" | "export";
  year?: number;
  limit?: number;
}): Promise<TopPartnersResult> {
  const baseConditions = [eq(tradeFlows.hsCode, filters.hsCode), ne(tradeFlows.partnerCountryIso, "WLD")];
  if (filters.flowType) baseConditions.push(eq(tradeFlows.flowType, filters.flowType));

  let year = filters.year;
  if (!year) {
    const [latest] = await db
      .select({ year: tradeFlows.year })
      .from(tradeFlows)
      .where(and(...baseConditions))
      .orderBy(desc(tradeFlows.year))
      .limit(1);
    year = latest?.year;
  }
  if (!year) return { year: null, partners: [] };

  const rows = await db
    .select({ partnerCountryIso: tradeFlows.partnerCountryIso, value: tradeFlows.tradeValueUsd })
    .from(tradeFlows)
    .where(and(...baseConditions, eq(tradeFlows.year, year)));

  const totalsByPartner = new Map<string, number>();
  for (const row of rows) {
    totalsByPartner.set(row.partnerCountryIso, (totalsByPartner.get(row.partnerCountryIso) ?? 0) + Number(row.value));
  }

  const partners = [...totalsByPartner.entries()]
    .map(([partnerCountryIso, totalUsd]) => ({ partnerCountryIso, totalUsd }))
    .sort((a, b) => b.totalUsd - a.totalUsd)
    .slice(0, filters.limit ?? 5);

  return { year, partners };
}
