import { feeMinorUnits, isLimitPriceExecutable } from "./money.js";

export function calculateFee(notionalMinorUnits: bigint, feeBps: number): bigint {
  return feeMinorUnits(notionalMinorUnits, feeBps);
}

export function isLimitExecutable(
  side: "BUY" | "SELL",
  limitPriceMinorUnits: bigint | null,
  simulatedPriceMinorUnits: bigint
): boolean {
  return isLimitPriceExecutable(side, limitPriceMinorUnits, simulatedPriceMinorUnits);
}
