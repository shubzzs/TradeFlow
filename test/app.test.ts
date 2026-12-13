import { afterAll, beforeAll, describe, expect, it } from "vitest";
import app from "../src/app.js";

let server: ReturnType<typeof app.listen>;
let baseUrl: string;

beforeAll(async () => {
  server = app.listen(0);
  await new Promise<void>((resolve) => server.once("listening", resolve));
  const address = server.address();
  if (!address || typeof address === "string") throw new Error("Test server did not bind to a TCP port");
  baseUrl = `http://127.0.0.1:${address.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server.close((error) => error ? reject(error) : resolve());
  });
});

describe("HTTP contract", () => {
  it("serves the TradeFlow dashboard from the API origin", async () => {
    const [response, styles, script] = await Promise.all([
      fetch(`${baseUrl}/`),
      fetch(`${baseUrl}/styles.css`),
      fetch(`${baseUrl}/app.js`)
    ]);
    const html = await response.text();

    expect(response.status).toBe(200);
    expect(response.headers.get("content-type")).toContain("text/html");
    expect(html).toContain("See every order step.");
    expect(html).toContain("SIMULATOR ONLY");
    expect(html).toContain("A SIMULATED ORDER MOVES THROUGH");
    expect(html).toContain("Seeded instruments");
    expect(styles.status).toBe(200);
    expect(styles.headers.get("content-type")).toContain("text/css");
    expect(script.status).toBe(200);
    expect(script.headers.get("content-type")).toContain("javascript");
  });

  it("serves liveness and OpenAPI", async () => {
    const [health, spec] = await Promise.all([
      fetch(`${baseUrl}/health/live`),
      fetch(`${baseUrl}/openapi.json`)
    ]);

    expect(health.status).toBe(200);
    expect(await health.json()).toEqual({ status: "ok" });
    expect(spec.status).toBe(200);
    expect((await spec.json()).openapi).toBe("3.1.0");
  });

  it("returns a safe validation error for malformed registration requests", async () => {
    const response = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "not-an-email", password: "short", extra: true })
    });

    expect(response.status).toBe(400);
    expect((await response.json()).error.code).toBe("VALIDATION_ERROR");
  });

  it("does not allow anonymous account access", async () => {
    const response = await fetch(`${baseUrl}/api/v1/account`);
    expect(response.status).toBe(401);
    expect((await response.json()).error.code).toBe("UNAUTHORIZED");
  });

  it("returns safe errors for malformed and oversized JSON", async () => {
    const malformed = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: "{"
    });
    expect(malformed.status).toBe(400);
    expect((await malformed.json()).error.code).toBe("INVALID_JSON");

    const oversized = await fetch(`${baseUrl}/api/v1/auth/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ value: "x".repeat(33_000) })
    });
    expect(oversized.status).toBe(413);
    expect((await oversized.json()).error.code).toBe("REQUEST_TOO_LARGE");
  });
});
