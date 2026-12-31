import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import { rootCertificates } from "node:tls";
import { supabaseCa } from "./supabase-ca";
import * as schema from "./schema";

const { Pool } = pg;

// The Vercel-only override points to the verified Supabase project. Keep the
// integration-provided POSTGRES_URL as fallback and DATABASE_URL for Replit dev.
const connectionString =
  process.env["VERCEL_SUPABASE_DATABASE_URL"] ||
  process.env["POSTGRES_URL"] ||
  process.env["DATABASE_URL"];

if (!connectionString) {
  throw new Error(
    "VERCEL_SUPABASE_DATABASE_URL, POSTGRES_URL, or DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const databaseUrl = new URL(connectionString);
const isSupabase = databaseUrl.hostname.endsWith(".supabase.com") ||
  databaseUrl.hostname.endsWith(".supabase.co");
if (isSupabase) {
  // URL SSL options otherwise override pg's explicit CA configuration.
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    databaseUrl.searchParams.delete(key);
  }
}

export const pool = new Pool({
  connectionString: isSupabase ? databaseUrl.toString() : connectionString,
  ...(isSupabase ? {
    ssl: { rejectUnauthorized: true, ca: [...rootCertificates, supabaseCa] },
  } : {}),
});
export const db = drizzle(pool, { schema });

export * from "./schema";
