export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function errorResponse(error: unknown): {
  status: number;
  body: { error: { code: string; message: string } };
} {
  if (error instanceof AppError) {
    return { status: error.status, body: { error: { code: error.code, message: error.message } } };
  }
  if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.parse.failed") {
    return { status: 400, body: { error: { code: "INVALID_JSON", message: "Request body must be valid JSON" } } };
  }
  if (typeof error === "object" && error !== null && "type" in error && error.type === "entity.too.large") {
    return { status: 413, body: { error: { code: "REQUEST_TOO_LARGE", message: "Request body exceeds the allowed size" } } };
  }
  return { status: 500, body: { error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" } } };
}
