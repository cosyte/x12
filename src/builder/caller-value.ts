/**
 * The bounded rendering of a configuration name the caller chose, for the
 * refusals `defineX12Profile()` throws: a profile name, a quirk id, an effect,
 * a fixture path or an expected-warning code.
 *
 * ## A `build*` refusal renders nothing from here
 *
 * The parse side carries no input in a diagnostic: no warning factory takes a
 * value parameter, and `message` is a lookup into the frozen
 * `ALL_WARNING_MESSAGES` table. The builders hold the same line. A builder is
 * handed data (a control number, a code, a count, an amount), and on the
 * acknowledgment path that data is copied from a document the caller received,
 * so a `build*` refusal names the field and the place and never the value. A
 * builder module imports nothing from this one.
 *
 * A profile is configuration rather than data: the caller wrote the name and
 * the quirk ids in their own source, so naming them back is how they find which
 * definition failed. Those names are bounded here, because a quirk id has no
 * length limit of its own.
 *
 * ## The names say `BUILD_REFUSAL_*`
 *
 * The two exported constants were introduced when builder refusals rendered a
 * bounded value, and they are published under those names. They now bound the
 * profile refusals only. The names are kept, because renaming a published
 * constant is a change every caller must act on.
 *
 * ## What is bounded and what is not
 *
 * - **Bounded:** the number of UTF-16 code units. The rendered fragment never
 *   exceeds {@link BUILD_REFUSAL_VALUE_MAX_RENDERED}. **Code units, not bytes**:
 *   an all-astral value renders 86 units but 152 UTF-8 bytes, and a CJK one
 *   around 216. Every figure this package publishes says "characters" for that
 *   reason. A slice at the bound can also split a surrogate pair, leaving a lone
 *   surrogate that becomes U+FFFD once the message is UTF-8 encoded; the bound
 *   holds regardless, and the fragment is diagnostic text, not data.
 * - **NOT escaped, and this is not an oversight.** The surviving characters are
 *   whatever the caller supplied, including a quote or a newline. A refusal
 *   message is therefore bounded but not guaranteed to be a single log line.
 */

/**
 * How many characters of a caller-chosen name survive into a
 * `defineX12Profile()` refusal message. It is 63, the bound the parse error's
 * input copy once had. No `build*` refusal renders a value.
 *
 * @example
 * ```ts
 * import { BUILD_REFUSAL_VALUE_MAX_LENGTH } from "@cosyte/x12";
 * BUILD_REFUSAL_VALUE_MAX_LENGTH; // 63
 * ```
 */
export const BUILD_REFUSAL_VALUE_MAX_LENGTH = 63;

/**
 * Widest decimal rendering of a JavaScript string's `length` this bound allows
 * for. Measured on the Node 22 this package targets,
 * `buffer.constants.MAX_STRING_LENGTH` is 536,870,888 (2^29 - 24), which is
 * **nine** digits; ten is carried deliberately as one digit of headroom against
 * a future engine limit, not because any engine needs it today. An earlier
 * revision of this comment claimed 2^32 - 2, which is simply wrong - the
 * conclusion erred conservative, but the stated ground did not hold. @internal
 */
const MAX_LENGTH_DIGITS = 10;

/**
 * Hard ceiling, in characters, on the fragment {@link renderCallerValue}
 * returns: {@link BUILD_REFUSAL_VALUE_MAX_LENGTH} surviving characters, two
 * quotes, one ellipsis, and the ` (N characters)` suffix at its widest.
 * {@link renderCallerJson} is held to the same ceiling and comes in two
 * characters under it, because JSON supplies its own quotes.
 *
 * **This is the bound on the FRAGMENT, not on the message.** A refusal message
 * is this plus the site's own fixed template text, which differs per site, so
 * the message is bounded by a constant but not by *this* constant. Do not quote
 * the ceiling as though it were a message length. The suite asserts the
 * fragment against this constant and each message against its own site.
 *
 * @example
 * ```ts
 * import { BUILD_REFUSAL_VALUE_MAX_RENDERED } from "@cosyte/x12";
 * BUILD_REFUSAL_VALUE_MAX_RENDERED; // 90
 * ```
 */
export const BUILD_REFUSAL_VALUE_MAX_RENDERED =
  BUILD_REFUSAL_VALUE_MAX_LENGTH + 2 + 1 + " ( characters)".length + MAX_LENGTH_DIGITS;

/**
 * Render a caller-chosen name as a bounded, quoted fragment for a
 * `defineX12Profile()` refusal message. No `build*` refusal calls it: a builder
 * names the field and the place, never the value, and
 * `test/builder-refusal-bounds.test.ts` scans every builder module and fails on
 * one that renders a value. That scan keys on `throw new *BuildError(` and on
 * template-literal holes, so it is a strong tripwire for the shape this library
 * uses rather than a proof over every shape one could write.
 *
 * Returns the value quoted when it fits, and otherwise the first
 * {@link BUILD_REFUSAL_VALUE_MAX_LENGTH} characters, an ellipsis, and the true
 * length.
 *
 * @example
 * ```ts
 * import { renderCallerValue } from "@cosyte/x12";
 * renderCallerValue("000000001");        // '"000000001"'
 * renderCallerValue("9".repeat(120000)); // '"999…" (120000 characters)'
 * ```
 */
export function renderCallerValue(value: string | number): string {
  const text = coerce(value);
  if (text.length <= BUILD_REFUSAL_VALUE_MAX_LENGTH) return `"${text}"`;
  return `"${text.slice(0, BUILD_REFUSAL_VALUE_MAX_LENGTH)}…" (${String(text.length)} characters)`;
}

/**
 * Coerce defensively before measuring.
 *
 * **This is not belt-and-braces; it is a regression this function caused once.**
 * The refusal sites it replaced interpolated the value into a template
 * literal, which coerces anything. Reading `.length` and `.slice` directly does
 * not: a JavaScript or JSON-driven caller who passes a *number* where the types
 * say `string` - a control number off `JSON.parse`, say - turned a typed,
 * code-tagged `X12BuildError` into an uncaught `TypeError` with no `code` at
 * all, which is precisely the surface this library tells consumers to branch
 * on. A TypeScript caller could not reach it; the published `@cosyte/cli` path
 * could. The refusal must survive whatever it is handed, so coercion never
 * throws either. @internal
 */
function coerce(value: unknown): string {
  if (typeof value === "string") return value;
  try {
    return String(value);
  } catch {
    // A `toString` that throws (a null-prototype object, a hostile proxy).
    return "[unrenderable value]";
  }
}

/**
 * Render a caller-supplied value as a bounded JSON fragment, for the refusal
 * sites where the value's TYPE is the thing that is wrong.
 *
 * `defineX12Profile()` reports a bad `name`, quirk `id`, `effect`, `fixture` or
 * expected-warning code with `JSON.stringify`, and that distinction is
 * diagnostically load-bearing: `null` and `"null"` are different mistakes, and
 * `{@link renderCallerValue}` would coerce both to the same text. So this keeps
 * `JSON.stringify` and bounds its OUTPUT, rather than replacing it.
 *
 * Three things it does not do, each deliberate:
 *
 * - **It never throws.** `JSON.stringify` throws on a circular structure, on a
 *   `BigInt`, and on any hostile `toJSON`. A refusal that dies inside its own
 *   error message hands the caller an uncaught `TypeError` with no `code`,
 *   which is the exact regression `renderCallerValue` was made to coerce away.
 *   An unrenderable value becomes `[unrenderable value]`.
 * - **It does not bound the ARGUMENT, only the rendering.** A 120,000-element
 *   array is still walked by `JSON.stringify` before this truncates the result.
 *   The bound is on what reaches the message, not on the work done to build it.
 * - **It reports the length of the JSON TEXT**, not of the underlying value:
 *   `JSON.stringify` escapes, so a 63-character string with newlines in it is
 *   longer once quoted, and the number in the suffix is the number that
 *   matches the text it truncated.
 *
 * @example
 * ```ts
 * renderCallerJson("acme");            // '"acme"'
 * renderCallerJson(null);              // 'null'
 * renderCallerJson(undefined);         // 'undefined'
 * renderCallerJson("9".repeat(120000)); // '"999… (120002 characters)'
 * ```
 *
 * @internal
 */
export function renderCallerJson(value: unknown): string {
  let text: string;
  try {
    // `JSON.stringify(undefined)` is `undefined`, not a string, and the sites
    // that call this render an absent value as the word `undefined` today.
    text = JSON.stringify(value) ?? "undefined";
  } catch {
    return "[unrenderable value]";
  }
  if (text.length <= BUILD_REFUSAL_VALUE_MAX_LENGTH) return text;
  // No closing quote is fabricated. JSON supplies its own delimiters and they
  // are not always quotes: closing an array or an object with `"` would be a
  // lie about what the caller passed.
  return `${text.slice(0, BUILD_REFUSAL_VALUE_MAX_LENGTH)}… (${String(text.length)} characters)`;
}
