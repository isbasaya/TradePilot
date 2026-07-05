/**
 * Nightly ingestion entrypoint, run via Render Cron Job (see render.yaml).
 *
 * Pulls WITS/TRAINS tariffs, UN Comtrade trade flows, and Frankfurter FX rates
 * for the curated product list, normalizes them, and inserts each as a new
 * dated snapshot row (tariff_rates / trade_flows / fx_rates are never
 * overwritten — see docs/DESIGN.md's snapshot-versioned data model).
 *
 * Finishes by running the watcher: diffs every org's watchlist items against
 * the data just pulled and drafts/sends alerts for meaningful changes.
 */
import { db } from "@/db";
import { hsCodes, tariffRates, tradeFlows, fxRates } from "@/db/schema";
import { CURATED_PRODUCTS, HS_REVISION } from "@/lib/ingest/curated-products";
import { fetchTradeFlowWorldTotal, fetchTradeFlowsByPartner, type FlowDirection } from "@/lib/ingest/comtrade";
import { fetchTariffRates } from "@/lib/ingest/wits";
import { fetchLatestFxRates } from "@/lib/ingest/frankfurter";
import { runWatcher } from "@/lib/watcher";

const YEARS_OF_HISTORY = 5;
const CURRENT_YEAR = new Date().getFullYear();
const START_YEAR = CURRENT_YEAR - YEARS_OF_HISTORY;
const END_YEAR = CURRENT_YEAR - 1;
const REQUEST_DELAY_MS = 1100; // stay under Comtrade's observed ~1 req/sec limit

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function upsertHsCodes() {
  for (const product of CURATED_PRODUCTS) {
    await db
      .insert(hsCodes)
      .values({
        hsCode: product.hsCode,
        revision: HS_REVISION,
        description: product.description,
        parentHsCode: product.parentHsCode,
      })
      .onConflictDoUpdate({
        target: [hsCodes.hsCode, hsCodes.revision],
        set: { description: product.description, parentHsCode: product.parentHsCode },
      });
  }
  console.log(`[ingest] upserted ${CURATED_PRODUCTS.length} hs_codes`);
}

async function ingestFx() {
  const quotes = await fetchLatestFxRates("USD", ["ZAR", "EUR", "GBP", "CNY"]);
  for (const quote of quotes) {
    await db.insert(fxRates).values({
      baseCurrency: quote.baseCurrency,
      quoteCurrency: quote.quoteCurrency,
      rate: String(quote.rate),
      asOfDate: new Date(quote.asOfDate),
      source: "Frankfurter",
    });
  }
  console.log(`[ingest] inserted ${quotes.length} fx_rates rows`);
}

async function ingestTariffs() {
  const snapshotDate = new Date();
  let inserted = 0;
  for (const product of CURATED_PRODUCTS) {
    try {
      const rates = await fetchTariffRates(product.hsCode, START_YEAR, END_YEAR);
      for (const rate of rates) {
        await db.insert(tariffRates).values({
          hsCode: product.hsCode,
          rateCategory: rate.rateCategory,
          rateType: "ad_valorem",
          rateValue: String(rate.rateValue),
          source: "WITS/TRAINS",
          snapshotDate,
        });
        inserted++;
      }
    } catch (err) {
      console.error(`[ingest] tariff fetch failed for ${product.hsCode}:`, err);
    }
    await sleep(REQUEST_DELAY_MS);
  }
  console.log(`[ingest] inserted ${inserted} tariff_rates rows`);
}

async function ingestTradeFlows() {
  let inserted = 0;
  for (const product of CURATED_PRODUCTS) {
    for (let year = START_YEAR; year <= END_YEAR; year++) {
      for (const flow of ["M", "X"] as FlowDirection[]) {
        const flowType = flow === "M" ? "import" : "export";
        try {
          // Sequential, not Promise.all: both hit Comtrade's rate-limited
          // preview endpoint and concurrent calls trip its 429 limit.
          const worldTotal = await fetchTradeFlowWorldTotal(product.hsCode, year, flow);
          await sleep(REQUEST_DELAY_MS);
          const byPartner = await fetchTradeFlowsByPartner(product.hsCode, year, flow);
          const rows = worldTotal ? [worldTotal, ...byPartner] : byPartner;
          for (const row of rows) {
            await db.insert(tradeFlows).values({
              partnerCountryIso: row.partnerCountryIso,
              hsCode: product.hsCode,
              flowType,
              year,
              tradeValueUsd: String(row.tradeValueUsd),
              quantity: row.quantity !== null ? String(row.quantity) : null,
              unit: row.unit,
              source: "UN Comtrade",
            });
            inserted++;
          }
        } catch (err) {
          console.error(`[ingest] trade flow fetch failed for ${product.hsCode} ${year} ${flow}:`, err);
        }
        await sleep(REQUEST_DELAY_MS);
      }
    }
  }
  console.log(`[ingest] inserted ${inserted} trade_flows rows`);
}

async function main() {
  console.log(`[ingest] starting nightly ingestion for years ${START_YEAR}-${END_YEAR}`);
  await upsertHsCodes();
  await ingestFx();
  await ingestTariffs();
  await ingestTradeFlows();

  const watcherSummary = await runWatcher();
  console.log(
    `[ingest] watcher checked ${watcherSummary.itemsChecked} watchlist items, ` +
      `created ${watcherSummary.alertsCreated} alerts`,
  );
  for (const error of watcherSummary.errors) {
    console.error(`[ingest] watcher error: ${error}`);
  }

  console.log("[ingest] done");
}

main().catch((err) => {
  console.error("[ingest] fatal error:", err);
  process.exit(1);
});
