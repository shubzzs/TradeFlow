import "dotenv/config";

function integer(name: string, value: string | undefined, fallback: number): number {
  const parsed = Number(value ?? fallback);
  if (!Number.isSafeInteger(parsed) || parsed <= 0) {
    throw new Error(`${name} must be a positive integer`);
  }
  return parsed;
}

export const config = {
  get port(): number {
    return integer("PORT", process.env.PORT, 3000);
  },
  get databaseUrl(): string {
    const value = process.env.DATABASE_URL;
    if (!value) throw new Error("DATABASE_URL is required");
    return value;
  },
  get jwtSecret(): string {
    const value = process.env.JWT_SECRET;
    if (!value || value.length < 32) throw new Error("JWT_SECRET must be at least 32 characters");
    return value;
  },
  get jwtTtlSeconds(): number {
    return integer("JWT_TTL_SECONDS", process.env.JWT_TTL_SECONDS, 900);
  },
  get feeBps(): number {
    const value = Number(process.env.SIMULATED_FEE_BPS ?? 10);
    if (!Number.isInteger(value) || value < 0 || value > 10000) {
      throw new Error("SIMULATED_FEE_BPS must be an integer from 0 to 10000");
    }
    return value;
  },
  get workerPollMs(): number {
    return integer("WORKER_POLL_MS", process.env.WORKER_POLL_MS, 500);
  },
  get workerLeaseSeconds(): number {
    return integer("WORKER_LEASE_SECONDS", process.env.WORKER_LEASE_SECONDS, 30);
  },
  get workerMaxAttempts(): number {
    return integer("WORKER_MAX_ATTEMPTS", process.env.WORKER_MAX_ATTEMPTS, 5);
  }
};
