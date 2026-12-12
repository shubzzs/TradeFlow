import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { register } from "../src/auth.js";
import { pool } from "../src/db.js";
import { cancelOrder, getAccount, getOrder, submitOrder } from "../src/orders.js";
import { runOneJob } from "../src/worker.js";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("PostgreSQL order lifecycle and concurrency", () => {
  beforeAll(async () => {
    const schema = await readFile(resolve(process.cwd(), "db", "schema.sql"), "utf8");
    await pool.query(schema);
    for (const [symbol, name, price] of [
      ["ACME", "Acme Simulated Industries", "25.00"],
      ["NORTH", "Northstar Learning Co.", "48.50"],
      ["PIONEER", "Pioneer Example Group", "102.25"],
      ["RIVER", "Riverbend Sample Holdings", "16.75"]
    ]) {
      await pool.query(
        `INSERT INTO instruments (symbol, name, last_price) VALUES ($1, $2, $3)
         ON CONFLICT (symbol) DO UPDATE SET last_price = EXCLUDED.last_price, enabled = true`,
        [symbol, name, price]
      );
    }
  });

  afterAll(async () => {
    await pool.end();
  });

  it("reserves, fills, rejects, cancels and isolates orders with durable worker retries", async () => {
    const user = await createUser();
    const rejected = await submitOrder(user.id, {
      symbol: "ACME", side: "BUY", type: "LIMIT", quantity: "1", limitPrice: "24.99"
    }, `limit-${randomUUID()}`);
    expect(rejected.status).toBe("ACCEPTED");
    await processOrder(rejected.id, user.id);
    const rejectedDetail = await getOrder(user.id, rejected.id);
    expect(rejectedDetail.status).toBe("REJECTED");
    expect(rejectedDetail.rejectionCode).toBe("NOT_EXECUTABLE");
    expect((await getAccount(user.id)).cashReserved).toBe("0.00");

    const key = `market-${randomUUID()}`;
    const market = await submitOrder(user.id, {
      symbol: "ACME", side: "BUY", type: "MARKET", quantity: "2"
    }, key);
    const replay = await submitOrder(user.id, {
      symbol: "ACME", side: "BUY", type: "MARKET", quantity: "2"
    }, key);
    expect(replay.id).toBe(market.id);
    await expect(submitOrder(user.id, {
      symbol: "ACME", side: "BUY", type: "MARKET", quantity: "3"
    }, key)).rejects.toMatchObject({ status: 409, code: "IDEMPOTENCY_CONFLICT" });
    await processOrder(market.id, user.id);
    const filled = await getOrder(user.id, market.id);
    expect(filled.status).toBe("FILLED");
    expect(filled.execution).toMatchObject({ quantity: "2.000000", price: "25.00", fee: "0.05" });
    expect(await runOneJob()).toBe(false);
    await expect(pool.query(
      "UPDATE order_events SET details = '{}'::jsonb WHERE order_id = $1",
      [market.id]
    )).rejects.toThrow();
    await pool.query(
      "UPDATE outbox_jobs SET status = 'PROCESSING', lease_until = now() - interval '1 second' WHERE order_id = $1",
      [market.id]
    );
    expect(await runOneJob()).toBe(false);
    const executionCount = await pool.query(
      "SELECT count(*)::int AS count FROM executions WHERE order_id = $1",
      [market.id]
    );
    expect(executionCount.rows[0]?.count).toBe(1);

    const recovering = await submitOrder(user.id, {
      symbol: "ACME", side: "BUY", type: "MARKET", quantity: "1"
    }, `recovery-${randomUUID()}`);
    await pool.query(
      "UPDATE orders SET status = 'PROCESSING' WHERE id = $1",
      [recovering.id]
    );
    await pool.query(
      "INSERT INTO order_events (order_id, event_type) VALUES ($1, 'PROCESSING')",
      [recovering.id]
    );
    await pool.query(
      "UPDATE outbox_jobs SET status = 'PROCESSING', lease_until = now() - interval '1 second' WHERE order_id = $1",
      [recovering.id]
    );
    expect(await runOneJob()).toBe(true);
    expect((await getOrder(user.id, recovering.id)).status).toBe("FILLED");

    const sale = await submitOrder(user.id, {
      symbol: "ACME", side: "SELL", type: "MARKET", quantity: "1"
    }, `sale-${randomUUID()}`);
    await processOrder(sale.id, user.id);
    expect((await getOrder(user.id, sale.id)).status).toBe("FILLED");
    const accountAfterSale = await getAccount(user.id);
    expect((accountAfterSale.positions as Array<{ symbol: string; quantity: string }>).find((position) => position.symbol === "ACME")?.quantity).toBe("2.000000");

    const cancellable = await submitOrder(user.id, {
      symbol: "ACME", side: "BUY", type: "LIMIT", quantity: "1", limitPrice: "25.00"
    }, `cancel-${randomUUID()}`);
    const cancelled = await cancelOrder(user.id, cancellable.id);
    expect(cancelled.status).toBe("CANCELLED");
    expect((await getAccount(user.id)).cashReserved).toBe("0.00");
    await expect(cancelOrder(user.id, cancellable.id)).rejects.toMatchObject({ code: "ORDER_NOT_CANCELLABLE" });

    const other = await createUser();
    await expect(getOrder(other.id, market.id)).rejects.toMatchObject({
      status: 404,
      code: "ORDER_NOT_FOUND"
    });
  });

  it("serializes concurrent cash reservations and same-key submissions", async () => {
    const user = await createUser();
    const sameKey = `replay-${randomUUID()}`;
    const identical = {
      symbol: "ACME",
      side: "BUY" as const,
      type: "MARKET" as const,
      quantity: "2"
    };
    const replayed = await Promise.all([
      submitOrder(user.id, identical, sameKey),
      submitOrder(user.id, identical, sameKey)
    ]);
    expect(replayed[0]?.id).toBe(replayed[1]?.id);

    const attempts = await Promise.allSettled([
      submitOrder(user.id, { ...identical, quantity: "3990" }, `large-a-${randomUUID()}`),
      submitOrder(user.id, { ...identical, quantity: "3990" }, `large-b-${randomUUID()}`)
    ]);
    expect(attempts.filter((attempt) => attempt.status === "fulfilled")).toHaveLength(1);
    expect(attempts.filter((attempt) => attempt.status === "rejected")).toHaveLength(1);
  });

  async function createUser(): Promise<{ id: string; email: string }> {
    return register(`test-${randomUUID()}@example.test`, "example-password-123");
  }

  async function processOrder(orderId: string, userId: string): Promise<void> {
    for (let attempt = 0; attempt < 20; attempt++) {
      const order = await getOrder(userId, orderId);
      if (["FILLED", "REJECTED", "CANCELLED"].includes(String(order.status))) return;
      if (!(await runOneJob())) throw new Error("Expected a durable simulator job");
    }
    throw new Error("Order did not reach a terminal state");
  }
});
