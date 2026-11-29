/**
 * Shared type definitions consumed across the `@cosyte/x12` parser pipeline.
 * Every type here is deliberately readonly - the parser produces immutable
 * data structures and consumers must not mutate them. Narrowing is done via
 * the `X12ParseWarning.code` and `X12ParseError.code` discriminants defined
 * in sibling files.
 */

// Forward reference to the warning shape owned by `./warnings.ts`. Declared
// with `import type` so it contributes zero runtime cost and `./warnings.ts`
// remains the single source of truth for `X12ParseWarning`.
import type { X12Profile } from "../profiles/types.js";

import type { X12Segment } from "./segment.js";
import type { X12ParseWarning, X12UnexpectedSegmentContext } from "./warnings.js";

/**
 * Positional context attached to every warning and fatal error. Each field has
 * its own base:
 *
 * - `segmentIndex` counts from 0. From `parseX12` it counts across the whole
 *   interchange, so the ISA is 0. From a typed reader (`get835`,
 *   `get837Claims`, and the rest) it counts within the transaction set read,
 *   so the ST is 0 and the value indexes `tx.segments`.
 * - `interchangeIndex`, `groupIndex`, and `transactionIndex` count from 0, as
 *   indexes into the parsed arrays (`ix.groups[groupIndex]`). A typed reader
 *   sees one transaction set and reports `transactionIndex: 0`.
 * - `elementIndex` is the X12 element position, counted from 1 as the
 *   implementation guides number it (ISA-12 is 12), which is also its index
 *   in a segment's `elements`.
 * - `componentIndex` counts from 1 and `repetitionIndex` from 0, as in a
 *   `getSegmentValue` path.
 *
 * All fields past `segmentIndex` are optional - for a top-level fatal like
 * `X12_EMPTY_INPUT` only `segmentIndex: 0` is populated; for a per-element
 * warning deep inside a transaction every field may be set.
 *
 * @remarks
 * With `exactOptionalPropertyTypes: true`, do not pass `interchangeIndex:
 * undefined` explicitly - omit the key instead.
 *
 * @example
 * ```ts
 * import type { X12Position } from "@cosyte/x12";
 * const pos: X12Position = { segmentIndex: 0, interchangeIndex: 0 };
 * ```
 */
export interface X12Position {
  readonly segmentIndex: number;
  readonly interchangeIndex?: number;
  readonly groupIndex?: number;
  readonly transactionIndex?: number;
  readonly elementIndex?: number;
  readonly componentIndex?: number;
  readonly repetitionIndex?: number;
}

/**
 * Callback `parseX12` calls once for each Tier-2 warning it collected, in the
 * order the parser found them. The calls come after the whole input has been
 * decoded and before `parseX12` returns, so by the first call every warning is
 * already in `X12Interchange.warnings`. A callback that throws is ignored and
 * the parse goes on. In strict mode the first warning is thrown as it is
 * raised, and the callback is not called.
 *
 * @example
 * ```ts
 * import { parseX12, type OnWarningCallback } from "@cosyte/x12";
 * const onWarning: OnWarningCallback = (w) => {
 *   console.warn(w.code, w.message);
 * };
 * parseX12(raw, { onWarning });
 * ```
 */
export type OnWarningCallback = (warning: X12ParseWarning) => void;

/**
 * Options accepted by `parseX12` to tune lenient/strict behavior. Every
 * field is optional; `parseX12(raw, {})` is valid and produces the library
 * defaults.
 *
 * @remarks
 * With `exactOptionalPropertyTypes: true`, callers cannot pass
 * `{ strict: undefined }` - either omit the key or pass a boolean.
 *
 * @example
 * ```ts
 * import { parseX12, type X12ParseOptions } from "@cosyte/x12";
 * const opts: X12ParseOptions = {
 *   strict: true,
 *   onWarning: (w) => console.warn(w.code),
 * };
 * parseX12(raw, opts);
 * ```
 */
export interface X12ParseOptions {
  readonly strict?: boolean;
  readonly onWarning?: OnWarningCallback;
  /**
   * A trading-partner {@link X12Profile} to attach to the result. An explicit
   * profile ALWAYS wins over any process-scoped default; pass `null` to opt
   * out of the default for a single call. When omitted, `parseX12` consults
   * `getDefaultProfile()`. The profile is attached as `ix.profile` for
   * attribution and consumed by `partitionWarnings`; it does not alter the
   * lenient parse itself (v1 profiles are descriptive - see the profile
   * subsystem docs).
   */
  readonly profile?: X12Profile | null;
  /**
   * Whether a transaction set's segments are split into elements the first
   * time `segments` is read, rather than during the parse. Default `true`.
   * Every warning is found during the parse either way, in the same order
   * and at the same positions, and what `segments` answers is the same: a
   * lazy parse splits only the segments a split can warn on (a BDS or BIN,
   * or one that ends in a release character) and leaves the rest for the
   * first read of that transaction set's `segments`, which splits them all.
   * Pass `false` to split every segment during the parse.
   */
  readonly lazy?: boolean;
}

/**
 * The four X12 delimiter classes discovered from fixed byte positions inside
 * the ISA envelope. The parser detects all four from the ISA itself - they are
 * NEVER assumed (in particular, `component` is rarely `:` outside Medicare).
 *
 * - `element` - ISA byte 4 (1-indexed); separates the 16 ISA elements.
 * - `repetition` - ISA-11 (byte 83, 1-indexed); separates repetitions inside
 *   an element. Carries the legacy Control Standards Identifier
 *   (typically `U`) for pre-005010 inputs; the parser surfaces it verbatim.
 * - `component` - ISA-16 (byte 105, 1-indexed); separates sub-elements of a
 *   composite. Real-world senders use `:`, `\\`, `^`, `|`, and more.
 * - `segment` - the byte immediately after ISA-16 (byte 106, 1-indexed);
 *   terminates each segment. Typically `~`, often followed by optional
 *   `\r\n` which is silently tolerated.
 *
 * @example
 * ```ts
 * import type { Delimiters } from "@cosyte/x12";
 * const medicare: Delimiters = {
 *   element: "*",
 *   repetition: "^",
 *   component: ":",
 *   segment: "~",
 * };
 * ```
 */
export interface Delimiters {
  readonly element: string;
  readonly repetition: string;
  readonly component: string;
  readonly segment: string;
}

/**
 * The decoded ISA interchange header. ISA-12 is the interchange control
 * version number, `00501` being the HIPAA-mandated baseline, and ISA-13 the
 * interchange control number, which the envelope walker reconciles against
 * IEA-02.
 *
 * `raw` preserves the exact 106-byte ISA + terminator string from input so
 * round-trip serialization is byte-exact regardless of any lenient
 * normalization downstream. `elements` is what splitting that span on the
 * element separator produced, `elements[0]` being the literal `"ISA"` name
 * placeholder. **Element values are stored RAW**, so an entry is byte text
 * and not necessarily the value the sender stated. The 1-indexed mapping onto
 * ISA-01..ISA-16 holds where that split produced exactly 17 entries;
 * `X12_ISA_EXTRA_ELEMENT_SEPARATOR` reports where it did not, and `raw`
 * carries all 106 bytes either way.
 *
 * @example
 * ```ts
 * import type { IsaSegment } from "@cosyte/x12";
 * declare const isa: IsaSegment;
 * isa.raw;             // verbatim 106-byte header
 * isa.elements[13];    // raw text at index 13 of the ISA split
 * ```
 */
export interface IsaSegment {
  readonly raw: string;
  readonly elements: readonly string[];
}

/**
 * The decoded IEA interchange trailer. IEA-01 is the group count and IEA-02
 * the interchange control number, which the envelope walker reconciles
 * against ISA-13.
 *
 * `raw` is the exact segment string (without the segment terminator) and
 * `elements` is 1-indexed (`elements[0]` = `"IEA"`, `elements[1]` = IEA-01,
 * `elements[2]` = IEA-02). **Element values are stored RAW,
 * pre-`?`-unescape**, so an element is the framed byte text of its slot and
 * not necessarily the value the sender stated.
 *
 * @example
 * ```ts
 * import type { IeaSegment } from "@cosyte/x12";
 * declare const iea: IeaSegment;
 * iea.raw;            // verbatim segment text
 * iea.elements[2];    // raw text of IEA-02 (post-element-split, pre-?-unescape)
 * ```
 */
export interface IeaSegment {
  readonly raw: string;
  readonly elements: readonly string[];
}

/**
 * The decoded GS functional group header. GS-01 is the functional ID code
 * (`HC` for claims, `HP` for remittance, etc.), GS-06 the group control
 * number, which reconciles against GE-02, and GS-08 the version /
 * implementation convention reference (e.g. `005010X222A2`).
 *
 * `elements` is 1-indexed (`elements[0]` = `"GS"`, `elements[1]` = GS-01,
 * ..., `elements[8]` = GS-08). **Element values are stored RAW,
 * pre-`?`-unescape**, so an element is the framed byte text of its slot and
 * not necessarily the value the sender stated.
 *
 * @example
 * ```ts
 * import type { GsSegment } from "@cosyte/x12";
 * declare const gs: GsSegment;
 * gs.raw;            // verbatim segment text
 * gs.elements[6];    // raw text of GS-06 (post-element-split, pre-?-unescape)
 * ```
 */
export interface GsSegment {
  readonly raw: string;
  readonly elements: readonly string[];
}

/**
 * The decoded GE functional group trailer. GE-01 is the transaction count,
 * which reconciles against the number of ST/SE pairs in the group, and
 * GE-02 the group control number, which reconciles against GS-06.
 *
 * `elements` is 1-indexed (`elements[0]` = `"GE"`, `elements[1]` = GE-01,
 * `elements[2]` = GE-02). **Element values are stored RAW,
 * pre-`?`-unescape**, so an element is the framed byte text of its slot and
 * not necessarily the value the sender stated.
 *
 * @example
 * ```ts
 * import type { GeSegment } from "@cosyte/x12";
 * declare const ge: GeSegment;
 * ge.raw;            // verbatim segment text
 * ge.elements[2];    // raw text of GE-02 (post-element-split, pre-?-unescape)
 * ```
 */
export interface GeSegment {
  readonly raw: string;
  readonly elements: readonly string[];
}

/**
 * A decoded envelope-level TA1 Interchange Acknowledgment segment. TA1 is
 * NOT a transaction set - per the ASC X12 standard it lives at the envelope
 * level, between ISA and the first GS, or alone inside an ISA..IEA with no
 * GS at all (a TA1-only interchange). One interchange may carry multiple
 * TA1 segments, each acknowledging a prior inbound interchange.
 *
 * TA1-01 is the interchange control number of the acknowledged interchange
 * and the reassociation key. TA1-02 and TA1-03 are
 * its interchange date (YYMMDD) and time (HHMM). TA1-04 is the Interchange
 * Acknowledgment Code, code list I13 (`A` accepted, `E` accepted with
 * errors, `R` rejected), and TA1-05 the Interchange Note Code, code list
 * I18.
 *
 * `elements` is 1-indexed (`elements[0]` = `"TA1"`, `elements[1]` = TA1-01,
 * ..., `elements[5]` = TA1-05). **Element values are stored RAW,
 * pre-`?`-unescape**, so an element is the framed byte text of its slot and
 * not necessarily the value the sender stated.
 *
 * The envelope walker captures TA1 segments here verbatim; the
 * typed-ack model is built on top by `parseTA1`, whose five decoded fields
 * are POST-`?`-unescape. `parseTA1` decodes the FIRST TA1 on an
 * interchange, so on a multi-TA1 inbound it does not necessarily describe
 * the segment you are holding. TA1 contains only structural control /
 * disposition codes - by spec it carries NO PHI.
 *
 * @example
 * ```ts
 * import type { Ta1Segment } from "@cosyte/x12";
 * declare const ta1: Ta1Segment;
 * ta1.raw;            // verbatim segment text
 * ta1.elements[1];    // raw text of TA1-01 (post-element-split, pre-?-unescape)
 * ```
 */
export interface Ta1Segment {
  readonly raw: string;
  readonly elements: readonly string[];
}

/**
 * A single ST..SE transaction set inside a functional group. The parser
 * decodes every body segment via {@link "./segment.js".decodeSegment} so
 * `segments` carries typed {@link X12Segment} entries (ST through SE,
 * inclusive). `rawSegments` mirrors the same list as the verbatim raw
 * segment strings (terminator stripped) so a byte-exact round-trip survives
 * any downstream consumer that needs to re-emit the source.
 *
 * `elements` on the ST and SE segments themselves IS decoded at envelope
 * time so envelope invariants can be checked (ST-02 ↔ SE-02 control-number
 * reconciliation, SE-01 segment count). **Read "decoded" as element-SPLIT and
 * nothing more: the strings are PRE-`?`-unescape**, and a reader that publishes
 * one to a consumer unescapes it first.
 *
 * @example
 * ```ts
 * import type { X12TransactionSet } from "@cosyte/x12";
 * declare const tx: X12TransactionSet;
 * tx.st.elements[1];             // ST-01 - transaction set ID (e.g. "835")
 * tx.segments[1]?.id;            // first body segment id
 * tx.rawSegments[1];             // first body segment raw text
 * ```
 */
export interface X12TransactionSet {
  readonly st: { readonly raw: string; readonly elements: readonly string[] };
  readonly se: { readonly raw: string; readonly elements: readonly string[] } | undefined;
  readonly segments: readonly X12Segment[];
  readonly rawSegments: readonly string[];
  /**
   * The GS header of the functional group the envelope walker framed this
   * transaction set in, the same object as that group's `gs`. It is carried
   * here so a typed reader called with `(delimiters, tx)` can read GS-08 where
   * ST-03 is absent or empty. **Element values are stored RAW,
   * pre-`?`-unescape**, like every envelope element, so an element is the
   * framed byte text of its slot and not necessarily the value the sender
   * stated.
   *
   * Optional: a transaction set assembled by hand may carry none, and every
   * typed reader treats that exactly as a group whose GS-08 is absent.
   */
  readonly gs?: GsSegment;
}

/**
 * A single GS..GE functional group inside an interchange. `transactions`
 * is the ordered list of ST..SE transaction sets inside it (opaque bodies
 * at envelope decode - see {@link X12TransactionSet}).
 *
 * @example
 * ```ts
 * import type { X12FunctionalGroup } from "@cosyte/x12";
 * declare const group: X12FunctionalGroup;
 * group.transactions.length;
 * ```
 */
export interface X12FunctionalGroup {
  readonly gs: GsSegment;
  readonly ge: GeSegment | undefined;
  readonly transactions: readonly X12TransactionSet[];
}

/**
 * Where an orphan sat in the STRUCTURE of the interchange, as opposed to
 * where it sat in the input byte stream. This is what lets `serializeX12`
 * put an orphan back without guessing.
 *
 * `X12OrphanSegment.segmentIndex` cannot do that job. It indexes the INPUT
 * stream, and the emit is not in input order: `ta1Segments` are hoisted ahead
 * of the groups, and a doubled terminator's zero-length segment occupies an
 * input index that is never emitted. Either one shifts the output's indices
 * away from the input's, so replaying by index splices the orphan into
 * whatever occupies that slot - measurably, into an 835's `ST..SE` body,
 * where a re-parse reports nothing. An anchor names a slot in the typed tree
 * instead, which survives both reorderings because it does not mention bytes.
 *
 * Three kinds, one per structural level:
 *
 * - **`"interchange"`** - between the ISA and the IEA but outside every
 *   functional group. `groupIndex` is the number of groups that had already
 *   closed, so the orphan is emitted immediately before `ix.groups[groupIndex]`
 *   (or before the IEA when `groupIndex === ix.groups.length`).
 * - **`"group"`** - inside `ix.groups[groupIndex]` but outside every
 *   transaction set in it. `transactionIndex` is the number of transactions
 *   that had already closed, so the orphan is emitted immediately before that
 *   group's `transactions[transactionIndex]` (or before its `GE` when
 *   `transactionIndex === transactions.length`).
 * - **`"transaction"`** - inside an open `ST..SE`, which only a `TA1` can be,
 *   since every other segment arriving there is body content. `segmentOffset`
 *   is the number of `rawSegments` already collected, so the orphan is emitted
 *   immediately before `rawSegments[segmentOffset]`. It is never `0` (the `ST`
 *   is always `rawSegments[0]`) and never exceeds `rawSegments.length`. Such an
 *   orphan is written back BETWEEN the `ST` and the `SE`, so `serializeX12`
 *   counts it toward SE-01 in spec-clean mode even though it is not on
 *   `tx.rawSegments` - it is a segment of that transaction set per X12.6.
 *
 * **An anchor is a POSITION, so reshaping the model invalidates it.** The
 * indices address `ix.groups`, that group's `transactions`, and that
 * transaction's `rawSegments` as they stand on the interchange you pass to
 * `serializeX12`. Filter or reorder any of those and an orphan's anchor may
 * still resolve while naming a different slot, and it will be emitted there
 * with no warning. An anchor that resolves to nothing is emitted at
 * interchange level before the IEA rather than dropped. Re-parse rather than
 * hand-edit if you need anchors to stay meaningful.
 *
 * @example
 * ```ts
 * import { parseX12 } from "@cosyte/x12";
 * const ix = parseX12(raw);
 * for (const o of ix.orphanSegments) {
 *   if (o.anchor.kind === "group") console.warn(o.anchor.groupIndex);
 * }
 * ```
 */
export type X12OrphanAnchor =
  | {
      readonly kind: "interchange";
      /** How many functional groups had closed before this segment arrived. */
      readonly groupIndex: number;
    }
  | {
      readonly kind: "group";
      /** Index into `ix.groups` of the group that was open. */
      readonly groupIndex: number;
      /** How many transaction sets in that group had closed. */
      readonly transactionIndex: number;
    }
  | {
      readonly kind: "transaction";
      /** Index into `ix.groups` of the group that was open. */
      readonly groupIndex: number;
      /** Index into that group's `transactions` of the set that was open. */
      readonly transactionIndex: number;
      /** How many of that set's `rawSegments` had been collected. */
      readonly segmentOffset: number;
    };

/**
 * String-literal union over the `kind` discriminant of {@link X12OrphanAnchor}.
 *
 * @example
 * ```ts
 * import type { X12OrphanAnchorKind } from "@cosyte/x12";
 * const kind: X12OrphanAnchorKind = "transaction";
 * ```
 */
export type X12OrphanAnchorKind = X12OrphanAnchor["kind"];

/**
 * A segment the envelope grammar has no place for, captured verbatim rather
 * than discarded. Every segment recorded here also raised exactly one
 * `X12_UNEXPECTED_SEGMENT` warning whose `position.segmentIndex` equals
 * {@link segmentIndex}, and `context` is that warning's library-owned
 * discriminant, so the two surfaces can be joined without string matching.
 *
 * These are structural anomalies, not a normal shape: a stray segment
 * between `GE` and `IEA`, a body segment between an `SE` and its group's
 * `GE`, a body segment between `GS` and the first `ST`, an `ST` with no open
 * group, an `SE` closing nothing, a `GE` closing nothing, or a `TA1` inside
 * an open functional group. The parser cannot place any of them in the typed
 * tree, but it no longer drops them either, so a segment that used to vanish
 * is now readable here.
 *
 * **Most of these sit outside every ST..SE transaction set, but the `TA1`
 * case does not.** `TA1` is envelope-level by spec, so a `TA1` anywhere
 * inside an open group is routed here even when it arrives BETWEEN an `ST`
 * and its `SE` - in which case it is lifted out of that transaction's
 * `segments` / `rawSegments` and appears only on this array. That is
 * long-standing behavior (it predates this array; the segment simply used
 * to be discarded), and it is the one case where `ix.groups` is not the whole
 * typed model.
 *
 * **`serializeX12` re-emits these, at {@link anchor}**, so an orphan and its
 * `X12_UNEXPECTED_SEGMENT` warning both survive a round trip. Placement is by
 * the structural anchor and NEVER by {@link segmentIndex}: that index is an
 * index into the INPUT stream, and the emit is not in input order (it hoists
 * `ta1Segments` ahead of the groups and skips the zero-length segment a
 * doubled terminator produces), so replaying by index splices an orphan into
 * whatever occupies that slot - measurably, into an 835's `ST..SE` body,
 * where a re-parse reports nothing at all. Use {@link segmentIndex} to join
 * back to the warning, not to place the segment. See `KNOWN-LIMITATIONS.md`.
 *
 * One thing is NOT recorded here: a doubled segment terminator delimits a
 * zero-length segment carrying no elements, so there is nothing to retain.
 * A segment whose first element is empty (`*A*B~`) IS recorded: it has no id
 * for the envelope walker to dispatch on, so its `segment.id` is empty, but it
 * carries values, and it is warned, kept and re-emitted like any other body
 * segment outside a transaction.
 *
 * **This is document content, so treat it as PHI.** Unlike an
 * `X12ParseWarning`, whose `message` is a lookup into a frozen registry and
 * whose metadata is positional only, an orphan carries the sender's bytes
 * verbatim, exactly as `X12TransactionSet.rawSegments` and `isa.raw` do. A
 * segment outside a transaction is not required to be PHI-free, so do NOT
 * log this array wholesale when triaging; log `context` and `segmentIndex`,
 * which name the structural rule and the location without echoing content.
 *
 * @example
 * ```ts
 * import { parseX12 } from "@cosyte/x12";
 * const ix = parseX12(raw);
 * for (const o of ix.orphanSegments) {
 *   console.warn(o.context, o.segmentIndex, o.segment.id);
 * }
 * ```
 */
export interface X12OrphanSegment {
  /** The verbatim segment text, segment terminator stripped. */
  readonly raw: string;
  /** The decoded segment (id + 1-indexed elements), as for any body segment. */
  readonly segment: X12Segment;
  /**
   * Global segment index in the post-ISA stream (ISA itself is index 0) -
   * identical to the `position.segmentIndex` of the segment's
   * `X12_UNEXPECTED_SEGMENT` warning.
   */
  readonly segmentIndex: number;
  /** Which structural rule the segment broke. */
  readonly context: X12UnexpectedSegmentContext;
  /**
   * Where the segment sat in the typed tree - the slot `serializeX12` puts it
   * back into. See {@link X12OrphanAnchor} for why a structural anchor and not
   * {@link segmentIndex} is what makes re-emission sound.
   */
  readonly anchor: X12OrphanAnchor;
}

/**
 * The top-level X12 interchange returned by `parseX12`. `isa` carries the
 * envelope header verbatim; `delimiters` is the four-class delimiter set
 * detected from fixed positions inside `isa.raw`; `groups` is the ordered
 * GS..GE list; `orphanSegments` holds any segment that fell outside every
 * transaction set (empty for a well-formed interchange); `warnings`
 * accumulates every Tier-2 deviation observed during the parse (lenient
 * mode); `trailingBytes` (when present) is any non-empty content after IEA -
 * preserved verbatim so a consumer can inspect or re-emit it.
 *
 * @example
 * ```ts
 * import { parseX12 } from "@cosyte/x12";
 * const ix = parseX12(raw);
 * for (const w of ix.warnings) console.warn(w.code, w.position);
 * ```
 */
export interface X12Interchange {
  readonly isa: IsaSegment;
  readonly iea: IeaSegment | undefined;
  readonly delimiters: Delimiters;
  readonly groups: readonly X12FunctionalGroup[];
  readonly ta1Segments: readonly Ta1Segment[];
  /**
   * Segments the envelope grammar could not place, in input order - almost
   * always because they fell outside every ST..SE transaction set, plus the
   * `TA1`-inside-a-group case, which is lifted out of the transaction it
   * arrived in. Empty for a well-formed interchange. See
   * {@link X12OrphanSegment}.
   */
  readonly orphanSegments: readonly X12OrphanSegment[];
  readonly warnings: readonly X12ParseWarning[];
  readonly trailingBytes?: string;
  /**
   * The trading-partner {@link X12Profile} in effect for this parse, if any -
   * either passed explicitly via `options.profile` or resolved from the
   * process-scoped default. Present only when a profile applied; used for
   * attribution and as the partition basis for `partitionWarnings`.
   */
  readonly profile?: X12Profile;
}
