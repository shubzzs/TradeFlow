import { pool } from "./db.js";
import { migrateDatabase } from "./migration-runner.js";

try {
  await migrateDatabase();
  console.log(JSON.stringify({ level: "info", event: "database_migrated", seeded_instruments: 4 }));
} finally {
  await pool.end();
}
