import { describe, expect, it } from "vitest";
import { createOrderSchema } from "../src/orders.js";
import { calculateFee, isLimitExecutable } from "../src/order-rules.js";

describe("order request validation", () => {
  it("accepts decimal-string market orders and normalizes symbols", () => {
    const result = createOrderSchema.parse({
      symbol: "acme",
      side: "BUY",
      type: "MARKET",
      quantity: "2.500001"
    });

    expect(result.symbol).toBe("ACME");
    expect(result.quantity).toBe("2.500001");
  });

  it("requires a limit price only for limit orders and rejects unknown fields", () => {
    expect(createOrderSchema.safeParse({
      symbol: "ACME", side: "BUY", type: "LIMIT", quantity: "1"
    }).success).toBe(false);
    expect(createOrderSchema.safeParse({
      symbol: "ACME", side: "BUY", type: "MARKET", quantity: "1", unexpected: true
    }).success).toBe(false);
    expect(createOrderSchema.safeParse({
      symbol: "ACME", side: "SELL", type: "LIMIT", quantity: "1", limitPrice: "12.345"
    }).success).toBe(false);
    expect(createOrderSchema.safeParse({
      symbol: "ACME", side: "BUY", type: "MARKET", quantity: "1", limitPrice: "12.00"
    }).success).toBe(false);
  });

  it("rejects zero, excessive precision, and non-decimal financial values", () => {
    for (const quantity of ["0", "1.1234567", "1e2", "-1"]) {
      expect(createOrderSchema.safeParse({
        symbol: "ACME", side: "BUY", type: "MARKET", quantity
      }).success).toBe(false);
    }
  });
});

describe("simulator financial and limit rules", () => {
  it("rounds fees upward to one minor unit", () => {
    expect(calculateFee(6250n, 10)).toBe(7n);
    expect(calculateFee(10000n, 10)).toBe(10n);
  });

  it("evaluates limit orders once against the simulated price", () => {
    const price = 2500n;
    expect(isLimitExecutable("BUY", 2500n, price)).toBe(true);
    expect(isLimitExecutable("BUY", 2499n, price)).toBe(false);
    expect(isLimitExecutable("SELL", 2501n, price)).toBe(false);
    expect(isLimitExecutable("SELL", 2499n, price)).toBe(true);
  });
});
