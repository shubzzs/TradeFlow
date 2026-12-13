import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pool } from "./db.js";

const migrations = [
  { version: "001_initial_schema", path: "db/schema.sql" },
  { version: "002_integer_minor_units", path: "db/migrations/002_integer_minor_units.sql" }
] as const;

const instruments = [
  ["ACME", "Acme Simulated Industries", 2500],
  ["NORTH", "Northstar Learning Co.", 4850],
  ["PIONEER", "Pioneer Example Group", 10225],
  ["RIVER", "Riverbend Sample Holdings", 1675]
] as const;

export async function migrateDatabase(): Promise<void> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended('tradeflow:schema-migrations', 0))");
    await client.query(
      `CREATE TABLE IF NOT EXISTS schema_migrations (
         version TEXT PRIMARY KEY,
         applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
       )`
    );

    for (const migration of migrations) {
      const applied = await client.query(
        "SELECT 1 FROM schema_migrations WHERE version = $1",
        [migration.version]
      );
      if (applied.rowCount !== 0) continue;

      const sql = await readFile(resolve(process.cwd(), migration.path), "utf8");
      await client.query(sql);
      await client.query("INSERT INTO schema_migrations (version) VALUES ($1)", [migration.version]);
    }

    for (const [symbol, name, priceMinor] of instruments) {
      await client.query(
        `INSERT INTO instruments (symbol, name, last_price_minor) VALUES ($1, $2, $3)
         ON CONFLICT (symbol) DO UPDATE
         SET name = EXCLUDED.name, last_price_minor = EXCLUDED.last_price_minor, enabled = true`,
        [symbol, name, priceMinor]
      );
    }
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
