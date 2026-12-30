export type ErrorCode =
  | "MALFORMED" | "UNAUTHENTICATED" | "FORBIDDEN" | "NOT_FOUND" | "CONFLICT" | "POSSIBLE_DUPLICATE" | "SAME_PROBLEM"
  | "VALIDATION_ERROR" | "RATE_LIMITED" | "INTERNAL";

/** An error that is safe to show. Anything else becomes a generic 500. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode,
    message: string,
    readonly extra: { fields?: Record<string, string>; retryAfter?: number; existing?: { id: string; refNo: string }; reported?: { refNo: string; people: number } } = {},
  ) {
    super(message);
  }
}

export const notFound = () => new ApiError(404, "NOT_FOUND", "Not found, or not yours to see.");
export const forbidden = (message = "Your role cannot do this.") => new ApiError(403, "FORBIDDEN", message);
export const conflict = (message: string) => new ApiError(409, "CONFLICT", message);
export const invalid = (fields: Record<string, string>) => new ApiError(422, "VALIDATION_ERROR", Object.values(fields)[0] ?? "Check the form.", { fields });
