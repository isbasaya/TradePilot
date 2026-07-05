# TradePilot — Phase 0/1 Design

## Understanding Summary

- **What**: A proactive (push, not pull) trade-intelligence tool — tariff lookup, watchlists, a
  scheduled "watcher" that turns data changes into plain-language alerts, a natural-language
  query interface over trade data, and a landed-cost calculator.
- **Why**: Incumbents (Panjiva, Trade Data Monitor, Stratalyze) are dashboards you have to
  remember to check, and they're backward-looking. Differentiation is alerting the user and
  closing the loop to action, not another report to pull.
- **Who (v1)**: Mid-market South African importers/exporters/manufacturers. Customs brokers,
  banks, freight forwarders, and government bodies are explicitly out of scope for v1.
- **Geographic scope**: South Africa as the home market, tracking its trade relationships with
  all partner countries (not all 16 SADC states symmetrically).
- **Data sourcing**: Free/public sources only for the MVP (UN Comtrade, WITS/TRAINS, SARS
  tariff schedule as cross-check, Frankfurter FX API). No commercial trade-data feed budget.
- **Timeline**: Hard 2-week deadline, 2-person team — dominant constraint on architecture.
- **Non-goals for now**: HS auto-classification, document generation, carbon/CBAM,
  marketplace/deal-room (Phase 2/3); no multi-persona support; no white-labeling; no
  commercial data feed integration.

## Assumptions

1. Tariff data starts with a curated subset of HS chapters (most commonly traded goods), not
   the full ~90,000-line SA tariff schedule — expand after MVP.
2. The "watcher" diffs each new ingestion snapshot against the prior one — cadence is bounded
   by upstream publishing (monthly/annual), not real-time market monitoring.
3. The NL query interface is Claude tool-use over a fixed set of query functions
   (`get_tariff_rate`, `get_trade_value_trend`, `get_top_partners`), not open-ended
   text-to-SQL or vector RAG — trade data is tabular, this gets accurate cited figures.
4. Freight cost in the landed-cost calculator is mocked (flat-rate lookup table); duty (real,
   from tariff data) and FX (real, free API) are not mocked.
5. Auth via a managed provider (Clerk) rather than rolled by hand. RBAC is minimal —
   org owner/member.
6. Trade/tariff data is public and non-personal, so no residency constraint applies to it.
   User account PII sits in whichever Render region is closest to South Africa (Render has no
   African region — Frankfurt is closest). Acceptable for MVP; needs real legal review before
   onboarding regulated customers later.
7. Scale: low tens of pilot users, single-digit organizations, low-millions of rows of trade
   data at most — rules out a lakehouse or streaming infra; Postgres is the right call.
8. `competitor` stays in the watchlist schema (avoids a future migration) but Phase 1 UI marks
   it as not yet backed by real data — free aggregate sources have no company-level shipment
   data; that requires a commercial feed (ImportGenius/Panjiva-style) we don't have budget for.

## Decision Log

| Decision | Alternatives considered | Why this option |
|---|---|---|
| Target segment: importers/exporters/manufacturers only | All 5 personas; brokers-first | Priority #1 in the brief; Phase 1 capabilities (tariff lookup, watchlists, landed cost) are built directly for this persona |
| Geographic scope: South Africa as home market, all partners | All 16 SADC states symmetrically | 16 customs regimes is unrealistic data-sourcing burden for 2 weeks; SA has the best public data availability |
| Data sourcing: free/public only | Paid commercial feed (ImportGenius, Comtrade Plus) | No budget; free sources are sufficient for tariff lookup, trend alerts, and landed cost, just not shipment-level competitor tracking |
| Stack: TypeScript monolith (Next.js) on Render | TS frontend + Python FastAPI backend | At MVP data volume, pandas' ETL advantage is marginal; polyglot setup cost would eat real days against a hard 2-week deadline. Python backend deferred until Phase 2/3 actually needs its ML ecosystem |
| NL query: constrained Claude tool-use over defined query functions | Open-ended text-to-SQL; vector RAG | Safer and more testable — model can only call known tools and must say "insufficient data" rather than generate a plausible but wrong query; matches the brief's citation/confidence requirement |
| DB: PostgreSQL (Render managed) | Lakehouse pattern; MongoDB | Data volume doesn't justify a lakehouse; relational fits the tabular, snapshot-versioned schema naturally |
| Auth: Clerk (Organizations) | Auth.js/NextAuth hand-rolled; Supabase Auth | Built-in org/multi-tenancy primitive maps directly onto org→users model; saves real build days; Supabase would be a redundant second DB-adjacent service |
| Primary tariff source: WITS/TRAINS, not SARS PDF parsing | Parse SARS Schedule 1 PDF directly | WITS already structures SA's MFN + preferential rates from the same underlying submissions; far lower ingestion risk than PDF scraping |
| API style: REST | GraphQL | Single internal frontend consumer; GraphQL's flexibility isn't needed yet |
| ORM: Drizzle | Prisma | Lighter, type-safe enough for this scale, less generated tooling overhead |
| Email delivery: Resend | SMTP/Nodemailer; skip email entirely | Cheap to wire in (~half a day), and "push not pull" is the core pitch — alerts that only live in-app undercut that |

## Architecture

```
Browser (React, Next.js App Router, Tailwind + shadcn/ui)
        │ HTTPS (Clerk session)
Render Web Service — Next.js (app + API routes)
  - Tariff & trade-data read APIs
  - Watchlist CRUD
  - Landed-cost calculator (duty real, freight mocked, FX real)
  - NL query endpoint → Claude tool-use (get_tariff_rate, get_trade_value_trend, ...)
        │ SQL
Render Postgres — tariffs, trade flows, watchlists, alerts, orgs/users, ai_interactions
        │ reads/writes
Render Cron Job (nightly, same repo) — TS script
  1. Pull latest WITS/TRAINS tariffs + UN Comtrade trade flows + Frankfurter FX
  2. Normalize → upsert as dated snapshots (never overwritten)
  3. Diff each watchlist item vs. its prior snapshot
  4. On meaningful diff → Claude drafts plain-language alert → Alert row → Resend email
```

Ingestion is pull-based batch only in Phase 1 — no webhooks/event-driven ingestion.

## Data Model

- **organizations** — `id, name, created_at`
- **users** — `id, org_id, clerk_user_id, email, role [owner|member]`
- **hs_codes** — `hs_code, revision (HS2017/HS2022), description, parent_hs_code`
- **tariff_rates** — `hs_code, rate_category [general|sadc|eu|...], rate_type [ad_valorem|specific|compound], rate_value, source, snapshot_date`
- **trade_flows** — `reporter_country (=ZA), partner_country_iso, hs_code, flow_type [import|export], year, month?, trade_value_usd, quantity, unit, source, ingested_at`
- **fx_rates** — `base_currency, quote_currency, rate, as_of_date, source`
- **watchlist_items** — `org_id, type [hs_code|country|competitor], hs_code?, country_iso?, competitor_name?`
- **alerts** — `watchlist_item_id, headline, body, underlying_data_json, severity, created_at, sent_at, channel`
- **ai_interactions** — `user_id?, type [nl_query|alert_draft], prompt, tool_calls_json, response, created_at`

## API Contract (`/api/v1`, Clerk session auth, org-scoped)

- `GET /tariffs?hs_code=&rate_category=` → rates + source + snapshot_date
- `GET /hs-codes?q=` → autocomplete
- `GET /watchlist`, `POST /watchlist`, `DELETE /watchlist/:id`
- `GET /alerts?status=&since=`, `POST /alerts/:id/ack`
- `POST /landed-cost` `{hs_code, origin_country, destination_country, value, currency, shipping_mode}` → duty/freight/fx breakdown + total
- `POST /query` `{question}` → `{answer, confidence, citations[]}`
- `GET /trade-flows?hs_code=&partner_country=&from_year=&to_year=`
- `POST /admin/ingest/run` — manual trigger for demoing the alert pipeline on demand

Errors: `{error: {code, message}}`, standard HTTP codes.

## Phase 1 Build Plan (2 weeks, 2 people)

| Days | Work | Risk |
|---|---|---|
| 1–2 | Repo scaffold, Render provisioning, Clerk auth, DB schema | Low |
| 2–4 | Ingestion: WITS/TRAINS tariffs, UN Comtrade trade flows (curated HS chapters), Frankfurter FX | **Highest** — real-world data is messy; timebox and shrink HS-chapter list if slipping |
| 4–5 | Tariff lookup + landed-cost calculator | Low — target: working demo by end of week 1 |
| 6–7 | Watchlists + watcher/alert pipeline (cron diff, Claude drafting, Resend email, manual trigger) | Medium |
| 8–9 | NL query interface (tool-use, citations, confidence, chat UI) | Medium |
| 10 | Integration, deploy, demo dry-run | — |
