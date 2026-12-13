import { randomUUID } from "node:crypto";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { register } from "../src/auth.js";
import { config } from "../src/config.js";
import { pool } from "../src/db.js";
import { migrateDatabase } from "../src/migration-runner.js";
import { parseScaledInteger } from "../src/money.js";
import { cancelOrder, getAccount, getOrder, submitOrder } from "../src/orders.js";
import { runOneJob } from "../src/worker.js";

const enabled = Boolean(process.env.TEST_DATABASE_URL);

describe.skipIf(!enabled)("PostgreSQL order lifecycle and concurrency", () => {
  beforeAll(async () => {
    await migrateDatabase();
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

  it("prevents overspend across ten simultaneous large submissions", async () => {
    const user = await createUser();
    const attempts = await Promise.allSettled(Array.from({ length: 10 }, (_, index) =>
      submitOrder(user.id, {
        symbol: "ACME", side: "BUY", type: "MARKET", quantity: "1000"
      }, `stress-${index}-${randomUUID()}`)
    ));
    const accepted = attempts.filter((attempt): attempt is PromiseFulfilledResult<Awaited<ReturnType<typeof submitOrder>>> =>
      attempt.status === "fulfilled"
    );
    expect(accepted).toHaveLength(3);

    const reservedBeforeExecution = await getAccount(user.id);
    expect(reservedBeforeExecution.cashReserved).toBe("75075.00");
    expect(parseScaledInteger(String(reservedBeforeExecution.cashReserved), 2))
      .toBeLessThanOrEqual(parseScaledInteger(String(reservedBeforeExecution.cashBalance), 2));

    await Promise.all(accepted.map((attempt) => processOrder(attempt.value.id, user.id)));
    const accountAfterExecution = await getAccount(user.id);
    expect(accountAfterExecution.cashBalance).toBe("24925.00");
    expect(accountAfterExecution.cashReserved).toBe("0.00");
  });

  it("claims a batch concurrently with no duplicate executions", async () => {
    const user = await createUser();
    const orders = await Promise.all(Array.from({ length: 32 }, (_, index) =>
      submitOrder(user.id, {
        symbol: "ACME", side: "BUY", type: "MARKET", quantity: "0.01"
      }, `claim-${index}-${randomUUID()}`)
    ));

    for (let pass = 0; pass < 4; pass++) {
      await Promise.all(Array.from({ length: 16 }, () => runOneJob()));
    }

    const details = await Promise.all(orders.map((order) => getOrder(user.id, order.id)));
    expect(details.every((order) => order.status === "FILLED")).toBe(true);
    const executions = await pool.query(
      "SELECT count(*)::int AS count FROM executions WHERE order_id = ANY($1::uuid[])",
      [orders.map((order) => order.id)]
    );
    expect(executions.rows[0]?.count).toBe(orders.length);
  });

  it("fails an order after retry exhaustion and releases its reservation once", async () => {
    const user = await createUser();
    const order = await submitOrder(user.id, {
      symbol: "ACME", side: "BUY", type: "MARKET", quantity: "2"
    }, `retry-exhausted-${randomUUID()}`);
    await pool.query("UPDATE orders SET status = 'PROCESSING' WHERE id = $1", [order.id]);
    await pool.query(
      "INSERT INTO order_events (order_id, event_type) VALUES ($1, 'PROCESSING')",
      [order.id]
    );
    await pool.query(
      `UPDATE outbox_jobs SET status = 'PROCESSING', attempts = $2,
         lease_until = now() - interval '1 second' WHERE order_id = $1`,
      [order.id, config.workerMaxAttempts]
    );

    expect(await runOneJob()).toBe(false);
    const failed = await getOrder(user.id, order.id);
    expect(failed.status).toBe("FAILED");
    expect(failed.failureCode).toBe("RETRIES_EXHAUSTED");
    expect((failed.events as Array<{ type: string }>).at(-1)?.type).toBe("FAILED");
    expect((await getAccount(user.id)).cashReserved).toBe("0.00");
    await expect(cancelOrder(user.id, order.id)).rejects.toMatchObject({ code: "ORDER_NOT_CANCELLABLE" });
  });

  it("rejects illegal terminal transitions at the database boundary", async () => {
    const user = await createUser();
    const order = await submitOrder(user.id, {
      symbol: "ACME", side: "BUY", type: "MARKET", quantity: "1"
    }, `transition-${randomUUID()}`);

    await expect(pool.query(
      "UPDATE orders SET status = 'FILLED' WHERE id = $1",
      [order.id]
    )).rejects.toMatchObject({ code: "23514" });
    expect((await getOrder(user.id, order.id)).status).toBe("ACCEPTED");
  });

  async function createUser(): Promise<{ id: string; email: string }> {
    return register(`test-${randomUUID()}@example.test`, "example-password-123");
  }

  async function processOrder(orderId: string, userId: string): Promise<void> {
    for (let attempt = 0; attempt < 100; attempt++) {
      const order = await getOrder(userId, orderId);
      if (["FILLED", "REJECTED", "CANCELLED", "FAILED"].includes(String(order.status))) return;
      if (!(await runOneJob())) await new Promise((resolve) => setTimeout(resolve, 10));
    }
    throw new Error("Order did not reach a terminal state");
  }
});
