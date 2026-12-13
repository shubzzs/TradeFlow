import { once } from "node:events";
import { fileURLToPath } from "node:url";
import { createServer as createViteServer, type ViteDevServer } from "vite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";

let apiServer: ReturnType<typeof app.listen>;
let clientServer: ViteDevServer;
let clientUrl: string;
let previousProxyTarget: string | undefined;

beforeAll(async () => {
  apiServer = app.listen(0, "127.0.0.1");
  await once(apiServer, "listening");
  const apiAddress = apiServer.address();
  if (!apiAddress || typeof apiAddress === "string") throw new Error("Test API did not bind to a TCP port");

  previousProxyTarget = process.env.API_PROXY_TARGET;
  process.env.API_PROXY_TARGET = `http://127.0.0.1:${apiAddress.port}`;
  clientServer = await createViteServer({
    configFile: fileURLToPath(new URL("../vite.config.ts", import.meta.url)),
    server: { host: "127.0.0.1", port: 0 }
  });
  await clientServer.listen();

  const clientAddress = clientServer.httpServer?.address();
  if (!clientAddress || typeof clientAddress === "string") throw new Error("Test client did not bind to a TCP port");
  clientUrl = `http://127.0.0.1:${clientAddress.port}`;
});

afterAll(async () => {
  if (clientServer) await clientServer.close();
  if (apiServer?.listening) {
    apiServer.close();
    await once(apiServer, "close");
  }
  if (previousProxyTarget === undefined) delete process.env.API_PROXY_TARGET;
  else process.env.API_PROXY_TARGET = previousProxyTarget;
});

describe("separate frontend and API servers", () => {
  it("serves the dashboard from the client port", async () => {
    const [page, styles, script] = await Promise.all([
      fetch(clientUrl),
      fetch(`${clientUrl}/styles.css`),
      fetch(`${clientUrl}/app.js`)
    ]);

    expect(page.status).toBe(200);
    expect(await page.text()).toContain("See every order step.");
    expect(styles.status).toBe(200);
    expect(script.status).toBe(200);
  });

  it("proxies API routes through the client origin without CORS headers", async () => {
    const response = await fetch(`${clientUrl}/api/v1/account`);

    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHORIZED");
    expect(response.headers.get("access-control-allow-origin")).toBeNull();
  });

  it("proxies health and API documentation routes", async () => {
    const [health, spec] = await Promise.all([
      fetch(`${clientUrl}/health/live`),
      fetch(`${clientUrl}/openapi.json`)
    ]);

    expect(await health.json()).toEqual({ status: "ok" });
    expect((await spec.json()).openapi).toBe("3.1.0");
  });
});
