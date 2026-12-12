import { createHash } from "node:crypto";
import { Decimal } from "decimal.js";
import { z } from "zod";
import { config } from "./config.js";
import { inTransaction, pool } from "./db.js";
import { AppError } from "./errors.js";
import { calculateFee } from "./order-rules.js";

const quantityPattern = /^(?:0|[1-9]\d{0,13})(?:\.\d{1,6})?$/;
const pricePattern = /^(?:0|[1-9]\d{0,15})(?:\.\d{1,2})?$/;

export const createOrderSchema = z.object({
  symbol: z.string().trim().toUpperCase().regex(/^[A-Z0-9.-]{1,12}$/),
  side: z.enum(["BUY", "SELL"]),
  type: z.enum(["MARKET", "LIMIT"]),
  quantity: z.string().regex(quantityPattern, "Quantity must be a positive decimal with at most 6 places"),
  limitPrice: z.string().regex(pricePattern, "Limit price must have at most 2 decimal places").optional()
}).strict().superRefine((order, context) => {
  if (new Decimal(order.quantity).lte(0)) {
    context.addIssue({ code: "custom", path: ["quantity"], message: "Quantity must be greater than zero" });
  }
  if (order.type === "LIMIT" && order.limitPrice === undefined) {
    context.addIssue({ code: "custom", path: ["limitPrice"], message: "Limit orders require limitPrice" });
  }
  if (order.type === "MARKET" && order.limitPrice !== undefined) {
    context.addIssue({ code: "custom", path: ["limitPrice"], message: "Market orders cannot include limitPrice" });
  }
  if (order.limitPrice !== undefined && new Decimal(order.limitPrice).lte(0)) {
    context.addIssue({ code: "custom", path: ["limitPrice"], message: "Limit price must be greater than zero" });
  }
});

export type CreateOrderInput = z.infer<typeof createOrderSchema>;
const orderCursorSchema = z.object({
  createdAt: z.string().datetime({ offset: true }),
  id: z.string().uuid()
}).strict();
type OrderRow = {
  id: string;
  user_id: string;
  account_id: string;
  symbol: string;
  side: "BUY" | "SELL";
  order_type: "MARKET" | "LIMIT";
  quantity: string;
  limit_price: string | null;
  status: string;
  rejection_code: string | null;
  created_at: Date;
  updated_at: Date;
};

export function toPublicOrder(order: OrderRow): Record<string, unknown> {
  return {
    id: order.id,
    symbol: order.symbol,
    side: order.side,
    type: order.order_type,
    quantity: order.quantity,
    limitPrice: order.limit_price,
    status: order.status,
    rejectionCode: order.rejection_code,
    createdAt: order.created_at,
    updatedAt: order.updated_at
  };
}

export async function submitOrder(userId: string, input: CreateOrderInput, idempotencyKey: string): Promise<OrderRow> {
  const payloadHash = createHash("sha256").update(JSON.stringify(input)).digest("hex");
  return inTransaction(async (client) => {
    await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [`${userId}:${idempotencyKey}`]);
    const previous = await client.query<{ payload_hash: string; order_id: string }>(
      "SELECT payload_hash, order_id FROM idempotency_keys WHERE user_id = $1 AND idempotency_key = $2",
      [userId, idempotencyKey]
    );
    if (previous.rows[0]) {
      if (previous.rows[0].payload_hash !== payloadHash) {
        throw new AppError(409, "IDEMPOTENCY_CONFLICT", "This idempotency key was already used with a different request");
      }
      const existing = await client.query<OrderRow>(
        "SELECT * FROM orders WHERE id = $1 AND user_id = $2",
        [previous.rows[0].order_id, userId]
      );
      const order = existing.rows[0];
      if (!order) throw new Error("Idempotency record references a missing order");
      return order;
    }

    const instrumentResult = await client.query<{ last_price: string }>(
      "SELECT last_price FROM instruments WHERE symbol = $1 AND enabled = true",
      [input.symbol]
    );
    const instrument = instrumentResult.rows[0];
    if (!instrument) throw new AppError(404, "INSTRUMENT_NOT_FOUND", "Instrument is unavailable");
    const accountResult = await client.query<{ id: string; cash_balance: string; cash_reserved: string }>(
      "SELECT id, cash_balance, cash_reserved FROM accounts WHERE user_id = $1 FOR UPDATE",
      [userId]
    );
    const account = accountResult.rows[0];
    if (!account) throw new AppError(404, "ACCOUNT_NOT_FOUND", "Trading account was not found");

    const quantity = new Decimal(input.quantity);
    const valuationPrice = new Decimal(input.limitPrice ?? instrument.last_price);
    const reservedCash = input.side === "BUY"
      ? valuationPrice.mul(quantity).plus(calculateFee(valuationPrice.mul(quantity), config.feeBps)).toDecimalPlaces(2)
      : new Decimal(0);
    let reservedQuantity = new Decimal(0);

    if (input.side === "BUY") {
      const availableCash = new Decimal(account.cash_balance).minus(account.cash_reserved);
      if (availableCash.lt(reservedCash)) {
        throw new AppError(422, "INSUFFICIENT_FUNDS", "Available simulated cash is insufficient for this order");
      }
      await client.query("UPDATE accounts SET cash_reserved = cash_reserved + $1 WHERE id = $2", [reservedCash.toFixed(2), account.id]);
    } else {
      const positionResult = await client.query<{ quantity: string; reserved_quantity: string }>(
        "SELECT quantity, reserved_quantity FROM positions WHERE account_id = $1 AND symbol = $2 FOR UPDATE",
        [account.id, input.symbol]
      );
      const position = positionResult.rows[0];
      const availableQuantity = position
        ? new Decimal(position.quantity).minus(position.reserved_quantity)
        : new Decimal(0);
      if (availableQuantity.lt(quantity)) {
        throw new AppError(422, "INSUFFICIENT_HOLDINGS", "Available simulated holdings are insufficient for this order");
      }
      reservedQuantity = quantity;
      await client.query(
        "UPDATE positions SET reserved_quantity = reserved_quantity + $1 WHERE account_id = $2 AND symbol = $3",
        [quantity.toFixed(6), account.id, input.symbol]
      );
    }

    const orderResult = await client.query<OrderRow>(
      `INSERT INTO orders
        (user_id, account_id, symbol, side, order_type, quantity, limit_price, status, reserved_cash, reserved_quantity)
       VALUES ($1, $2, $3, $4, $5, $6, $7, 'ACCEPTED', $8, $9)
       RETURNING *`,
      [
        userId, account.id, input.symbol, input.side, input.type, quantity.toFixed(6),
        input.limitPrice ?? null, reservedCash.toFixed(2), reservedQuantity.toFixed(6)
      ]
    );
    const order = orderResult.rows[0];
    if (!order) throw new Error("Order insert returned no row");
    await client.query("INSERT INTO outbox_jobs (order_id) VALUES ($1)", [order.id]);
    await client.query(
      "INSERT INTO order_events (order_id, event_type, details) VALUES ($1, 'ACCEPTED', $2)",
      [order.id, JSON.stringify({ side: input.side, type: input.type, symbol: input.symbol })]
    );
    await client.query(
      "INSERT INTO idempotency_keys (user_id, idempotency_key, payload_hash, order_id) VALUES ($1, $2, $3, $4)",
      [userId, idempotencyKey, payloadHash, order.id]
    );
    return order;
  });
}

export async function getOrder(userId: string, orderId: string): Promise<Record<string, unknown>> {
  const result = await pool.query(
    `SELECT o.id, o.symbol, o.side, o.order_type AS type, o.quantity,
            o.limit_price AS "limitPrice", o.status, o.rejection_code AS "rejectionCode",
            o.created_at AS "createdAt", o.updated_at AS "updatedAt",
            e.id AS execution_id, e.quantity AS executed_quantity, e.price AS executed_price,
            e.fee AS execution_fee, e.executed_at,
            COALESCE(json_agg(json_build_object(
              'type', ev.event_type,
              'details', ev.details,
              'createdAt', to_char(ev.created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"')
            ) ORDER BY ev.id) FILTER (WHERE ev.id IS NOT NULL), '[]'::json) AS events
     FROM orders o
     LEFT JOIN executions e ON e.order_id = o.id
     LEFT JOIN order_events ev ON ev.order_id = o.id
     WHERE o.id = $1 AND o.user_id = $2
     GROUP BY o.id, e.id`,
    [orderId, userId]
  );
  const row = result.rows[0] as Record<string, unknown> | undefined;
  if (!row) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found");
  if (row.execution_id) {
    row.execution = {
      quantity: row.executed_quantity,
      price: row.executed_price,
      fee: row.execution_fee,
      executedAt: row.executed_at
    };
  }
  delete row.execution_id;
  delete row.executed_quantity;
  delete row.executed_price;
  delete row.execution_fee;
  delete row.executed_at;
  return row;
}

export async function listOrders(
  userId: string,
  options: { limit: number; cursor?: string | undefined }
): Promise<{ orders: OrderRow[]; nextCursor: string | null }> {
  let cursor: z.infer<typeof orderCursorSchema> | undefined;
  if (options.cursor) {
    try {
      cursor = orderCursorSchema.parse(JSON.parse(Buffer.from(options.cursor, "base64url").toString("utf8")));
    } catch {
      throw new AppError(400, "INVALID_CURSOR", "Order pagination cursor is invalid");
    }
  }
  const { rows } = await pool.query<OrderRow & { cursor_created_at: string }>(
    `SELECT *, to_char(created_at AT TIME ZONE 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.US"Z"') AS cursor_created_at
     FROM orders
     WHERE user_id = $1 AND (
       $2::timestamptz IS NULL OR (created_at, id) < ($2::timestamptz, $3::uuid)
     )
     ORDER BY created_at DESC, id DESC
     LIMIT $4`,
    [userId, cursor?.createdAt ?? null, cursor?.id ?? null, options.limit + 1]
  );
  const hasMore = rows.length > options.limit;
  const orders = rows.slice(0, options.limit);
  const lastOrder = orders.at(-1);
  const nextCursor = hasMore && lastOrder
    ? Buffer.from(JSON.stringify({ createdAt: lastOrder.cursor_created_at, id: lastOrder.id })).toString("base64url")
    : null;
  return { orders, nextCursor };
}

export async function cancelOrder(userId: string, orderId: string): Promise<OrderRow> {
  return inTransaction(async (client) => {
    const jobResult = await client.query<{ id: number; status: string }>(
      "SELECT id, status FROM outbox_jobs WHERE order_id = $1 FOR UPDATE",
      [orderId]
    );
    const job = jobResult.rows[0];
    if (!job) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found");
    const orderResult = await client.query<OrderRow & { reserved_cash: string; reserved_quantity: string }>(
      "SELECT * FROM orders WHERE id = $1 AND user_id = $2 FOR UPDATE",
      [orderId, userId]
    );
    const order = orderResult.rows[0];
    if (!order) throw new AppError(404, "ORDER_NOT_FOUND", "Order was not found");
    if (order.status !== "ACCEPTED" || job.status !== "QUEUED") {
      throw new AppError(409, "ORDER_NOT_CANCELLABLE", "Only orders not yet claimed by the simulator can be cancelled");
    }

    await releaseReservation(client, order);
    const updated = await client.query<OrderRow>(
      "UPDATE orders SET status = 'CANCELLED', reserved_cash = 0, reserved_quantity = 0, updated_at = now() WHERE id = $1 RETURNING *",
      [orderId]
    );
    await client.query("UPDATE outbox_jobs SET status = 'DONE', updated_at = now() WHERE id = $1", [job.id]);
    await client.query("INSERT INTO order_events (order_id, event_type) VALUES ($1, 'CANCELLED')", [orderId]);
    const cancelled = updated.rows[0];
    if (!cancelled) throw new Error("Order update returned no row");
    return cancelled;
  });
}

export async function getAccount(userId: string): Promise<Record<string, unknown>> {
  const accountResult = await pool.query(
    `SELECT id, cash_balance AS "cashBalance", cash_reserved AS "cashReserved",
            cash_balance - cash_reserved AS "availableCash"
     FROM accounts WHERE user_id = $1`,
    [userId]
  );
  const account = accountResult.rows[0] as Record<string, unknown> | undefined;
  if (!account) throw new AppError(404, "ACCOUNT_NOT_FOUND", "Trading account was not found");
  const positions = await pool.query(
    `SELECT symbol, quantity, reserved_quantity AS "reservedQuantity",
            quantity - reserved_quantity AS "availableQuantity"
     FROM positions WHERE account_id = $1 AND quantity > 0 ORDER BY symbol`,
    [account.id]
  );
  return { cashBalance: account.cashBalance, cashReserved: account.cashReserved, availableCash: account.availableCash, positions: positions.rows };
}

export async function listInstruments(): Promise<Array<{ symbol: string; name: string; price: string }>> {
  const { rows } = await pool.query<{ symbol: string; name: string; price: string }>(
    "SELECT symbol, name, last_price AS price FROM instruments WHERE enabled = true ORDER BY symbol"
  );
  return rows;
}

export async function releaseReservation(
  client: import("pg").PoolClient,
  order: { account_id: string; symbol: string; reserved_cash: string; reserved_quantity: string }
): Promise<void> {
  if (new Decimal(order.reserved_cash).gt(0)) {
    await client.query("UPDATE accounts SET cash_reserved = cash_reserved - $1 WHERE id = $2", [order.reserved_cash, order.account_id]);
  }
  if (new Decimal(order.reserved_quantity).gt(0)) {
    await client.query(
      "UPDATE positions SET reserved_quantity = reserved_quantity - $1 WHERE account_id = $2 AND symbol = $3",
      [order.reserved_quantity, order.account_id, order.symbol]
    );
  }
}
