import { Decimal } from "decimal.js";
import { config } from "./config.js";
import { inTransaction, pool } from "./db.js";
import { releaseReservation } from "./orders.js";
import { calculateFee, isLimitExecutable } from "./order-rules.js";

type ClaimedJob = { id: number; order_id: string };
type WorkerOrder = {
  id: string;
  account_id: string;
  symbol: string;
  side: "BUY" | "SELL";
  order_type: "MARKET" | "LIMIT";
  quantity: string;
  limit_price: string | null;
  status: string;
  reserved_cash: string;
  reserved_quantity: string;
};

export async function runOneJob(): Promise<boolean> {
  const job = await claimNextJob();
  if (!job) return false;
  await executeClaimedJob(job);
  return true;
}

async function claimNextJob(): Promise<ClaimedJob | undefined> {
  return inTransaction(async (client) => {
    const result = await client.query<ClaimedJob>(
      `WITH candidate AS (
         SELECT id, order_id FROM outbox_jobs
         WHERE status = 'QUEUED' OR (status = 'PROCESSING' AND lease_until < now())
         ORDER BY created_at, id
         FOR UPDATE SKIP LOCKED LIMIT 1
       )
       UPDATE outbox_jobs j
       SET status = 'PROCESSING', attempts = attempts + 1,
           lease_until = now() + ($1 * interval '1 second'), updated_at = now()
       FROM candidate c WHERE j.id = c.id
       RETURNING j.id, j.order_id`,
      [config.workerLeaseSeconds]
    );
    const job = result.rows[0];
    if (!job) return undefined;
    const orderResult = await client.query<WorkerOrder>(
      "SELECT * FROM orders WHERE id = $1 FOR UPDATE",
      [job.order_id]
    );
    const order = orderResult.rows[0];
    if (order?.status === "ACCEPTED") {
      await client.query("UPDATE orders SET status = 'PROCESSING', updated_at = now() WHERE id = $1", [order.id]);
      await client.query("INSERT INTO order_events (order_id, event_type) VALUES ($1, 'PROCESSING')", [order.id]);
    } else if (!order || ["FILLED", "REJECTED", "CANCELLED"].includes(order.status)) {
      await client.query("UPDATE outbox_jobs SET status = 'DONE', lease_until = NULL, updated_at = now() WHERE id = $1", [job.id]);
      return undefined;
    }
    return job;
  });
}

async function executeClaimedJob(job: ClaimedJob): Promise<void> {
  await inTransaction(async (client) => {
    const jobResult = await client.query<{ status: string }>(
      "SELECT status FROM outbox_jobs WHERE id = $1 FOR UPDATE",
      [job.id]
    );
    if (jobResult.rows[0]?.status !== "PROCESSING") return;
    const orderResult = await client.query<WorkerOrder>(
      "SELECT * FROM orders WHERE id = $1 FOR UPDATE",
      [job.order_id]
    );
    const order = orderResult.rows[0];
    if (!order || order.status !== "PROCESSING") {
      await client.query("UPDATE outbox_jobs SET status = 'DONE', lease_until = NULL, updated_at = now() WHERE id = $1", [job.id]);
      return;
    }

    const priceResult = await client.query<{ last_price: string }>(
      "SELECT last_price FROM instruments WHERE symbol = $1 AND enabled = true",
      [order.symbol]
    );
    const priceRow = priceResult.rows[0];
    if (!priceRow) {
      await rejectOrder(client, job.id, order, "INSTRUMENT_UNAVAILABLE");
      return;
    }
    const price = new Decimal(priceRow.last_price);
    const limitPrice = order.limit_price === null ? null : new Decimal(order.limit_price);
    if (!isLimitExecutable(order.side, limitPrice, price)) {
      await rejectOrder(client, job.id, order, "NOT_EXECUTABLE");
      return;
    }

    await client.query("SELECT id FROM accounts WHERE id = $1 FOR UPDATE", [order.account_id]);
    const quantity = new Decimal(order.quantity);
    const gross = price.mul(quantity).toDecimalPlaces(2);
    const fee = calculateFee(gross, config.feeBps);
    if (order.side === "BUY") {
      const actualCost = gross.plus(fee).toDecimalPlaces(2);
      if (actualCost.gt(order.reserved_cash)) {
        await rejectOrder(client, job.id, order, "INSUFFICIENT_FUNDS");
        return;
      }
      await client.query(
        "UPDATE accounts SET cash_balance = cash_balance - $1, cash_reserved = cash_reserved - $2 WHERE id = $3",
        [actualCost.toFixed(2), order.reserved_cash, order.account_id]
      );
      await client.query(
        `INSERT INTO positions (account_id, symbol, quantity) VALUES ($1, $2, $3)
         ON CONFLICT (account_id, symbol) DO UPDATE SET quantity = positions.quantity + EXCLUDED.quantity`,
        [order.account_id, order.symbol, quantity.toFixed(6)]
      );
    } else {
      await client.query(
        `UPDATE positions
         SET quantity = quantity - $1, reserved_quantity = reserved_quantity - $1
         WHERE account_id = $2 AND symbol = $3`,
        [quantity.toFixed(6), order.account_id, order.symbol]
      );
      await client.query(
        "UPDATE accounts SET cash_balance = cash_balance + $1 - $2 WHERE id = $3",
        [gross.toFixed(2), fee.toFixed(2), order.account_id]
      );
    }
    await client.query(
      `INSERT INTO executions (order_id, symbol, side, quantity, price, fee)
       VALUES ($1, $2, $3, $4, $5, $6)`,
      [order.id, order.symbol, order.side, quantity.toFixed(6), price.toFixed(2), fee.toFixed(2)]
    );
    await client.query(
      `UPDATE orders SET status = 'FILLED', reserved_cash = 0, reserved_quantity = 0, updated_at = now()
       WHERE id = $1`,
      [order.id]
    );
    await client.query(
      "INSERT INTO order_events (order_id, event_type, details) VALUES ($1, 'FILLED', $2)",
      [order.id, JSON.stringify({ price: price.toFixed(2), quantity: quantity.toFixed(6), fee: fee.toFixed(2) })]
    );
    await client.query("UPDATE outbox_jobs SET status = 'DONE', lease_until = NULL, updated_at = now() WHERE id = $1", [job.id]);
  });
}

async function rejectOrder(
  client: import("pg").PoolClient,
  jobId: number,
  order: WorkerOrder,
  code: string
): Promise<void> {
  await releaseReservation(client, order);
  await client.query(
    "UPDATE orders SET status = 'REJECTED', rejection_code = $2, reserved_cash = 0, reserved_quantity = 0, updated_at = now() WHERE id = $1",
    [order.id, code]
  );
  await client.query(
    "INSERT INTO order_events (order_id, event_type, details) VALUES ($1, 'REJECTED', $2)",
    [order.id, JSON.stringify({ code })]
  );
  await client.query("UPDATE outbox_jobs SET status = 'DONE', lease_until = NULL, updated_at = now() WHERE id = $1", [jobId]);
}

export async function startWorker(): Promise<void> {
  console.log(JSON.stringify({ level: "info", event: "worker_started" }));
  while (true) {
    try {
      const worked = await runOneJob();
      if (!worked) await new Promise((resolve) => setTimeout(resolve, config.workerPollMs));
    } catch {
      console.error(JSON.stringify({ level: "error", event: "worker_iteration_failed" }));
      await new Promise((resolve) => setTimeout(resolve, config.workerPollMs));
    }
  }
}

export async function stopWorker(): Promise<void> {
  await pool.end();
}
