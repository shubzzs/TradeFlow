const MONEY_SCALE = 2;
const QUANTITY_SCALE = 6;
const QUANTITY_FACTOR = 10n ** BigInt(QUANTITY_SCALE);

export const MAX_MINOR_UNITS = 9_223_372_036_854_775_807n;

export function parseScaledInteger(value: string, scale: number): bigint {
  const match = /^(0|[1-9]\d*)(?:\.(\d+))?$/.exec(value);
  if (!match) throw new Error("Invalid non-negative decimal value");
  const fraction = match[2] ?? "";
  if (fraction.length > scale) throw new Error("Decimal value exceeds supported precision");
  const factor = 10n ** BigInt(scale);
  return BigInt(match[1]!) * factor + BigInt(fraction.padEnd(scale, "0") || "0");
}

export function formatScaledInteger(value: bigint | string, scale: number): string {
  const scaled = typeof value === "bigint" ? value : BigInt(value);
  const sign = scaled < 0n ? "-" : "";
  const absolute = scaled < 0n ? -scaled : scaled;
  const factor = 10n ** BigInt(scale);
  const whole = absolute / factor;
  if (scale === 0) return `${sign}${whole}`;
  const fraction = String(absolute % factor).padStart(scale, "0");
  return `${sign}${whole}.${fraction}`;
}

export function toMinorUnits(value: bigint | string): bigint {
  return typeof value === "bigint" ? value : BigInt(value);
}

export function toQuantityMicros(value: string): bigint {
  return parseScaledInteger(value, QUANTITY_SCALE);
}

export function formatMinorUnits(value: bigint | string): string {
  return formatScaledInteger(toMinorUnits(value), MONEY_SCALE);
}

export function formatQuantityMicros(value: bigint | string): string {
  return formatScaledInteger(typeof value === "bigint" ? value : parseScaledInteger(value, QUANTITY_SCALE), QUANTITY_SCALE);
}

export function roundRatioHalfUp(numerator: bigint, denominator: bigint): bigint {
  if (numerator < 0n || denominator <= 0n) throw new Error("Expected non-negative values and a positive denominator");
  return (numerator * 2n + denominator) / (denominator * 2n);
}

export function ceilRatio(numerator: bigint, denominator: bigint): bigint {
  if (numerator < 0n || denominator <= 0n) throw new Error("Expected non-negative values and a positive denominator");
  return (numerator + denominator - 1n) / denominator;
}

export function notionalMinorUnits(priceMinorUnits: bigint, quantityMicros: bigint): bigint {
  if (priceMinorUnits < 0n || quantityMicros < 0n) throw new Error("Expected non-negative money and quantity");
  return roundRatioHalfUp(priceMinorUnits * quantityMicros, QUANTITY_FACTOR);
}

export function feeMinorUnits(notional: bigint, feeBps: number): bigint {
  if (notional < 0n || !Number.isInteger(feeBps) || feeBps < 0 || feeBps > 10000) {
    throw new Error("Invalid notional or fee rate");
  }
  return ceilRatio(notional * BigInt(feeBps), 10000n);
}

export function reservedCashMinorUnits(
  priceMinorUnits: bigint,
  quantityMicros: bigint,
  feeBps: number
): bigint {
  const notional = notionalMinorUnits(priceMinorUnits, quantityMicros);
  return notional + feeMinorUnits(notional, feeBps);
}

export function exceedsMinorUnitLimit(value: bigint): boolean {
  return value < 0n || value > MAX_MINOR_UNITS;
}

export function isLimitPriceExecutable(
  side: "BUY" | "SELL",
  limitPriceMinorUnits: bigint | null,
  simulatedPriceMinorUnits: bigint
): boolean {
  if (limitPriceMinorUnits === null) return true;
  return side === "BUY"
    ? limitPriceMinorUnits >= simulatedPriceMinorUnits
    : limitPriceMinorUnits <= simulatedPriceMinorUnits;
}
