import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { pool } from "./db.js";

const instruments = [
  ["ACME", "Acme Simulated Industries", "25.00"],
  ["NORTH", "Northstar Learning Co.", "48.50"],
  ["PIONEER", "Pioneer Example Group", "102.25"],
  ["RIVER", "Riverbend Sample Holdings", "16.75"]
] as const;

try {
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (
       version TEXT PRIMARY KEY,
       applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
     )`
  );
  const migration = await pool.query(
    "SELECT 1 FROM schema_migrations WHERE version = '001_initial_schema'"
  );
  const schema = await readFile(resolve(process.cwd(), "db", "schema.sql"), "utf8");
  if (migration.rowCount === 0) {
    await pool.query(schema);
    await pool.query("INSERT INTO schema_migrations (version) VALUES ('001_initial_schema')");
  }
  for (const [symbol, name, price] of instruments) {
    await pool.query(
      `INSERT INTO instruments (symbol, name, last_price) VALUES ($1, $2, $3)
       ON CONFLICT (symbol) DO UPDATE SET name = EXCLUDED.name, last_price = EXCLUDED.last_price, enabled = true`,
      [symbol, name, price]
    );
  }
  console.log(JSON.stringify({ level: "info", event: "database_migrated", seeded_instruments: instruments.length }));
} finally {
  await pool.end();
}
