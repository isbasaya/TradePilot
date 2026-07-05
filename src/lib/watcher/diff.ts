import { and, desc, eq } from "drizzle-orm";
import { db } from "@/db";
import { tariffRates, tradeFlows } from "@/db/schema";

export interface TariffChangeDiff {
  hsCode: string;
  rateCategory: string;
  oldRatePercent: number;
  newRatePercent: number;
  oldSnapshotDate: string;
  newSnapshotDate: string;
  source: string;
}

// Compares the two most recent tariff_rates snapshots for an HS code —
// tariff_rates is snapshot-versioned (never overwritten), so "the prior
// value" is the second-most-recent distinct snapshot_date.
export async function diffTariffRate(hsCode: string, rateCategory = "general"): Promise<TariffChangeDiff | null> {
  const dates = await db
    .selectDistinct({ snapshotDate: tariffRates.snapshotDate })
    .from(tariffRates)
    .where(and(eq(tariffRates.hsCode, hsCode), eq(tariffRates.rateCategory, rateCategory)))
    .orderBy(desc(tariffRates.snapshotDate))
    .limit(2);

  if (dates.length < 2) return null;

  const [newRow] = await db
    .select()
    .from(tariffRates)
    .where(
      and(
        eq(tariffRates.hsCode, hsCode),
        eq(tariffRates.rateCategory, rateCategory),
        eq(tariffRates.snapshotDate, dates[0].snapshotDate),
      ),
    )
    .limit(1);
  const [oldRow] = await db
    .select()
    .from(tariffRates)
    .where(
      and(
        eq(tariffRates.hsCode, hsCode),
        eq(tariffRates.rateCategory, rateCategory),
        eq(tariffRates.snapshotDate, dates[1].snapshotDate),
      ),
    )
    .limit(1);

  const oldRatePercent = Number(oldRow.rateValue);
  const newRatePercent = Number(newRow.rateValue);
  if (oldRatePercent === newRatePercent) return null;

  return {
    hsCode,
    rateCategory,
    oldRatePercent,
    newRatePercent,
    oldSnapshotDate: oldRow.snapshotDate.toISOString(),
    newSnapshotDate: newRow.snapshotDate.toISOString(),
    source: newRow.source,
  };
}

export interface TradeVolumeDiff {
  hsCode?: string;
  partnerCountryIso?: string;
  priorYear: number;
  latestYear: number;
  priorTotalUsd: number;
  latestTotalUsd: number;
  percentChange: number;
}

const TRADE_VOLUME_CHANGE_THRESHOLD_PERCENT = 15;

// Compares total trade value (import + export combined) between the two
// most recent calendar years available for the given filters. Trade data is
// inherently annual, so "diff" here means year-over-year, not snapshot-to-snapshot.
export async function diffTradeVolume(filters: {
  hsCode?: string;
  partnerCountryIso?: string;
}): Promise<TradeVolumeDiff | null> {
  const conditions = [];
  if (filters.hsCode) conditions.push(eq(tradeFlows.hsCode, filters.hsCode));
  if (filters.partnerCountryIso) conditions.push(eq(tradeFlows.partnerCountryIso, filters.partnerCountryIso));

  const rows = await db
    .select({ year: tradeFlows.year, value: tradeFlows.tradeValueUsd })
    .from(tradeFlows)
    .where(conditions.length > 0 ? and(...conditions) : undefined);

  const totalsByYear = new Map<number, number>();
  for (const row of rows) {
    totalsByYear.set(row.year, (totalsByYear.get(row.year) ?? 0) + Number(row.value));
  }

  const years = [...totalsByYear.keys()].sort((a, b) => b - a);
  if (years.length < 2) return null;

  const [latestYear, priorYear] = years;
  const latestTotalUsd = totalsByYear.get(latestYear)!;
  const priorTotalUsd = totalsByYear.get(priorYear)!;
  if (priorTotalUsd === 0) return null;

  const percentChange = ((latestTotalUsd - priorTotalUsd) / priorTotalUsd) * 100;
  if (Math.abs(percentChange) < TRADE_VOLUME_CHANGE_THRESHOLD_PERCENT) return null;

  return {
    ...filters,
    priorYear,
    latestYear,
    priorTotalUsd,
    latestTotalUsd,
    percentChange,
  };
}
