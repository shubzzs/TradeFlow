import { startWorker, stopWorker } from "./worker.js";

const shutdown = async (signal: string): Promise<void> => {
  console.log(JSON.stringify({ level: "info", event: "worker_shutdown", signal }));
  await stopWorker();
  process.exit(0);
};

process.on("SIGINT", () => void shutdown("SIGINT"));
process.on("SIGTERM", () => void shutdown("SIGTERM"));

await startWorker();
