import { describe, expect, it } from "vitest";
import { AppError, errorResponse } from "../src/errors.js";

describe("public error responses", () => {
  it("preserves safe application errors", () => {
    expect(errorResponse(new AppError(409, "ORDER_CONFLICT", "Order cannot be changed"))).toEqual({
      status: 409,
      body: { error: { code: "ORDER_CONFLICT", message: "Order cannot be changed" } }
    });
  });

  it("does not expose unexpected error details", () => {
    expect(errorResponse(new Error("SELECT password_hash FROM users"))).toEqual({
      status: 500,
      body: { error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" } }
    });
  });

  it("maps oversized JSON bodies without leaking parser internals", () => {
    expect(errorResponse({ type: "entity.too.large", message: "private parser detail" })).toEqual({
      status: 413,
      body: { error: { code: "REQUEST_TOO_LARGE", message: "Request body exceeds the allowed size" } }
    });
  });

  it("maps malformed JSON parser errors without treating unrelated syntax failures as client errors", () => {
    expect(errorResponse({ type: "entity.parse.failed", message: "private parser detail" }).status).toBe(400);
    expect(errorResponse(new SyntaxError("internal implementation error")).status).toBe(500);
  });
});
