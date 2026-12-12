import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { randomBytes } from "node:crypto";
import { z } from "zod";
import { config } from "./config.js";
import { pool, inTransaction } from "./db.js";
import { AppError } from "./errors.js";

export const credentialsSchema = z.object({
  email: z.string().trim().email().max(254).transform((email) => email.toLowerCase()),
  password: z.string().min(12).max(72).refine(
    (password) => Buffer.byteLength(password, "utf8") <= 72,
    "Password must not exceed bcrypt's 72-byte limit"
  )
}).strict();

export type AuthUser = { id: string; email: string };
const dummyPasswordHash = bcrypt.hashSync(randomBytes(32).toString("base64"), 12);

export async function register(email: string, password: string): Promise<AuthUser> {
  const passwordHash = await bcrypt.hash(password, 12);
  try {
    return await inTransaction(async (client) => {
      const { rows } = await client.query<AuthUser>(
        "INSERT INTO users (email, password_hash) VALUES ($1, $2) RETURNING id, email",
        [email, passwordHash]
      );
      const user = rows[0];
      if (!user) throw new Error("User insert returned no row");
      await client.query("INSERT INTO accounts (user_id) VALUES ($1)", [user.id]);
      return user;
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists");
    throw error;
  }
}

export async function authenticate(email: string, password: string): Promise<AuthUser> {
  const { rows } = await pool.query<AuthUser & { password_hash: string }>(
    "SELECT id, email, password_hash FROM users WHERE email = $1",
    [email]
  );
  const user = rows[0];
  const passwordMatches = await bcrypt.compare(password, user?.password_hash ?? dummyPasswordHash);
  if (!user || !passwordMatches) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }
  return { id: user.id, email: user.email };
}

export function issueToken(user: AuthUser): string {
  return jwt.sign({ email: user.email }, config.jwtSecret, {
    subject: user.id,
    expiresIn: config.jwtTtlSeconds,
    issuer: "tradeflow",
    audience: "tradeflow-api"
  });
}

export function verifyToken(token: string): AuthUser {
  try {
    const payload = jwt.verify(token, config.jwtSecret, {
      issuer: "tradeflow",
      audience: "tradeflow-api",
      algorithms: ["HS256"]
    });
    if (typeof payload === "string" || !payload.sub || typeof payload.email !== "string") {
      throw new Error("Invalid token claims");
    }
    return { id: payload.sub, email: payload.email };
  } catch {
    throw new AppError(401, "UNAUTHORIZED", "A valid bearer token is required");
  }
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === "23505";
}
