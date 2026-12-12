import { config } from "./config.js";
import { pool } from "./db.js";
import app from "./app.js";

void config.jwtSecret;

const server = app.listen(config.port, () => {
  console.log(JSON.stringify({ level: "info", event: "api_started", port: config.port }));
});

async function shutdown(signal: string): Promise<void> {
  console.log(JSON.stringify({ level: "info", event: "api_shutdown", signal }));
  server.close(async () => {
    await pool.end();
    process.exit(0);
  });
}

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));
