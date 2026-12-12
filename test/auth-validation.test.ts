import { describe, expect, it } from "vitest";
import { credentialsSchema } from "../src/auth.js";

describe("credential validation", () => {
  it("normalizes email casing", () => {
    expect(credentialsSchema.parse({
      email: "Learner@Example.Test",
      password: "example-password-123"
    }).email).toBe("learner@example.test");
  });

  it("rejects passwords that exceed bcrypt's byte limit", () => {
    expect(credentialsSchema.safeParse({
      email: "learner@example.test",
      password: "🧪".repeat(19)
    }).success).toBe(false);
  });
});
