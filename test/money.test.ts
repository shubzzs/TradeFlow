import { describe, expect, it } from "vitest";
import {
  exceedsMinorUnitLimit,
  feeMinorUnits,
  formatMinorUnits,
  formatQuantityMicros,
  notionalMinorUnits,
  parseScaledInteger,
  reservedCashMinorUnits,
  toQuantityMicros
} from "../src/money.js";

describe("integer money and quantity arithmetic", () => {
  it("converts API decimal strings to integer cents and micro-units", () => {
    expect(parseScaledInteger("25.00", 2)).toBe(2500n);
    expect(formatMinorUnits(9994995n)).toBe("99949.95");
    expect(toQuantityMicros("2.500001")).toBe(2500001n);
    expect(formatQuantityMicros(2500001n)).toBe("2.500001");
  });

  it("rounds notionals half-up and fees upward using integer arithmetic", () => {
    expect(notionalMinorUnits(1n, 500000n)).toBe(1n);
    expect(notionalMinorUnits(2500n, 2500001n)).toBe(6250n);
    expect(feeMinorUnits(6250n, 10)).toBe(7n);
    expect(reservedCashMinorUnits(2500n, 10000n, 10)).toBe(26n);
  });

  it("rejects malformed or over-precision values and detects BIGINT overflow", () => {
    expect(() => parseScaledInteger("1.001", 2)).toThrow();
    expect(() => parseScaledInteger("1e2", 2)).toThrow();
    expect(exceedsMinorUnitLimit(9_223_372_036_854_775_807n)).toBe(false);
    expect(exceedsMinorUnitLimit(9_223_372_036_854_775_808n)).toBe(true);
  });
});
