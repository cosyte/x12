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
 * import { parseX12, FATAL_CODES, X12ParseError } from "@cosyte/x12";
 * try {
 *   parseX12("");
 * } catch (err) {
 *   if (err instanceof X12ParseError && err.code === FATAL_CODES.X12_EMPTY_INPUT) {
 *     // handle empty input
 *   }
 * }
 * ```
 */
export const FATAL_CODES = {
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
 * comparison against the `FATAL_CODES` registry.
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
export type X12FatalCode = (typeof FATAL_CODES)[keyof typeof FATAL_CODES];

/**
 * Maximum chars retained on `X12ParseError.snippet`. The snippet may carry
 * PHI/PII when parsing real interchanges - keeping it bounded limits the
 * blast radius and pairs with the documented consumer-redaction boundary
 * (see the `@remarks` on {@link X12ParseError}: Tier-3 fatals only).
 * The upper bound is about 64 chars: we cap at 63 plus the 1-char Unicode
 * ellipsis, 64 in total.
 *
 * @internal
 */
const SNIPPET_MAX_INPUT = 63;

/**
 * Build a bounded snippet of input for attachment to a fatal error.
 * Truncates to {@link SNIPPET_MAX_INPUT} chars + a 1-char Unicode ellipsis
 * so the returned string is never longer than 64 chars.
 *
 * @internal
 */
export function snippet(input: string): string {
  return input.length > SNIPPET_MAX_INPUT ? input.slice(0, SNIPPET_MAX_INPUT) + "…" : input;
}

/**
 * Thrown by `parseX12` when the input violates one of the 4 unrecoverable
 * Tier-3 structural rules (missing ISA, truncated ISA, invalid ISA
 * delimiters, or empty input). Carries positional context plus a short
 * snippet of the offending input so consumers can log actionable errors.
 *
 * @remarks
 * `snippet` is the library's ONE deliberate PHI exception, and it exists for
 * the four Tier-3 structural fatals only. Those are raised before the
 * envelope is readable and are undebuggable without a few bytes of context.
 * It may contain PHI/PII when parsing real interchanges (member IDs appear in
 * ISA-06/08 only as trading-partner IDs, not patient identity, but a real
 * claim / eligibility body elsewhere in the input can carry PHI). Redact at
 * the call site if required by your compliance posture; the library does not
 * redact snippets itself.
 *
 * A strict-mode escalation of a Tier-2 warning carries `snippet: ""`. That
 * error's `message` is the same frozen-registry entry the warning carried and
 * `position` locates it, so there is nothing to attach and nothing to
 * redact.
 *
 * @example
 * ```ts
 * import { parseX12, X12ParseError } from "@cosyte/x12";
 * try {
 *   parseX12("");
 * } catch (err) {
 *   if (err instanceof X12ParseError && err.code === "X12_EMPTY_INPUT") {
 *     // handle empty input - err.position, err.snippet available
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
  public readonly snippet: string;

  /**
   * Construct a new `X12ParseError`. All four fields are required so every
   * thrower populates full positional context.
   *
   * @internal
   */
  public constructor(
    code: X12FatalCode | X12WarningCode,
    message: string,
    position: X12Position,
    snippetText: string,
  ) {
    super(message);
    this.name = "X12ParseError";
    this.code = code;
    this.position = position;
    this.snippet = snippetText;
  }
}

/**
 * The error strict mode throws for a Tier-2 warning: its code, its
 * registry-built message and its position, with no snippet. `parseX12` and
 * `readTransactionSets` both throw it as the warning is raised.
 *
 * @internal
 */
export function strictError(w: X12ParseWarning): X12ParseError {
  return new X12ParseError(w.code, w.message, w.position, "");
}
