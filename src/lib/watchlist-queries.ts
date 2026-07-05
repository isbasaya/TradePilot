import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { watchlistItems } from "@/db/schema";

export const WATCHLIST_TYPES = ["hs_code", "country", "competitor"] as const;
export type WatchlistType = (typeof WATCHLIST_TYPES)[number];

export type WatchlistItemInput =
  | { type: "hs_code"; hsCode: string }
  | { type: "country"; countryIso: string }
  | { type: "competitor"; competitorName: string };

type ParseResult =
  | { ok: true; data: WatchlistItemInput }
  | { ok: false; error: string };

export function parseWatchlistItemInput(body: unknown): ParseResult {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Request body must be a JSON object." };
  }
  const b = body as Record<string, unknown>;

  if (!WATCHLIST_TYPES.includes(b.type as WatchlistType)) {
    return { ok: false, error: `type must be one of: ${WATCHLIST_TYPES.join(", ")}.` };
  }

  if (b.type === "hs_code") {
    if (typeof b.hsCode !== "string" || b.hsCode.trim() === "") {
      return { ok: false, error: "hsCode is required for type=hs_code." };
    }
    return { ok: true, data: { type: "hs_code", hsCode: b.hsCode.trim() } };
  }
  if (b.type === "country") {
    if (typeof b.countryIso !== "string" || b.countryIso.trim() === "") {
      return { ok: false, error: "countryIso is required for type=country." };
    }
    return { ok: true, data: { type: "country", countryIso: b.countryIso.trim().toUpperCase() } };
  }
  // competitor — see docs/DESIGN.md assumption #8: not yet backed by real
  // data, but kept in the schema so adding it later doesn't need a migration.
  if (typeof b.competitorName !== "string" || b.competitorName.trim() === "") {
    return { ok: false, error: "competitorName is required for type=competitor." };
  }
  return { ok: true, data: { type: "competitor", competitorName: b.competitorName.trim() } };
}

export async function listWatchlistItems(orgId: string) {
  return db.select().from(watchlistItems).where(eq(watchlistItems.orgId, orgId));
}

export async function createWatchlistItem(orgId: string, input: WatchlistItemInput) {
  const [item] = await db
    .insert(watchlistItems)
    .values({
      orgId,
      type: input.type,
      hsCode: input.type === "hs_code" ? input.hsCode : null,
      countryIso: input.type === "country" ? input.countryIso : null,
      competitorName: input.type === "competitor" ? input.competitorName : null,
    })
    .returning();
  return item;
}

export async function deleteWatchlistItem(orgId: string, id: string) {
  const [deleted] = await db
    .delete(watchlistItems)
    .where(and(eq(watchlistItems.id, id), eq(watchlistItems.orgId, orgId)))
    .returning();
  return deleted ?? null;
}
