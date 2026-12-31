import { defineConfig } from "drizzle-kit";
import { rootCertificates } from "node:tls";
import path from "path";
import { supabaseCa } from "./src/supabase-ca";

const connectionString =
  process.env.SUPABASE_DATABASE_URL || process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error(
    "SUPABASE_DATABASE_URL or DATABASE_URL must be set. Did you forget to provision a database?",
  );
}

const databaseUrl = new URL(connectionString);
const isSupabase =
  databaseUrl.hostname.endsWith(".supabase.com") ||
  databaseUrl.hostname.endsWith(".supabase.co");

if (isSupabase) {
  for (const key of ["sslmode", "sslcert", "sslkey", "sslrootcert"]) {
    databaseUrl.searchParams.delete(key);
  }
}

export default defineConfig({
  schema: path.join(__dirname, "./src/schema/index.ts"),
  dialect: "postgresql",
  dbCredentials: {
    url: isSupabase ? databaseUrl.toString() : connectionString,
    ...(isSupabase
      ? {
          ssl: {
            rejectUnauthorized: true,
            ca: [...rootCertificates, supabaseCa],
          },
        }
      : {}),
  },
});
