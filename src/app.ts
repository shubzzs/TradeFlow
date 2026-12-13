import express, { type NextFunction, type Request, type Response } from "express";
import { z } from "zod";
import { authenticate, credentialsSchema, issueToken, register, verifyToken, type AuthUser } from "./auth.js";
import { pool } from "./db.js";
import { AppError, errorResponse } from "./errors.js";
import { cancelOrder, createOrderSchema, getAccount, getOrder, listInstruments, listOrders, submitOrder, toPublicOrder } from "./orders.js";

const app = express();
app.disable("x-powered-by");
app.use(express.json({ limit: "32kb", strict: true }));

const idSchema = z.string().uuid();
const paginationSchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  cursor: z.string().max(512).optional()
}).strict();

app.get("/health/live", (_req, res) => res.status(200).json({ status: "ok" }));
app.get("/health/ready", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({ status: "ready" });
  } catch {
    res.status(503).json({ status: "not_ready" });
  }
});

app.get("/openapi.json", (_req, res) => {
  res.json({
    openapi: "3.1.0",
    info: { title: "TradeFlow Simulator API", version: "1.0.0", description: "Educational simulator only; no live trading or market data." },
    servers: [{ url: "/" }],
    components: {
      securitySchemes: { bearerAuth: { type: "http", scheme: "bearer", bearerFormat: "JWT" } },
      schemas: {
        Error: { type: "object", properties: { error: { type: "object", properties: { code: { type: "string" }, message: { type: "string" } }, required: ["code", "message"] } }, required: ["error"] },
        Order: {
          type: "object",
          properties: {
            status: { type: "string", enum: ["ACCEPTED", "PROCESSING", "FILLED", "REJECTED", "CANCELLED", "FAILED"] },
            quantity: { type: "string", description: "Decimal quantity with up to 6 fractional digits." },
            limitPrice: { type: ["string", "null"], description: "Decimal currency string; money is stored internally in integer minor units." },
            rejectionCode: { type: ["string", "null"] },
            failureCode: { type: ["string", "null"], description: "Present for terminal worker failure." }
          },
          required: ["status", "quantity", "limitPrice", "rejectionCode", "failureCode"]
        },
        OrderRequest: {
          type: "object",
          required: ["symbol", "side", "type", "quantity"],
          additionalProperties: false,
          properties: {
            symbol: { type: "string", example: "ACME" },
            side: { type: "string", enum: ["BUY", "SELL"] },
            type: { type: "string", enum: ["MARKET", "LIMIT"] },
            quantity: { type: "string", example: "2.5", description: "Positive decimal string, up to 6 fractional digits." },
            limitPrice: { type: "string", example: "25.00", description: "Required only for LIMIT orders." }
          }
        }
      }
    },
    paths: {
      "/health/live": { get: { summary: "Liveness check", responses: { "200": { description: "Process is alive" } } } },
      "/health/ready": { get: { summary: "Readiness check", responses: { "200": { description: "Database is ready" }, "503": { description: "Database is unavailable" } } } },
      "/api/v1/auth/register": {
        post: {
          summary: "Create a simulated account",
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["email", "password"], additionalProperties: false, properties: { email: { type: "string", format: "email" }, password: { type: "string", minLength: 12, maxLength: 72, description: "UTF-8 encoded password up to 72 bytes." } } } } } },
          responses: { "201": { description: "Account created" }, "409": { description: "Email already registered" } }
        }
      },
      "/api/v1/auth/login": {
        post: {
          summary: "Log in",
          requestBody: { required: true, content: { "application/json": { schema: { type: "object", required: ["email", "password"], additionalProperties: false, properties: { email: { type: "string", format: "email" }, password: { type: "string", minLength: 12, maxLength: 72 } } } } } },
          responses: { "200": { description: "Short-lived bearer token" }, "401": { description: "Invalid credentials" } }
        }
      },
      "/api/v1/account": { get: { security: [{ bearerAuth: [] }], summary: "Read own simulated account", responses: { "200": { description: "Cash and holdings" } } } },
      "/api/v1/instruments": { get: { summary: "List seeded simulated instruments", responses: { "200": { description: "Synthetic instruments and fixed simulated prices" } } } },
      "/api/v1/orders": {
        get: {
          security: [{ bearerAuth: [] }],
          summary: "List own orders",
          parameters: [
            { in: "query", name: "limit", schema: { type: "integer", minimum: 1, maximum: 100, default: 50 } },
            { in: "query", name: "cursor", schema: { type: "string" } }
          ],
          responses: { "200": { description: "Orders, newest first, with an optional nextCursor" } }
        },
        post: {
          security: [{ bearerAuth: [] }],
          summary: "Submit a simulated order",
          parameters: [{ in: "header", name: "Idempotency-Key", required: true, schema: { type: "string", minLength: 8, maxLength: 128 } }],
          requestBody: { required: true, content: { "application/json": { schema: { "$ref": "#/components/schemas/OrderRequest" } } } },
          responses: { "202": { description: "Order accepted for simulation" }, "409": { description: "Idempotency conflict" }, "422": { description: "Insufficient funds or holdings" } }
        }
      },
      "/api/v1/orders/{orderId}": {
        get: { security: [{ bearerAuth: [] }], summary: "Read own order and event timeline", parameters: [{ in: "path", name: "orderId", required: true, schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "Order details and events" }, "404": { description: "Order not found" } } }
      },
      "/api/v1/orders/{orderId}/cancel": {
        post: { security: [{ bearerAuth: [] }], summary: "Cancel before the worker claims the order", parameters: [{ in: "path", name: "orderId", required: true, schema: { type: "string", format: "uuid" } }], responses: { "200": { description: "Order cancelled" }, "409": { description: "Order is already claimed or terminal" } } }
      }
    }
  });
});

app.post("/api/v1/auth/register", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error);
  const user = await register(parsed.data.email, parsed.data.password);
  res.status(201).json({ user: { id: user.id, email: user.email }, token: issueToken(user), tokenType: "Bearer" });
});

app.post("/api/v1/auth/login", async (req, res) => {
  const parsed = credentialsSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error);
  const user = await authenticate(parsed.data.email, parsed.data.password);
  res.status(200).json({ user, token: issueToken(user), tokenType: "Bearer" });
});

app.get("/api/v1/instruments", async (_req, res) => {
  res.json({ instruments: await listInstruments() });
});

app.get("/api/v1/account", requireAuth, async (_req, res) => {
  res.json(await getAccount(currentUser(res).id));
});

app.post("/api/v1/orders", requireAuth, async (req, res) => {
  const parsed = createOrderSchema.safeParse(req.body);
  if (!parsed.success) throw validationError(parsed.error);
  const key = req.header("Idempotency-Key");
  if (!key || key.length < 8 || key.length > 128 || !/^[\x21-\x7E]+$/.test(key)) {
    throw new AppError(400, "INVALID_IDEMPOTENCY_KEY", "Idempotency-Key must be 8 to 128 printable ASCII characters");
  }
  const order = await submitOrder(currentUser(res).id, parsed.data, key);
  res.status(202).json({ order: toPublicOrder(order) });
});

app.get("/api/v1/orders", requireAuth, async (req, res) => {
  const parsed = paginationSchema.safeParse(req.query);
  if (!parsed.success) throw validationError(parsed.error);
  const page = await listOrders(currentUser(res).id, parsed.data);
  res.json({ orders: page.orders.map(toPublicOrder), nextCursor: page.nextCursor });
});

app.get("/api/v1/orders/:orderId", requireAuth, async (req, res) => {
  const orderId = idSchema.safeParse(req.params.orderId);
  if (!orderId.success) throw validationError(orderId.error);
  res.json(await getOrder(currentUser(res).id, orderId.data));
});

app.post("/api/v1/orders/:orderId/cancel", requireAuth, async (req, res) => {
  const orderId = idSchema.safeParse(req.params.orderId);
  if (!orderId.success) throw validationError(orderId.error);
  res.json({ order: toPublicOrder(await cancelOrder(currentUser(res).id, orderId.data)) });
});

app.use((_req, res) => {
  res.status(404).json({ error: { code: "NOT_FOUND", message: "Route was not found" } });
});

app.use((error: unknown, _req: Request, res: Response, _next: NextFunction) => {
  const result = errorResponse(error);
  if (result.status >= 500) {
    console.error(JSON.stringify({ level: "error", event: "request_failed", code: result.body.error.code }));
  }
  res.status(result.status).json(result.body);
});

function requireAuth(_req: Request, res: Response, next: NextFunction): void {
  try {
    const header = _req.header("Authorization");
    if (!header?.startsWith("Bearer ")) throw new AppError(401, "UNAUTHORIZED", "A valid bearer token is required");
    res.locals.user = verifyToken(header.slice(7));
    next();
  } catch (error) {
    next(error);
  }
}

function currentUser(res: Response): AuthUser {
  const user: unknown = res.locals.user;
  if (
    typeof user !== "object" || user === null ||
    !("id" in user) || typeof user.id !== "string" ||
    !("email" in user) || typeof user.email !== "string"
  ) {
    throw new AppError(401, "UNAUTHORIZED", "A valid bearer token is required");
  }
  return { id: user.id, email: user.email };
}

function validationError(error: z.ZodError): AppError {
  const fields = error.issues.map((issue) => ({
    path: issue.path.join("."),
    message: issue.message
  }));
  return new AppError(400, "VALIDATION_ERROR", JSON.stringify(fields));
}

export default app;
