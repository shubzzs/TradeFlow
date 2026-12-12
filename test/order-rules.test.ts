import { describe, expect, it } from "vitest";
import { Decimal } from "decimal.js";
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
  it("rounds simulated fees upward to the currency precision without float arithmetic", () => {
    expect(calculateFee(new Decimal("62.50"), 10).toFixed(2)).toBe("0.07");
    expect(calculateFee(new Decimal("100.00"), 10).toFixed(2)).toBe("0.10");
  });

  it("evaluates limit orders once against the simulated price", () => {
    const price = new Decimal("25.00");
    expect(isLimitExecutable("BUY", new Decimal("25.00"), price)).toBe(true);
    expect(isLimitExecutable("BUY", new Decimal("24.99"), price)).toBe(false);
    expect(isLimitExecutable("SELL", new Decimal("25.01"), price)).toBe(false);
    expect(isLimitExecutable("SELL", new Decimal("24.99"), price)).toBe(true);
  });
});
