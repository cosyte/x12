/**
 * Fatal error taxonomy for the `@cosyte/x12` parser pipeline. Four Tier-3
 * codes cover every unrecoverable structural failure; anything
 * less severe is a Tier-2 warning (see `./warnings.ts`). `X12ParseError` is
 * thrown directly; consumers narrow via the `code` discriminant. The set is
 * open: a later release may add a code, so a consumer keeps a default branch.
 * A code is never renamed or removed without a changeset that says so
 * (`test/warning-codes.snapshot.test.ts` holds the set).
 */

import type { X12Position } from "./types.js";
import type { X12ParseWarning, X12WarningCode } from "./warnings.js";

/**
 * Stable string codes for every Tier-3 fatal `parseX12` may throw. There are
 * four today, and the set is open: a later release may add one, so a consumer
 * that narrows on `err.code` keeps a default branch.
 *
 * @example
 * ```ts
 * import { parseX12, X12_FATAL_CODES, X12ParseError } from "@cosyte/x12";
 * try {
 *   parseX12("");
 * } catch (err) {
 *   if (err instanceof X12ParseError && err.code === X12_FATAL_CODES.X12_EMPTY_INPUT) {
 *     // handle empty input
 *   }
 * }
 * ```
 */
export const X12_FATAL_CODES = {
  X12_NO_ISA_HEADER: "X12_NO_ISA_HEADER",
  X12_ISA_TOO_SHORT: "X12_ISA_TOO_SHORT",
  X12_INVALID_DELIMITERS: "X12_INVALID_DELIMITERS",
  X12_EMPTY_INPUT: "X12_EMPTY_INPUT",
} as const;

/**
 * The four Tier-3 fatal codes. `X12ParseError.code` is this or, when strict
 * mode escalated a warning, an `X12WarningCode`. Narrowing on it lets
 * consumers write exhaustive `switch` blocks (enabled by the
 * `switch-exhaustiveness-check` lint rule) and guarantees a typo-free
 * comparison against the `X12_FATAL_CODES` registry.
 *
 * @example
 * ```ts
 * import type { X12FatalCode } from "@cosyte/x12";
 * function describe(code: X12FatalCode): string {
 *   switch (code) {
 *     case "X12_EMPTY_INPUT":
 *       return "input was empty";
 *     case "X12_NO_ISA_HEADER":
 *       return "missing ISA";
 *     case "X12_ISA_TOO_SHORT":
 *       return "ISA truncated";
 *     case "X12_INVALID_DELIMITERS":
 *       return "bad ISA delimiters";
 *   }
 * }
 * ```
 */
export type X12FatalCode = (typeof X12_FATAL_CODES)[keyof typeof X12_FATAL_CODES];

/**
 * Thrown by `parseX12` when the input violates one of the 4 unrecoverable
 * Tier-3 structural rules (missing ISA, truncated ISA, invalid ISA
 * delimiters, or empty input), and by strict mode for the first warning.
 * Carries a code and a position, and never any bytes of the input.
 *
 * @remarks
 * `snippet` is deprecated and always the empty string. It once held up to 64
 * characters of the start of the input on the four Tier-3 fatals, which on
 * real traffic could carry PHI into an error reporter. The key stays for one
 * minor release so code that reads it keeps compiling, and is then removed.
 * Log `code` and `position`.
 *
 * @example
 * ```ts
 * import { parseX12, X12ParseError } from "@cosyte/x12";
 * try {
 *   parseX12("");
 * } catch (err) {
 *   if (err instanceof X12ParseError && err.code === "X12_EMPTY_INPUT") {
 *     // handle empty input: err.code and err.position say what and where
 *   }
 * }
 * ```
 */
export class X12ParseError extends Error {
  /**
   * One of the four Tier-3 fatal codes, or, when strict mode escalated a
   * warning, that warning's code. A consumer narrows on this one field and
   * keeps a default branch, because both sets are open.
   */
  public readonly code: X12FatalCode | X12WarningCode;
  public readonly position: X12Position;
  /**
   * Always the empty string: no error carries bytes of the input.
   *
   * @deprecated Read `code` and `position` instead. This key is removed in
   * the next minor release.
   */
  public readonly snippet: string = "";

  /**
   * Construct a new `X12ParseError`. Every field is required so every
   * thrower populates full positional context.
   *
   * @internal
   */
  public constructor(code: X12FatalCode | X12WarningCode, message: string, position: X12Position) {
    super(message);
    this.name = "X12ParseError";
    this.code = code;
    this.position = position;
  }
}

/**
 * The error strict mode throws for a Tier-2 warning: its code, its
 * registry-built message and its position. `parseX12` and
 * `readTransactionSets` both throw it as the warning is raised.
 *
 * @internal
 */
export function strictError(w: X12ParseWarning): X12ParseError {
  return new X12ParseError(w.code, w.message, w.position);
}

/**
 * The former name of {@link X12_FATAL_CODES}, the same object.
 *
 * @deprecated Use `X12_FATAL_CODES`. This name is removed in the next minor release.
 */
export const FATAL_CODES: typeof X12_FATAL_CODES = X12_FATAL_CODES;
