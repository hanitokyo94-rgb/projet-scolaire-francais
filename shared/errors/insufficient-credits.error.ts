/**
 * Thrown when a guild's credit balance is too low to cover an operation.
 *
 * Must survive the bot's error-swallowing layers (askAI / runAgentLoop) so the
 * user sees a "recharge/subscribe" message instead of a generic technical error.
 * Detection uses both `instanceof` and the `code` string, because the bot runs
 * CommonJS while the server runs ESM — the same class identity is not guaranteed
 * across the module boundary, but the `code` always is.
 */
export const INSUFFICIENT_CREDITS_CODE = "INSUFFICIENT_CREDITS";

export class InsufficientCreditsError extends Error {
  readonly code = INSUFFICIENT_CREDITS_CODE;
  readonly guildId: string;
  readonly required: number;
  readonly available: number;

  constructor(guildId: string, required: number, available: number) {
    super(
      `Insufficient credits for guild ${guildId}: required ${required}, available ${available}`,
    );
    this.name = "InsufficientCreditsError";
    this.guildId = guildId;
    this.required = required;
    this.available = available;
    // Restore prototype chain (TS target < ES2015 interop safety)
    Object.setPrototypeOf(this, InsufficientCreditsError.prototype);
  }
}

/** Robust cross-module check (ESM server ↔ CommonJS bot). */
export function isInsufficientCreditsError(err: unknown): err is InsufficientCreditsError {
  return (
    err instanceof InsufficientCreditsError ||
    (typeof err === "object" &&
      err !== null &&
      (err as { code?: string }).code === INSUFFICIENT_CREDITS_CODE)
  );
}
