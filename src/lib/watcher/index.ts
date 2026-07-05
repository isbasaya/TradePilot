import { eq } from "drizzle-orm";
import { db } from "@/db";
import { alerts, watchlistItems } from "@/db/schema";
import { diffTariffRate, diffTradeVolume } from "./diff";
import { draftAlert, type WatcherDiff } from "./draft-alert";
import { sendAlertEmail } from "./notify";

export interface WatcherRunSummary {
  itemsChecked: number;
  alertsCreated: number;
  errors: string[];
}

// Runs across every org's watchlist items — diffs each against the latest
// data, and for any meaningful change, drafts and persists an alert (and
// attempts to email it). Called nightly from scripts/ingest.ts after a fresh
// pull, and on demand from POST /api/v1/admin/ingest/run for demoing.
export async function runWatcher(): Promise<WatcherRunSummary> {
  const items = await db.select().from(watchlistItems);
  let alertsCreated = 0;
  const errors: string[] = [];

  for (const item of items) {
    try {
      const diffs: WatcherDiff[] = [];

      if (item.type === "hs_code" && item.hsCode) {
        const tariffDiff = await diffTariffRate(item.hsCode);
        if (tariffDiff) diffs.push({ kind: "tariff_change", data: tariffDiff });

        const volumeDiff = await diffTradeVolume({ hsCode: item.hsCode, partnerCountryIso: "WLD" });
        if (volumeDiff) diffs.push({ kind: "trade_volume_change", data: volumeDiff });
      } else if (item.type === "country" && item.countryIso) {
        const volumeDiff = await diffTradeVolume({ partnerCountryIso: item.countryIso });
        if (volumeDiff) diffs.push({ kind: "trade_volume_change", data: volumeDiff });
      }
      // competitor: no real data source yet (docs/DESIGN.md assumption #8) — skip.

      for (const diff of diffs) {
        const draft = await draftAlert(item, diff);

        const [alertRow] = await db
          .insert(alerts)
          .values({
            watchlistItemId: item.id,
            headline: draft.headline,
            body: draft.body,
            underlyingDataJson: diff.data,
            severity: draft.severity,
            channel: "email",
          })
          .returning();
        alertsCreated++;

        try {
          await sendAlertEmail(item.orgId, alertRow);
          await db.update(alerts).set({ sentAt: new Date() }).where(eq(alerts.id, alertRow.id));
        } catch (emailErr) {
          errors.push(`Email send failed for alert ${alertRow.id}: ${(emailErr as Error).message}`);
        }
      }
    } catch (err) {
      errors.push(`Watcher failed for watchlist item ${item.id}: ${(err as Error).message}`);
    }
  }

  return { itemsChecked: items.length, alertsCreated, errors };
}
