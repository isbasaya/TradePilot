import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";
import * as authSchema from "./auth-schema";

if (!process.env.DATABASE_URL) {
  throw new Error("DATABASE_URL is not set");
}

const client = postgres(process.env.DATABASE_URL);

// authSchema first: schema.ts's tables (watchlistItems, aiInteractions) have
// FKs into authSchema's tables (organization, user) — drizzle-kit's push
// orders CREATE TABLE statements by object key order, so the referenced
// tables must come first or it tries to reference tables that don't exist yet.
export const db = drizzle(client, { schema: { ...authSchema, ...schema } });
