export type ErrorCode =
  | "UNAVAILABLE"
  | "PERMISSION_DENIED"
  | "INVALID_INPUT"
  | "UNSUPPORTED"
  | "LIMIT_EXCEEDED";
export class AdminError extends Error {
  constructor(
    public readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}
export function failure(error: unknown) {
  return error instanceof AdminError
    ? { code: error.code, message: error.message }
    : {
        code: "UNAVAILABLE",
        message:
          "Local observer unavailable; check its service and permissions.",
      };
}
