import type { ErrorCode } from "../lib/types";

export class ToolError extends Error {
  constructor(
    readonly code: ErrorCode,
    message: string,
  ) {
    super(message);
  }
}

export const fail = (code: ErrorCode, message: string): never => {
  throw new ToolError(code, message);
};
