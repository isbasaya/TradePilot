import {
  pgTable,
  text,
  timestamp,
  integer,
  numeric,
  jsonb,
  uuid,
  pgEnum,
  primaryKey,
} from "drizzle-orm/pg-core";
import { organization, user } from "./auth-schema";

export const watchlistTypeEnum = pgEnum("watchlist_type", [
  "hs_code",
  "country",
  "competitor",
]);
export const flowTypeEnum = pgEnum("flow_type", ["import", "export"]);
export const rateTypeEnum = pgEnum("rate_type", [
  "ad_valorem",
  "specific",
  "compound",
]);
export const alertSeverityEnum = pgEnum("alert_severity", [
  "info",
  "warning",
  "critical",
]);
export const alertChannelEnum = pgEnum("alert_channel", ["in_app", "email"]);
export const aiInteractionTypeEnum = pgEnum("ai_interaction_type", [
  "nl_query",
  "alert_draft",
]);

// Canonical HS code reference, normalized across revision years (HS2017, HS2022, ...).
export const hsCodes = pgTable("hs_codes", {
  hsCode: text("hs_code").notNull(),
  revision: text("revision").notNull(),
  description: text("description").notNull(),
  parentHsCode: text("parent_hs_code"),
}, (table) => [
  primaryKey({ columns: [table.hsCode, table.revision] }),
]);

// Snapshot-versioned: a new row per ingestion pull, never overwritten, so the
// watcher always has a prior version to diff against.
export const tariffRates = pgTable("tariff_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  hsCode: text("hs_code").notNull(),
  rateCategory: text("rate_category").notNull(), // e.g. "general", "sadc", "eu"
  rateType: rateTypeEnum("rate_type").notNull(),
  rateValue: numeric("rate_value", { precision: 10, scale: 4 }).notNull(),
  source: text("source").notNull(),
  snapshotDate: timestamp("snapshot_date", { withTimezone: true }).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

// Snapshot-versioned trade flow data, reporter is always South Africa for v1.
export const tradeFlows = pgTable("trade_flows", {
  id: uuid("id").primaryKey().defaultRandom(),
  reporterCountry: text("reporter_country").notNull().default("ZA"),
  partnerCountryIso: text("partner_country_iso").notNull(),
  hsCode: text("hs_code").notNull(),
  flowType: flowTypeEnum("flow_type").notNull(),
  year: integer("year").notNull(),
  month: integer("month"),
  tradeValueUsd: numeric("trade_value_usd", { precision: 18, scale: 2 }).notNull(),
  quantity: numeric("quantity", { precision: 18, scale: 4 }),
  unit: text("unit"),
  source: text("source").notNull(),
  ingestedAt: timestamp("ingested_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const fxRates = pgTable("fx_rates", {
  id: uuid("id").primaryKey().defaultRandom(),
  baseCurrency: text("base_currency").notNull(),
  quoteCurrency: text("quote_currency").notNull(),
  rate: numeric("rate", { precision: 18, scale: 8 }).notNull(),
  asOfDate: timestamp("as_of_date", { withTimezone: true }).notNull(),
  source: text("source").notNull(),
});

export const watchlistItems = pgTable("watchlist_items", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: text("org_id")
    .notNull()
    .references(() => organization.id, { onDelete: "cascade" }),
  type: watchlistTypeEnum("type").notNull(),
  hsCode: text("hs_code"),
  countryIso: text("country_iso"),
  competitorName: text("competitor_name"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const alerts = pgTable("alerts", {
  id: uuid("id").primaryKey().defaultRandom(),
  watchlistItemId: uuid("watchlist_item_id")
    .notNull()
    .references(() => watchlistItems.id, { onDelete: "cascade" }),
  headline: text("headline").notNull(),
  body: text("body").notNull(),
  underlyingDataJson: jsonb("underlying_data_json").notNull(),
  severity: alertSeverityEnum("severity").notNull().default("info"),
  channel: alertChannelEnum("channel").notNull().default("in_app"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  sentAt: timestamp("sent_at", { withTimezone: true }),
  ackedAt: timestamp("acked_at", { withTimezone: true }),
});

// Audit log of every Claude call for NL queries and alert drafting — the
// human-review surface in lieu of formal MLOps drift monitoring at this scale.
export const aiInteractions = pgTable("ai_interactions", {
  id: uuid("id").primaryKey().defaultRandom(),
  userId: text("user_id").references(() => user.id, { onDelete: "set null" }),
  type: aiInteractionTypeEnum("type").notNull(),
  prompt: text("prompt").notNull(),
  toolCallsJson: jsonb("tool_calls_json"),
  response: text("response").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});
