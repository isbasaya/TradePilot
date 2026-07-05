import { and, desc, eq, gte, inArray, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { alerts, watchlistItems } from "@/db/schema";

interface ListAlertsOptions {
  status?: "acked" | "unacked";
  since?: Date;
}

export async function listAlertsForOrg(orgId: string, opts: ListAlertsOptions = {}) {
  const items = await db
    .select({ id: watchlistItems.id })
    .from(watchlistItems)
    .where(eq(watchlistItems.orgId, orgId));
  const itemIds = items.map((i) => i.id);
  if (itemIds.length === 0) return [];

  const conditions = [inArray(alerts.watchlistItemId, itemIds)];
  if (opts.status === "acked") conditions.push(isNotNull(alerts.ackedAt));
  if (opts.status === "unacked") conditions.push(isNull(alerts.ackedAt));
  if (opts.since) conditions.push(gte(alerts.createdAt, opts.since));

  return db
    .select()
    .from(alerts)
    .where(and(...conditions))
    .orderBy(desc(alerts.createdAt));
}

export async function ackAlertForOrg(orgId: string, alertId: string) {
  const [row] = await db
    .select({ id: alerts.id })
    .from(alerts)
    .innerJoin(watchlistItems, eq(alerts.watchlistItemId, watchlistItems.id))
    .where(and(eq(alerts.id, alertId), eq(watchlistItems.orgId, orgId)));
  if (!row) return null;

  const [updated] = await db
    .update(alerts)
    .set({ ackedAt: new Date() })
    .where(eq(alerts.id, alertId))
    .returning();
  return updated ?? null;
}
