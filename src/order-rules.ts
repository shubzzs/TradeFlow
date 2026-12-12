import { Decimal } from "decimal.js";

export function calculateFee(amount: Decimal, feeBps: number): Decimal {
  return amount.mul(feeBps).div(10000).toDecimalPlaces(2, Decimal.ROUND_CEIL);
}

export function isLimitExecutable(
  side: "BUY" | "SELL",
  limitPrice: Decimal | null,
  simulatedPrice: Decimal
): boolean {
  if (limitPrice === null) return true;
  return side === "BUY" ? limitPrice.gte(simulatedPrice) : limitPrice.lte(simulatedPrice);
}
