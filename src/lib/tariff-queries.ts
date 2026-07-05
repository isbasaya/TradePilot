import { and, asc, desc, eq, ilike, or } from "drizzle-orm";
import { db } from "@/db";
import { hsCodes, tariffRates, fxRates } from "@/db/schema";

export async function searchHsCodes(query: string, limit = 20) {
  return db
    .select()
    .from(hsCodes)
    .where(or(ilike(hsCodes.hsCode, `${query}%`), ilike(hsCodes.description, `%${query}%`)))
    .orderBy(asc(hsCodes.hsCode))
    .limit(limit);
}

// tariff_rates is snapshot-versioned (a new row per ingestion run, never
// overwritten), so "current" means the most recent snapshot per rate_category.
export async function getLatestTariffRates(hsCode: string, rateCategory?: string) {
  const condition = rateCategory
    ? and(eq(tariffRates.hsCode, hsCode), eq(tariffRates.rateCategory, rateCategory))
    : eq(tariffRates.hsCode, hsCode);

  const rows = await db
    .select()
    .from(tariffRates)
    .where(condition)
    .orderBy(desc(tariffRates.snapshotDate));

  const latestByCategory = new Map<string, (typeof rows)[number]>();
  for (const row of rows) {
    if (!latestByCategory.has(row.rateCategory)) {
      latestByCategory.set(row.rateCategory, row);
    }
  }
  return [...latestByCategory.values()];
}

export async function getLatestFxRate(quoteCurrency: string, baseCurrency = "USD") {
  const [row] = await db
    .select()
    .from(fxRates)
    .where(and(eq(fxRates.baseCurrency, baseCurrency), eq(fxRates.quoteCurrency, quoteCurrency)))
    .orderBy(desc(fxRates.asOfDate))
    .limit(1);
  return row ?? null;
}
