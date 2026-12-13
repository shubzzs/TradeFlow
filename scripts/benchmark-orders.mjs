import { randomUUID } from "node:crypto";
import autocannon from "autocannon";

const baseUrl = new URL(process.env.LOAD_TEST_BASE_URL ?? "http://127.0.0.1:3000");
const duration = positiveInteger("LOAD_TEST_DURATION_SECONDS", 15, 60);
const connections = positiveInteger("LOAD_TEST_CONNECTIONS", 10, 50);

if (process.env.LOAD_TEST_ISOLATED !== "yes") {
  throw new Error("Set LOAD_TEST_ISOLATED=yes only after confirming the API uses a disposable test database.");
}
if (!["http:", "https:"].includes(baseUrl.protocol)) {
  throw new Error("LOAD_TEST_BASE_URL must use HTTP or HTTPS.");
}

const registration = await fetch(new URL("/api/v1/auth/register", baseUrl), {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    email: `benchmark-${randomUUID()}@tradeflow.test`,
    password: `Tf-${randomUUID()}-Benchmark`
  })
});
if (!registration.ok) {
  throw new Error(`Benchmark account registration failed with HTTP ${registration.status}.`);
}

const credentials = await registration.json();
if (typeof credentials.token !== "string") {
  throw new Error("Registration response did not contain a bearer token.");
}

const responseTimes = [];
const result = await new Promise((resolve, reject) => {
  const benchmark = autocannon({
    url: baseUrl.origin,
    connections,
    duration,
    requests: [{
      method: "POST",
      path: "/api/v1/orders",
      headers: {
        authorization: `Bearer ${credentials.token}`,
        "content-type": "application/json"
      },
      body: JSON.stringify({ symbol: "ACME", side: "BUY", type: "MARKET", quantity: "0.01" }),
      setupRequest: (request) => {
        request.headers["Idempotency-Key"] = `bench-${randomUUID()}`;
        return request;
      }
    }]
  }, (error, summary) => {
    if (error) reject(error);
    else resolve(summary);
  });
  benchmark.on("response", (_client, _statusCode, _responseBytes, responseTime) => {
    responseTimes.push(responseTime);
  });
});
const sortedResponseTimes = responseTimes.toSorted((left, right) => left - right);

console.log(JSON.stringify({
  benchmark: "order-submit",
  target: baseUrl.origin,
  isolatedDatabaseConfirmed: true,
  durationSeconds: duration,
  connections,
  requestsPerSecond: result.requests.average,
  completedRequests: result.requests.total,
  successfulResponses: result.requests.total - result.non2xx,
  non2xxResponses: result.non2xx,
  errors: result.errors,
  timeouts: result.timeouts,
  latencyMs: {
    average: result.latency.average,
    p50: percentile(sortedResponseTimes, 0.5),
    p90: percentile(sortedResponseTimes, 0.9),
    p95: percentile(sortedResponseTimes, 0.95),
    p99: percentile(sortedResponseTimes, 0.99),
    max: sortedResponseTimes.at(-1) ?? null
  }
}, null, 2));

function positiveInteger(name, fallback, maximum) {
  const parsed = Number(process.env[name] ?? fallback);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > maximum) {
    throw new Error(`${name} must be a positive integer no greater than ${maximum}.`);
  }
  return parsed;
}

function percentile(sortedValues, fraction) {
  if (sortedValues.length === 0) return null;
  return sortedValues[Math.ceil(sortedValues.length * fraction) - 1] ?? null;
}
