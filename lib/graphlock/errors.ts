export type GraphLockErrorCode = "INPUT" | "FORMAT" | "DENIED" | "UNAVAILABLE";

export class GraphLockError extends Error {
  constructor(
    readonly code: GraphLockErrorCode,
    message: string,
  ) {
    super(message);
    this.name = "GraphLockError";
  }
}

export const DENIED_TEXT = "Access denied: wrong password or altered message.";
