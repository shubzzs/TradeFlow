import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig, loadEnv } from "vite";

const projectRoot = fileURLToPath(new URL(".", import.meta.url));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, projectRoot, "");
  const apiTarget = env.API_PROXY_TARGET ?? "http://127.0.0.1:3000";
  const clientPort = Number(env.CLIENT_PORT ?? 5173);

  if (!Number.isSafeInteger(clientPort) || clientPort < 1 || clientPort > 65535) {
    throw new Error("CLIENT_PORT must be an integer from 1 to 65535");
  }
  if (!["http:", "https:"].includes(new URL(apiTarget).protocol)) {
    throw new Error("API_PROXY_TARGET must use HTTP or HTTPS");
  }

  const apiProxy = {
    "/api": { target: apiTarget },
    "/health": { target: apiTarget },
    "/openapi.json": { target: apiTarget }
  };

  return {
    root: resolve(projectRoot, "public"),
    publicDir: false,
    server: {
      host: "127.0.0.1",
      port: clientPort,
      strictPort: true,
      proxy: apiProxy
    }
  };
});
