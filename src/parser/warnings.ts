/**
 * Tier-2 warning registry and factories for the `@cosyte/x12` parser
 * pipeline. Consumers compare `warning.code === X12_WARNING_CODES.<CODE>` to
 * narrow and react; the parser uses the factories here to construct every
 * warning it emits so messages, payload shape, and positional context stay
 * consistent across stages.
 *
 * The envelope set is intentionally small (8 codes) - every additional code
 * is a public-surface addition that needs a snapshot bump
 * (see `test/warning-codes.snapshot.test.ts`). Later stages extend, never
 * rename.
 *
 * ## A warning message is built from this registry, never from the document
 *
 * This is the load-bearing PHI invariant of the library, and it is enforced
 * structurally rather than by review: **no factory in this file takes a
 * value parameter.** Every factory takes an {@link X12Position} plus, where
 * one code covers more than one situation, a library-owned discriminant
 * ({@link X12ControlNumberPair}, {@link X12UnexpectedSegmentContext},
 * {@link X12BalanceInvariant}, {@link X12RequiredLoop}). `message` is a
 * lookup into a frozen table, so it cannot interpolate anything a sender
 * controls no matter what the input contains.
 *
 * That is a deliberate change of shape. Earlier versions shape-validated an
 * echoed value against a spec grammar and substituted `(non-spec)` when it
 * did not match. That held for the code-list slots and did NOT hold for the
 * six envelope control numbers, whose grammar is "whatever the trading
 * partner sent": a `X12_CONTROL_NUMBER_MISMATCH` echoed both sides verbatim
 * and unbounded. A shape test is a filter somebody has to remember to
 * apply; taking no value at all is a property of the type signature.
 *
 * The values themselves are never discarded. Every one of them is preserved
 * verbatim on the model (`isa.elements`, `seg.raw`,
 * `adjustment.reasonCode`, and so on), which is where a consumer that has
 * decided it may handle PHI goes to read them. The diagnostic says *what*
 * is wrong and *where*; the model says what the bytes were.
 *
 * `X12ParseError` holds to the same rule: a fatal and a strict-mode
 * escalation each carry a code and a position, and its deprecated `snippet`
 * is always the empty string.
 */

import { wireLookup } from "./lookup.js";
import type { X12Position } from "./types.js";

/**
 * Stable string codes for every Tier-2 warning the parser may emit. The
 * registry is frozen via `as const` so TypeScript infers the exact string
 * literal union for {@link X12WarningCode} - zero runtime cost, no magic-
 * string comparisons for consumers.
 *
 * @example
 * ```ts
 * import { parseX12, X12_WARNING_CODES } from "@cosyte/x12";
 * const ix = parseX12(raw);
 * if (ix.warnings.some((w) => w.code === X12_WARNING_CODES.X12_PRE_005010)) {
 *   // sender is on a pre-005010 version family
 * }
 * ```
 */
export const X12_WARNING_CODES = {
  X12_CONTROL_NUMBER_MISMATCH: "X12_CONTROL_NUMBER_MISMATCH",
  X12_PRE_005010: "X12_PRE_005010",
  X12_ISA_EXTRA_ELEMENT_SEPARATOR: "X12_ISA_EXTRA_ELEMENT_SEPARATOR",
  X12_GROUP_COUNT_MISMATCH: "X12_GROUP_COUNT_MISMATCH",
  X12_TRANSACTION_COUNT_MISMATCH: "X12_TRANSACTION_COUNT_MISMATCH",
  X12_SEGMENT_COUNT_MISMATCH: "X12_SEGMENT_COUNT_MISMATCH",
  X12_TRAILING_GARBAGE: "X12_TRAILING_GARBAGE",
  X12_MISSING_IEA: "X12_MISSING_IEA",
  X12_MISSING_GE: "X12_MISSING_GE",
  X12_MISSING_SE: "X12_MISSING_SE",
  X12_DANGLING_RELEASE_CHAR: "X12_DANGLING_RELEASE_CHAR",
  X12_UNEXPECTED_SEGMENT: "X12_UNEXPECTED_SEGMENT",
  X12_835_REMIT_BALANCE_MISMATCH: "X12_835_REMIT_BALANCE_MISMATCH",
  X12_UNKNOWN_CARC: "X12_UNKNOWN_CARC",
  X12_UNKNOWN_RARC: "X12_UNKNOWN_RARC",
  X12_HL_PARENT_MISMATCH: "X12_HL_PARENT_MISMATCH",
  X12_HL_PARENT_LEVEL_INVALID: "X12_HL_PARENT_LEVEL_INVALID",
  X12_UNKNOWN_HI_QUALIFIER: "X12_UNKNOWN_HI_QUALIFIER",
  X12_MISSING_REQUIRED_LOOP: "X12_MISSING_REQUIRED_LOOP",
  X12_837_UNKNOWN_VARIANT: "X12_837_UNKNOWN_VARIANT",
  X12_837_AMBIGUOUS_VARIANT: "X12_837_AMBIGUOUS_VARIANT",
  X12_UNKNOWN_CLAIM_STATUS_CATEGORY: "X12_UNKNOWN_CLAIM_STATUS_CATEGORY",
  X12_UNKNOWN_CLAIM_STATUS: "X12_UNKNOWN_CLAIM_STATUS",
  X12_834_UNKNOWN_MAINTENANCE_TYPE: "X12_834_UNKNOWN_MAINTENANCE_TYPE",
  X12_UNPARSEABLE_DECIMAL: "X12_UNPARSEABLE_DECIMAL",
  X12_837_SERVICE_LINE_NOT_DECODED: "X12_837_SERVICE_LINE_NOT_DECODED",
  X12_837_SERVICE_LINE_DROPPED: "X12_837_SERVICE_LINE_DROPPED",
  X12_837_SERVICE_SEGMENT_WITHOUT_LX: "X12_837_SERVICE_SEGMENT_WITHOUT_LX",
  X12_837_SERVICE_SEGMENT_REPEATED: "X12_837_SERVICE_SEGMENT_REPEATED",
  X12_837_ENTITY_SEGMENT_DISCARDED_AFTER_LX: "X12_837_ENTITY_SEGMENT_DISCARDED_AFTER_LX",
  X12_837_PAY_TO_ADDRESS_REPEATED: "X12_837_PAY_TO_ADDRESS_REPEATED",
  X12_835_BALANCE_NOT_EVALUABLE: "X12_835_BALANCE_NOT_EVALUABLE",
  X12_AMOUNT_ROW_DROPPED: "X12_AMOUNT_ROW_DROPPED",
  X12_STATED_AMOUNT_DISCARDED: "X12_STATED_AMOUNT_DISCARDED",
  X12_270_NON_CONVENTIONAL_DELIMITER: "X12_270_NON_CONVENTIONAL_DELIMITER",
  X12_270_INTER_SEGMENT_LINE_BREAK: "X12_270_INTER_SEGMENT_LINE_BREAK",
  X12_270_DUPLICATE_HIERARCHY_ID: "X12_270_DUPLICATE_HIERARCHY_ID",
  X12_270_HIERARCHY_CYCLE: "X12_270_HIERARCHY_CYCLE",
  X12_270_LEVEL_DETACHED: "X12_270_LEVEL_DETACHED",
  X12_270_DATE_ROW_DROPPED: "X12_270_DATE_ROW_DROPPED",
  X12_276_DUPLICATE_HIERARCHY_ID: "X12_276_DUPLICATE_HIERARCHY_ID",
  X12_276_HIERARCHY_CYCLE: "X12_276_HIERARCHY_CYCLE",
  X12_276_LEVEL_DETACHED: "X12_276_LEVEL_DETACHED",
  X12_276_DATE_ROW_DROPPED: "X12_276_DATE_ROW_DROPPED",
  X12_276_REFERENCE_ROW_DROPPED: "X12_276_REFERENCE_ROW_DROPPED",
  X12_271_AAA_REJECT_REASON_ABSENT: "X12_271_AAA_REJECT_REASON_ABSENT",
  X12_271_AAA_UNKNOWN_CODE: "X12_271_AAA_UNKNOWN_CODE",
  X12_271_AAA_SEGMENT_MALFORMED: "X12_271_AAA_SEGMENT_MALFORMED",
  X12_271_AAA_LOOP_UNIDENTIFIED: "X12_271_AAA_LOOP_UNIDENTIFIED",
  X12_GUIDE_NOT_IMPLEMENTED: "X12_GUIDE_NOT_IMPLEMENTED",
  X12_GUIDE_NOT_DECLARED: "X12_GUIDE_NOT_DECLARED",
  X12_BINARY_DATA_TRUNCATED: "X12_BINARY_DATA_TRUNCATED",
  X12_BINARY_LENGTH_INVALID: "X12_BINARY_LENGTH_INVALID",
  X12_BINARY_LENGTH_MISMATCH: "X12_BINARY_LENGTH_MISMATCH",
  X12_BINARY_LENGTH_UNVERIFIABLE: "X12_BINARY_LENGTH_UNVERIFIABLE",
  X12_277_RFAI_HEADER_ABSENT: "X12_277_RFAI_HEADER_ABSENT",
  X12_277_RFAI_LEVEL_ABSENT: "X12_277_RFAI_LEVEL_ABSENT",
  X12_277_RFAI_REQUEST_ABSENT: "X12_277_RFAI_REQUEST_ABSENT",
  X12_275_ATTACHMENT_ABSENT: "X12_275_ATTACHMENT_ABSENT",
  X12_999_IK5_ABSENT: "X12_999_IK5_ABSENT",
  X12_999_AK9_ABSENT: "X12_999_AK9_ABSENT",
  X12_999_AK1_ABSENT: "X12_999_AK1_ABSENT",
  X12_999_IK5_DISPOSITION_UNKNOWN: "X12_999_IK5_DISPOSITION_UNKNOWN",
  X12_999_AK9_DISPOSITION_UNKNOWN: "X12_999_AK9_DISPOSITION_UNKNOWN",
  X12_271_HEADER_ABSENT: "X12_271_HEADER_ABSENT",
  X12_997_AK1_ABSENT: "X12_997_AK1_ABSENT",
  X12_997_AK5_ABSENT: "X12_997_AK5_ABSENT",
  X12_997_AK9_ABSENT: "X12_997_AK9_ABSENT",
  X12_997_AK5_DISPOSITION_UNKNOWN: "X12_997_AK5_DISPOSITION_UNKNOWN",
  X12_997_AK9_DISPOSITION_UNKNOWN: "X12_997_AK9_DISPOSITION_UNKNOWN",
  X12_997_SEGMENT_OUT_OF_PLACE: "X12_997_SEGMENT_OUT_OF_PLACE",
  X12_997_SEGMENT_NOT_DEFINED: "X12_997_SEGMENT_NOT_DEFINED",
} as const;

/**
 * The former name of {@link X12_WARNING_CODES}, the same object.
 *
 * @deprecated Use `X12_WARNING_CODES`. This name is removed in the next minor release.
 */
export const WARNING_CODES: typeof X12_WARNING_CODES = X12_WARNING_CODES;

/**
 * Discriminant type for `X12ParseWarning.code`. Narrowing a warning by this
 * code lets consumers write exhaustive `switch` blocks and guarantees a
 * typo-free comparison against the `X12_WARNING_CODES` registry.
 *
 * @example
 * ```ts
 * import type { X12ParseWarning, X12WarningCode } from "@cosyte/x12";
 * function describe(w: X12ParseWarning): string {
 *   const code: X12WarningCode = w.code;
 *   switch (code) {
 *     case "X12_PRE_005010":
 *       return "pre-005010 sender";
 *     default:
 *       return `warning: ${code}`;
 *   }
 * }
 * ```
 */
export type X12WarningCode = (typeof X12_WARNING_CODES)[keyof typeof X12_WARNING_CODES];

/**
 * Which header/trailer control-number pair disagreed. A library-owned
 * discriminant, NOT a value read out of the document: the useful part of
 * the diagnostic is that the two disagree and where each one sits, never
 * what either one says.
 *
 * @example
 * ```ts
 * import { controlNumberMismatch, CONTROL_NUMBER_PAIRS } from "@cosyte/x12";
 * const w = controlNumberMismatch({ segmentIndex: 6 }, CONTROL_NUMBER_PAIRS.INTERCHANGE);
 * ```
 */
export const CONTROL_NUMBER_PAIRS = {
  /** ISA-13 against IEA-02. */
  INTERCHANGE: "interchange",
  /** GS-06 against GE-02. */
  GROUP: "group",
  /** ST-02 against SE-02. */
  TRANSACTION: "transaction",
} as const;

/**
 * String-literal union over {@link CONTROL_NUMBER_PAIRS}.
 *
 * @example
 * ```ts
 * import type { X12ControlNumberPair } from "@cosyte/x12";
 * const pair: X12ControlNumberPair = "group";
 * ```
 */
export type X12ControlNumberPair = (typeof CONTROL_NUMBER_PAIRS)[keyof typeof CONTROL_NUMBER_PAIRS];

/**
 * Which structural rule an out-of-place segment broke. A closed,
 * library-owned set. The segment's own id is deliberately NOT part of it:
 * a segment that is not where it belongs is exactly the case where its
 * first element is arbitrary sender bytes rather than a spec name.
 *
 * @example
 * ```ts
 * import { unexpectedSegment, UNEXPECTED_SEGMENT_CONTEXTS } from "@cosyte/x12";
 * const w = unexpectedSegment({ segmentIndex: 12 }, UNEXPECTED_SEGMENT_CONTEXTS.GE_WITHOUT_GS);
 * ```
 */
export const UNEXPECTED_SEGMENT_CONTEXTS = {
  /** A `TA1` (envelope-level by spec) appeared inside an open functional group. */
  TA1_INSIDE_GROUP: "ta1-inside-group",
  /** A `GE` appeared with no open `GS`. */
  GE_WITHOUT_GS: "ge-without-gs",
  /** An `ST` appeared with no open functional group. */
  ST_WITHOUT_GS: "st-without-gs",
  /** An `SE` appeared with no open transaction set. */
  SE_WITHOUT_ST: "se-without-st",
  /** A body segment appeared outside any open transaction set. */
  BODY_OUTSIDE_TRANSACTION: "body-outside-transaction",
} as const;

/**
 * String-literal union over {@link UNEXPECTED_SEGMENT_CONTEXTS}.
 *
 * @example
 * ```ts
 * import type { X12UnexpectedSegmentContext } from "@cosyte/x12";
 * const ctx: X12UnexpectedSegmentContext = "se-without-st";
 * ```
 */
export type X12UnexpectedSegmentContext =
  (typeof UNEXPECTED_SEGMENT_CONTEXTS)[keyof typeof UNEXPECTED_SEGMENT_CONTEXTS];

/**
 * Which 835 balance invariant failed. A library-owned discriminant naming
 * the TR3 equation. The amounts on either side stay on the model as
 * `X12Decimal` and are never rendered into the message: an EDI amount is a
 * consumer-controlled element like any other, and a 300,000-digit "amount"
 * would otherwise become a 300,000-byte diagnostic.
 *
 * @example
 * ```ts
 * import { remitBalanceMismatch, BALANCE_INVARIANTS } from "@cosyte/x12";
 * const w = remitBalanceMismatch({ segmentIndex: 12 }, BALANCE_INVARIANTS.CLAIM);
 * ```
 */
export const BALANCE_INVARIANTS = {
  // These comments are ASCII on purpose: the bundler keeps comments inside an
  // object literal, and one byte outside ASCII makes the whole built entry a
  // two-byte source that takes longer to read and compile on every import.
  /** `CLP-04 + sum(claim CAS + line CAS) == CLP-03`. */
  CLAIM: "claim",
  /** `SVC-03 + sum(line CAS) == SVC-02`. */
  SERVICE_LINE: "service-line",
  /** `sum(CLP-04) - sum(PLB amounts) == BPR-02`. */
  REMIT_TOTAL: "remit-total",
} as const;

/**
 * String-literal union over {@link BALANCE_INVARIANTS}.
 *
 * @example
 * ```ts
 * import type { X12BalanceInvariant } from "@cosyte/x12";
 * const which: X12BalanceInvariant = "service-line";
 * ```
 */
export type X12BalanceInvariant = (typeof BALANCE_INVARIANTS)[keyof typeof BALANCE_INVARIANTS];

/**
 * The TR3-required loops the parser reports as structurally absent. A
 * closed set owned by the loop specs under `src/transactions/`, so both the
 * loop id and its rationale are library constants rather than anything read
 * out of the document.
 *
 * @example
 * ```ts
 * import { missingRequiredLoop, REQUIRED_LOOPS } from "@cosyte/x12";
 * const w = missingRequiredLoop({ segmentIndex: 12 }, REQUIRED_LOOPS.PAYER_NAME_2010BB);
 * ```
 */
export const REQUIRED_LOOPS = {
  /** Loop 2000A, Billing Provider HL. */
  BILLING_PROVIDER_2000A: "2000A",
  /** Loop 2000B, Subscriber HL. */
  SUBSCRIBER_2000B: "2000B",
  /** Loop 2010BA, Subscriber Name. */
  SUBSCRIBER_NAME_2010BA: "2010BA",
  /** Loop 2010BB, Payer Name. */
  PAYER_NAME_2010BB: "2010BB",
  /**
   * 270 Loop 2000A, Information Source HL. Reported when a 270 transaction
   * set carries no hierarchical level segment at all, so there is no
   * inquiry hierarchy to build.
   */
  INQUIRY_HIERARCHY_2000A: "270-2000A",
  /**
   * 270 Loop 2100, the name loop of whichever hierarchical level the
   * warning's `position` names (2100A / 2100B / 2100C / 2100D). One
   * discriminant covers all four, because the position already says which
   * level is short of its NM1 and the library does not need a fifth string
   * to repeat it.
   */
  INQUIRY_NAME_2100: "270-2100",
  /**
   * 270 Loop 2110, the eligibility or benefit inquiry (`EQ`) under a
   * subscriber or dependent level, as the warning's `position` names.
   */
  INQUIRY_ELIGIBILITY_2110: "270-2110",
} as const;

/**
 * String-literal union over {@link REQUIRED_LOOPS}.
 *
 * @example
 * ```ts
 * import type { X12RequiredLoop } from "@cosyte/x12";
 * const loop: X12RequiredLoop = "2010BB";
 * ```
 */
export type X12RequiredLoop = (typeof REQUIRED_LOOPS)[keyof typeof REQUIRED_LOOPS];

/**
 * Which hierarchical level a 271 AAA request-validation segment was read
 * under. A closed, library-owned discriminant: the four level names are the
 * reader's own vocabulary, NOT bytes taken out of the document, so a
 * diagnostic can say where the payer rejected without echoing anything the
 * sender sent.
 *
 * `UNATTACHED` covers the AAA whose level this reader could not determine:
 * one transmitted before any hierarchical level opened, and one under a level
 * whose HL-03 is none of the four this surface names. It says the level is
 * unknown; it never guesses one.
 *
 * @example
 * ```ts
 * import { aaaRejectReasonAbsent, AAA_LEVEL_CONTEXTS } from "@cosyte/x12";
 * const w = aaaRejectReasonAbsent({ segmentIndex: 7 }, AAA_LEVEL_CONTEXTS.SUBSCRIBER);
 * ```
 */
export const AAA_LEVEL_CONTEXTS = {
  /** Loop 2000A, the information source (payer). */
  INFORMATION_SOURCE: "information-source",
  /** Loop 2000B, the information receiver (provider). */
  INFORMATION_RECEIVER: "information-receiver",
  /** Loop 2000C, the subscriber. */
  SUBSCRIBER: "subscriber",
  /** Loop 2000D, the dependent. */
  DEPENDENT: "dependent",
  /** No hierarchical level of a named kind encloses the segment. */
  UNATTACHED: "unattached",
} as const;

/**
 * String-literal union over {@link AAA_LEVEL_CONTEXTS}.
 *
 * @example
 * ```ts
 * import type { X12AaaLevelContext } from "@cosyte/x12";
 * const level: X12AaaLevelContext = "dependent";
 * ```
 */
export type X12AaaLevelContext = (typeof AAA_LEVEL_CONTEXTS)[keyof typeof AAA_LEVEL_CONTEXTS];

/**
 * The frozen message registry. Every string a warning can carry is here,
 * and nothing here is assembled from parser input: these are literals, so
 * `message` is a lookup rather than an interpolation.
 *
 * Keys are the warning code, suffixed with the discriminant where one code
 * covers several situations. `test/phi-diagnostic-surface.test.ts` asserts
 * that every message the library emits, across every slot in its table, is
 * a member of {@link ALL_WARNING_MESSAGES}. That assertion survives a slot
 * table nobody remembers to extend: a factory that started interpolating
 * again fails it without anyone having to think of the slot it leaked
 * through.
 *
 * @internal
 */
const WARNING_MESSAGES = {
  X12_CONTROL_NUMBER_MISMATCH_INTERCHANGE:
    "Control number mismatch: ISA-13 (header) and IEA-02 (trailer) disagree. Both values are preserved verbatim on the model; neither is echoed here.",
  X12_CONTROL_NUMBER_MISMATCH_GROUP:
    "Control number mismatch: GS-06 (header) and GE-02 (trailer) disagree. Both values are preserved verbatim on the model; neither is echoed here.",
  X12_CONTROL_NUMBER_MISMATCH_TRANSACTION:
    "Control number mismatch: ST-02 (header) and SE-02 (trailer) disagree. Both values are preserved verbatim on the model; neither is echoed here.",
  X12_PRE_005010:
    'The twelfth element of the ISA split does not read "00501", the HIPAA baseline interchange control version number, so the input may diverge from 005010 semantics. Whether that element is ISA-12 is NOT established here: where `X12_ISA_EXTRA_ELEMENT_SEPARATOR` is also present on this interchange the header did not split into `ISA` plus 16 elements, so the element read may be a displaced one. All 106 ISA bytes are preserved verbatim on `isa.raw`, which with the ISA fixed widths is the route back. Nothing is echoed here.',
  X12_ISA_EXTRA_ELEMENT_SEPARATOR:
    "The ISA element area carries at least one element separator beyond the 16 sitting at their fixed 005010 byte positions, so the header does not split into `ISA` plus 16 elements. `isa.elements` is that split as it came out: an element containing an extra separator comes back a prefix and everything after it is displaced. How far is NOT derivable from `isa.elements`, so any other ISA-derived diagnostic on this interchange may be reporting a displaced value. All 106 bytes are preserved verbatim on `isa.raw`, which with the ISA's fixed widths is the route back. Which reading is correct - the byte as data under the ISA's fixed widths, or as a separator - is NOT decided here, and nothing is re-framed.",
  X12_GROUP_COUNT_MISMATCH:
    "IEA-01 does not equal the number of GS..GE groups actually present in the interchange. The declared count is preserved verbatim on the model and is NEVER silently corrected.",
  X12_TRANSACTION_COUNT_MISMATCH:
    "GE-01 does not equal the number of ST..SE transaction sets actually present in the group. The declared count is preserved verbatim on the model and is NEVER silently corrected.",
  X12_SEGMENT_COUNT_MISMATCH:
    "SE-01 does not equal the number of segments actually present in the transaction set it closes. The declared count is preserved verbatim and is corrected only on `serializeX12(ix, { specClean: true, recomputeCounts: true })`.",
  X12_TRAILING_GARBAGE:
    "Bytes followed the IEA segment terminator, preserved verbatim on `trailingBytes`. Common cause: a second interchange concatenated into the same file (multi-ISA, out of v1 scope).",
  X12_MISSING_IEA: "Interchange has no IEA trailer - input is truncated.",
  X12_MISSING_GE: "Functional group has no GE trailer - group is truncated.",
  X12_MISSING_SE: "Transaction set has no SE trailer - transaction is truncated.",
  X12_DANGLING_RELEASE_CHAR:
    "Release character (`?`) appears at end of element/segment with no following byte to escape - preserved verbatim.",
  X12_UNEXPECTED_SEGMENT_TA1_INSIDE_GROUP:
    "Unexpected segment: TA1 is envelope-level but appeared inside an open functional group, so it is NOT captured on `ta1Segments` and `parseTA1` will not read it. It is retained verbatim on `orphanSegments` at the matching `position.segmentIndex`.",
  X12_UNEXPECTED_SEGMENT_GE_WITHOUT_GS:
    "Unexpected segment: a GE appeared with no open functional group, so it closes nothing and no group is recorded for it. It is retained verbatim on `orphanSegments` at the matching `position.segmentIndex`.",
  X12_UNEXPECTED_SEGMENT_ST_WITHOUT_GS:
    "Unexpected segment: an ST appeared with no open functional group (missing GS), so no transaction set is opened and nothing that follows it is bound to one. It is retained verbatim on `orphanSegments` at the matching `position.segmentIndex`.",
  X12_UNEXPECTED_SEGMENT_SE_WITHOUT_ST:
    "Unexpected segment: an SE appeared with no open transaction set, so it closes nothing and no transaction is recorded for it. It is retained verbatim on `orphanSegments` at the matching `position.segmentIndex`.",
  X12_UNEXPECTED_SEGMENT_BODY_OUTSIDE_TRANSACTION:
    "Unexpected segment: a body segment appeared outside any open transaction set, so it is not bound to a transaction and no `get*` reader will see it. It is retained verbatim on `orphanSegments` at the matching `position.segmentIndex`.",
  X12_835_REMIT_BALANCE_MISMATCH_CLAIM:
    "835 balance invariant violated [CLP-04 + Σ(claim CAS + line CAS) == CLP-03]: the claim does not balance. Every amount is preserved verbatim on the model as an X12Decimal and is NEVER silently rebalanced.",
  X12_835_REMIT_BALANCE_MISMATCH_SERVICE_LINE:
    "835 balance invariant violated [SVC-03 + Σ(line CAS) == SVC-02]: the service line does not balance. Every amount is preserved verbatim on the model as an X12Decimal and is NEVER silently rebalanced.",
  X12_835_REMIT_BALANCE_MISMATCH_REMIT_TOTAL:
    "835 balance invariant violated [Σ(CLP-04) - Σ(PLB amounts) == BPR-02]: the remittance total does not balance. Every amount is preserved verbatim on the model as an X12Decimal and is NEVER silently rebalanced.",
  X12_835_BALANCE_NOT_EVALUABLE_CLAIM:
    "835 balance invariant [CLP-04 + Σ(claim CAS + line CAS) == CLP-03] could not be evaluated: at least one term of it is `undefined` on the model, meaning this library decoded no value from that element. The equation is NOT reported as violated and NOT reported as satisfied, because an absent term has no value to compare - substituting 0 for it would be this library asserting a total the sender never sent. Which term is missing is read off the model, never from this message. Compare `X12_835_REMIT_BALANCE_MISMATCH`, which is raised only where every term decoded and the equation is genuinely out of balance.",
  X12_835_BALANCE_NOT_EVALUABLE_SERVICE_LINE:
    "835 balance invariant [SVC-03 + Σ(line CAS) == SVC-02] could not be evaluated: at least one term of it is `undefined` on the model, meaning this library decoded no value from that element. The equation is NOT reported as violated and NOT reported as satisfied, because an absent term has no value to compare - substituting 0 for it would be this library asserting a total the sender never sent. Which term is missing is read off the model, never from this message. Compare `X12_835_REMIT_BALANCE_MISMATCH`, which is raised only where every term decoded and the equation is genuinely out of balance.",
  X12_835_BALANCE_NOT_EVALUABLE_REMIT_TOTAL:
    "835 balance invariant [Σ(CLP-04) - Σ(PLB amounts) == BPR-02] could not be evaluated: at least one term of it is `undefined` on the model, meaning this library decoded no value from that element. The equation is NOT reported as violated and NOT reported as satisfied, because an absent term has no value to compare - substituting 0 for it would be this library asserting a total the sender never sent. Which term is missing is read off the model, never from this message. Compare `X12_835_REMIT_BALANCE_MISMATCH`, which is raised only where every term decoded and the equation is genuinely out of balance.",
  X12_UNKNOWN_CARC:
    "Unknown CARC: the claim adjustment reason code is outside the bundled snapshot. The verbatim code is preserved on the adjustment; only its description is unavailable.",
  X12_UNKNOWN_RARC:
    "Unknown RARC: the remittance advice remark code is outside the bundled snapshot. The verbatim code is preserved on the remark; only its description is unavailable.",
  X12_HL_PARENT_MISMATCH:
    "HL-02 declares a parent id that no earlier HL in this transaction set emitted as its HL-01. The declared pointer is preserved verbatim and the hierarchy is NEVER silently re-numbered.",
  X12_HL_PARENT_LEVEL_INVALID:
    "HL-03 is inconsistent with the declared parent's HL-03 per the TR3 hierarchy. Both level codes are preserved verbatim and the hierarchy is NEVER silently re-parented.",
  X12_UNKNOWN_HI_QUALIFIER:
    'Unknown HI qualifier: the composite qualifier is outside the bundled HI_QUALIFIERS snapshot. The verbatim qualifier and code are preserved; codeSystem resolves to "unknown".',
  X12_MISSING_REQUIRED_LOOP_2000A:
    'Missing required loop "2000A" (Billing Provider HL): no Billing Provider HL precedes the CLM.',
  X12_MISSING_REQUIRED_LOOP_2000B:
    'Missing required loop "2000B" (Subscriber HL): no Subscriber HL precedes the CLM.',
  X12_MISSING_REQUIRED_LOOP_2010BA:
    'Missing required loop "2010BA" (Subscriber Name): no Subscriber Name follows the Subscriber HL.',
  X12_MISSING_REQUIRED_LOOP_2010BB:
    'Missing required loop "2010BB" (Payer Name): no Payer Name follows the Subscriber HL.',
  X12_MISSING_REQUIRED_LOOP_270_2000A:
    'Missing required loop "2000A" (Information Source HL) on a 270: the transaction set carries no HL segment at all, so this reader built no inquiry hierarchy for it and the returned model carries no levels. Nothing is fabricated to stand in and no level is synthesized. The verbatim segments are preserved on the transaction set; read them there before concluding the sender asked nothing.',
  X12_MISSING_REQUIRED_LOOP_270_2100:
    'Missing required loop "2100" (the name loop of the hierarchical level at `position.segmentIndex`) on a 270: no NM1 follows that HL before the next one, so the level carries no name, no identifier and no demographics on the typed model. Which level it is is read off the model at that position, never from this message. Nothing is fabricated to stand in: an absent name is left absent rather than defaulted. The verbatim segments are preserved on the transaction set.',
  X12_MISSING_REQUIRED_LOOP_270_2110:
    'Missing required loop "2110" (Eligibility or Benefit Inquiry) on a 270: the subscriber or dependent level at `position.segmentIndex` carries no EQ, so this reader recorded no requested service type for it and the level\'s inquiry list is empty. Read that literally, as a property of the READ: an empty inquiry list on a level this code names is a level the document left short of an EQ, and nothing is invented to fill it. The verbatim segments are preserved on the transaction set; read them there before concluding the sender requested nothing.',
  X12_837_UNKNOWN_VARIANT:
    "837 variant could not be resolved: ST-03's implementation convention reference is absent, empty, or not an 837 Technical Report Type 3 identifier this reader recognises, and no SVx service-line segment was present to fall back on. The set of references it recognises covers the professional, institutional and dental 837 guides HIPAA adopts at 45 CFR 162.1102 together with their published errata; it is NOT claimed to be exhaustive, and this message deliberately does not enumerate it, because a list here goes stale the moment a guide is added. A reference outside that set is not asserted to be invalid - all this code reports is that this reader could not turn it into a variant and had nothing to fall back on.",
  X12_837_AMBIGUOUS_VARIANT:
    "837 variant resolved from a service segment while the transaction body carries service segments of more than one variant: no caller `type` option was supplied and ST-03's implementation convention reference is absent, empty, or not an 837 Technical Report Type 3 identifier this reader recognises, so this reader fell back to the FIRST SV1 / SV2 / SV3 in the body, and a later one names a different variant. `submission.variant` is therefore a guess between contradictory evidence, and every claim and service line in the submission was read against it. Which service segment is the stray one is NOT decided here and is not derivable from the TR3s: this reader cannot tell a stray service segment from a conformant one, and the fallback takes the first regardless of whether any Loop 2400 was open at it, so an orphan segment decides the variant like any other. Read the bound literally, as a property of the RESOLUTION rather than of the document: this reports the fallback's own ambiguity, so a caller-supplied `type`, or an ST-03 this reader does turn into a variant, means no guess was made and this code is NOT raised however mixed the body is. Whatever else this reader raised on a document that reaches this code, it still raises, at the same position, and this one is added beside them. It is NOT a list of what else you will see, and it does not promise that any particular loss on such a document is reported at all. Re-read with the `type` option to decode the document against a variant you trust. The verbatim segments are preserved on the transaction set; read them there before acting on the submission's type.",
  X12_UNKNOWN_CLAIM_STATUS_CATEGORY:
    "Unknown claim status category (CSCC): the STC composite's first component is outside the bundled snapshot. The verbatim code is preserved on the status; only its description is unavailable.",
  X12_UNKNOWN_CLAIM_STATUS:
    "Unknown claim status code (CSC): the STC composite's second component is outside the bundled snapshot. The verbatim code is preserved on the status; only its description is unavailable.",
  X12_834_UNKNOWN_MAINTENANCE_TYPE:
    "Unknown 834 maintenance type: the INS-03/HD-01 code is outside the bundled snapshot. The verbatim code is preserved on the enrollment and the action is NEVER inferred.",
  X12_UNPARSEABLE_DECIMAL:
    "Unparseable decimal: the element at `position.elementIndex` held bytes this library could not decode as a decimal, so NO value was decoded from it. Whatever occupies that slot on the model, including 0 and undefined, is a stand-in and is NOT a value the sender supplied. The verbatim bytes are preserved on the segment; read them there before acting on the amount, quantity or percent.",
  X12_837_SERVICE_LINE_NOT_DECODED:
    "837 service line with no decoded service segment: the Loop 2400 line opened at `position.segmentIndex` is followed by no SV1 / SV2 / SV3 matching the variant this submission resolved to, so NOTHING carried by the service segment was read. The line's `charge` and `units` are `undefined`, which is what this library puts on a decimal slot it decoded no value into; its procedure code, modifiers, unit of measure and place of service are equally undecoded. Two common causes: the line carries no SVx at all, or it carries one for a different 837 variant than ST-03 (or the caller's `type` option) named. Which side is wrong is NOT decided here, because a caller-supplied `type` can disagree with a perfectly conformant document. The verbatim segments are preserved on the transaction set; read them there before acting on the charge or the quantity.",
  X12_837_SERVICE_LINE_DROPPED:
    "837 service line dropped from the typed model: the LX at `position.segmentIndex` opened no Loop 2400, so no line appears on any claim's `serviceLines` for it and the SV1 / SV2 / SV3 that followed - its charge, units, procedure code and modifiers - was read into nothing. Compare `X12_837_SERVICE_LINE_NOT_DECODED`, where the line IS on the model and only its service segment went unread. Two causes: no Loop 2300 (CLM) is open at this LX, so there is no claim to attach a line to; or the submission's variant is not one of P / I / D, so no variant-specific line shape could be built. Read `submission.variant` and `submission.claims` to tell them apart; do NOT expect `X12_837_UNKNOWN_VARIANT` alongside this code, because a caller-supplied `type` outside P / I / D reaches the second cause without it. Nothing is fabricated to stand in for the missing line and no claim is synthesized. What becomes of a DTP / AMT / NTE / REF that follows the dropped LX depends on the route and this message does not say; see KNOWN-LIMITATIONS.md. The verbatim segments are preserved on the transaction set; read them there before concluding the claim had no service lines.",
  X12_837_SERVICE_SEGMENT_WITHOUT_LX:
    "837 service segment with no Loop 2400 to read it into: no service line was open at the SV1 / SV2 / SV3 at `position.segmentIndex`, so NOTHING it carries - its charge, units, procedure code, modifiers, unit of measure and place of service - was read. Read that literally: an LX may well appear earlier in the transaction, and what this reports is that none of them had opened a Loop 2400 still current at this segment. No line appears on any claim's `serviceLines` for it and nothing is fabricated to stand in. Compare the two codes anchored at an LX: `X12_837_SERVICE_LINE_DROPPED`, where an LX IS present and opened no line, and `X12_837_SERVICE_LINE_NOT_DECODED`, where the line is on the model and only its service segment went unread. Neither of those can report the SAME service segment as this code, because both are raised at an LX and this one only where no Loop 2400 is open; a document with several claims can still carry all three. This says NOTHING about how the submission's variant resolved: absent a caller-supplied `type` option, and where ST-03 names no known implementation convention, the reader falls back to the first SV1 / SV2 / SV3 in the transaction, and a segment reported here is eligible for that fallback like any other, so a stray one can decide the variant every line is read against. Read `submission.variant`. The verbatim segments are preserved on the transaction set; read them there before concluding the claim had no service lines.",
  X12_837_SERVICE_SEGMENT_REPEATED:
    "837 service segment repeated inside one Loop 2400: the SV1 / SV2 / SV3 at `position.segmentIndex` is not the first service segment to arrive in the service line the LX before it opened. This reader's line carries ONE service segment's worth of slots, so it cannot hold both, and this code is the only thing that tells you the document sent more than one. It asserts nothing about what usage the TR3s give the segment; what it reports is that this reader has one set of those slots per line. What the line carries is what the LAST service segment MATCHING the submission's resolved variant wrote onto it, and only that. Such a segment writes every slot its kind writes - the charge, the units and the procedure code among them - so a matching one arriving second leaves NOTHING an earlier matching one wrote, including where the later one's charge or units element is ABSENT: there the line is left with undefined, which is what this library puts on a decimal slot it decoded no value into, over an amount the earlier one stated. A service segment of a kind that does NOT match the resolved variant is read into nothing at all - it overwrites no slot, and what it carries reaches no part of the typed model. Which of them the sender meant is NOT decided here and is not derivable from the TR3s: this reader cannot tell a stray service segment from a conformant one, and picking a winner would be inventing. Nothing is fabricated to stand in, no second line is synthesized - an LX is what opens a line and there is none here - and no earlier value is kept in a second slot. Read the bound literally, as a property of the READ: this reports a second service segment arriving while a Loop 2400 IS open, whether or not it decoded. It is disjoint from `X12_837_SERVICE_SEGMENT_WITHOUT_LX`, which requires that NO Loop 2400 be open where this one requires that one is, so the two can never name the same segment; read that as disjointness and NOT as a promise that a service segment outside an open Loop 2400 is always named by that code, because a service segment FOLLOWING an LX that opened no line at all is named by neither of them, the loss having already been reported at that LX by `X12_837_SERVICE_LINE_DROPPED`. `X12_837_SERVICE_LINE_NOT_DECODED`, anchored at the LX, reports that no service segment matching the variant decoded onto the line at all, so a document can carry both codes on different segments. It fires once per repeat, so three service segments in one Loop 2400 are two warnings, and the count resets with the line: a first service segment under a later LX is a first and never a repeat. It says nothing about how the submission's variant resolved; where the fallback decided that and the body names more than one, `X12_837_AMBIGUOUS_VARIANT` reports it separately. The verbatim segments are preserved on the transaction set; read them there before acting on the charge, the quantity or the procedure code.",
  X12_837_ENTITY_SEGMENT_DISCARDED_AFTER_LX:
    "837 entity segment read into nothing after a dropped LX: the N3 / N4 / PER / REF at `position.segmentIndex` arrived while no entity loop was open, because an earlier LX in this transaction opened no Loop 2400 (no CLM was open at it) and closed the entity loop that was current there. NOTHING this segment carries reached the model: no party's `address`, `contacts` or `references` was written from it, and no party, claim or line was synthesized to hold it. This is the code that names THAT loss; `X12_837_SERVICE_LINE_DROPPED` is raised at the LX itself and names the SERVICE LINE's loss, never an entity segment, so the two report different things about the same stretch of the document. Read the bound literally, because this code does NOT report every unattached entity segment: it reports one discarded after such an LX and only while nothing since has opened a new loop, so an N3 / N4 / PER / REF that reaches no party by any other route is still silent, and one arriving after a later NM1 is outside this code's scope, whether or not this reader surfaces that segment kind on that party. It reports that the segment reached NO party; it does not claim it would have reached one had the LX been absent, because this reader does not surface every one of these segment kinds on every party (a PER on a patient or a pay-to address, for one). Which party a segment following a stray LX belongs to is not derivable from the TR3s in either direction, so it is discarded rather than attributed: see KNOWN-LIMITATIONS.md. The verbatim segments are preserved on the transaction set; read them there before concluding a party had no address, no secondary identifier or no contact.",
  X12_837_PAY_TO_ADDRESS_REPEATED:
    "837 pay-to address named more than once in one Loop 2000A: the NM1*87 at `position.segmentIndex` is not the first in this Loop 2000A, and the TR3s allow Loop 2010AB at most once there. The model has ONE pay-to address slot, so it cannot carry both, and this code is the only thing that tells you the document named more than one. The reader NEVER merges them: an N3 or N4 after this segment can no longer add a street line to, or fill a blank in, the address an earlier NM1*87 named, which is what this library did through 0.0.12 - it returned a fused address no sender sent, silently. What the slot carries instead is the LAST occurrence that stated an address of its own; an occurrence that states none - one carrying no N3 or N4 at all, or only a valueless N3 or N4 whose elements are empty - does NOT replace one that did, so nothing an earlier occurrence stated is blanked either. Where no occurrence states an address, the slot holds what the FIRST N3 or N4 to arrive under any of them produced, which may be an address with no elements at all, and which is not necessarily the first occurrence's: an occurrence that carries no N3 or N4 writes nothing, so a later one's valueless N3 is the first write and takes a slot still empty. Read that as the corner it is, and never restate it as the first OCCURRENCE winning. Which occurrence the sender meant is NOT decided here and is not derivable from the TR3s, and the losing occurrence's address is NOT on the model in any form. Read the bound literally: this reports repetition within one Loop 2000A, which is where the pay-to route lives, and an NM1*87 arriving while a CLM is open never reaches that route. The verbatim segments are preserved on the transaction set; read them there before acting on where a payment is to be sent.",
  X12_AMOUNT_ROW_DROPPED:
    "Amount row dropped from the typed model: the AMT or ADX at `position.segmentIndex` carried no decodable amount (AMT-02, ADX-01), so NO row was built for it and the rest of the segment went with it - its qualifier or adjustment reason code, and any reference qualifier and id. Nothing is fabricated to stand in: a row is not built around a zero this library did not read, which is why the loss is reported rather than papered over. Two routes reach it and this code does not say which: the amount element was ABSENT, or it was present and held bytes that do not decode as a decimal. On this segment only the second route also raises `X12_UNPARSEABLE_DECIMAL`, carrying the failing element in its own `position.elementIndex`, so whether one is present at this `position.segmentIndex` is what separates them - and that code is unchanged by this one, which is raised alongside it rather than in place of it. Read the bound literally: this reports a row whose AMOUNT was read and decoded no value, and it is NOT a general report that an amount segment reached no model. A segment a reader discards before reading its amount is not on this channel, and neither is one whose amount decoded and then found no claim, service line, coverage or remittance open to attach the row to. An 820 RMR is not on it either, for its own reason: that row is dropped on open-item IDENTITY, RMR-01 and RMR-02 both empty, before the amount is read at all, so an RMR that states an open item and no amount keeps its row with amountPaid undefined while one that states an amount and no open item is dropped whole. That second case is a separate loss, and so is an 837 AMT that decoded while a Loop 2430 adjudication was open; `X12_STATED_AMOUNT_DISCARDED` reports both, and this code reports neither. The two can never name the same segment, because this one requires an amount element that decoded no value and that one requires the opposite. The verbatim segments are preserved on the transaction set; read them there before concluding the document stated no such amount.",
  X12_270_NON_CONVENTIONAL_DELIMITER:
    "This interchange declares at least one delimiter other than the conventional one, and the 270 reader TOLERATED it: the declared set is what the shared interchange parse framed the document with, this reader took that set rather than assuming one, and NOTHING about the typed inquiry model changes because of it. So two 270s differing only in their declared delimiters decode to equal models. Nothing is echoed here, not the byte and not which role declared it: `isa.raw` carries all 106 bytes verbatim and, with the ISA fixed widths, is the route back. Read the bound literally. It is raised ONCE per 270 transaction set, whatever number of the four roles deviate, and it is raised on the 270 path ONLY: it reports what this reader tolerated on this transaction set and asserts nothing about how any other transaction set reads, nor that the declared set is unusual for the sender's trading partner.",
  X12_270_INTER_SEGMENT_LINE_BREAK:
    "A run of CR or LF bytes sits between segments of this interchange, and the 270 reader TOLERATED it: the shared interchange parse consumes such a run before the next segment opens, so it is part of no element and of no value the typed inquiry model exposes, and two 270s differing only in inter-segment line breaks decode to equal models. What was consumed is recorded nowhere on the model, so `serializeX12` does not reproduce it and the emit is not byte-identical to a pretty-printed source; that is long-standing behaviour, unchanged here, and recorded in KNOWN-LIMITATIONS.md. Read the bound literally, and read it as CR and LF and NOTHING ELSE. Whitespace that is not CR or LF, a space or a tab between segments, is not consumed by the shared interchange parse at all: it becomes part of the next segment's identifier, the functional group never frames, and no 270 is found to report anything about. That is the shared parse's long-standing behaviour, it is unchanged here, and it is recorded in KNOWN-LIMITATIONS.md rather than widened by this reader. This code is raised ONCE per 270 transaction set however many runs the document carries, it is anchored at the ISA because the framing is a property of the document rather than of one segment, and it is raised on the 270 path ONLY.",
  X12_270_DUPLICATE_HIERARCHY_ID:
    "Two hierarchical levels in this 270 were transmitted with the same HL-01. The one at `position.segmentIndex` is not the first to carry that identifier, and this reader NEVER re-numbers a hierarchy: both levels keep their declared HL-01 verbatim on the model. What the duplication decides is attachment, and the rule is fixed so that the same bytes always decode to the same model: a child naming that identifier in its HL-02 attaches to the FIRST level carrying it in transmitted order, and never to a later one. A later level carrying the identifier is therefore reachable in the hierarchy only if some other pointer reaches it, and where none does it is reported separately as detached. Which of them the sender meant is NOT decided here and is not derivable from the TR3: this reader cannot tell a re-used identifier from a mis-keyed one. The verbatim segments are preserved on the transaction set.",
  X12_270_HIERARCHY_CYCLE:
    "The chain of HL-02 parent pointers starting at the hierarchical level at `position.segmentIndex` returns to a level already on that chain, so the document describes a hierarchy that is not a tree. The walk is bounded by the number of HL segments in the transaction set and visits no level twice on one chain, so it terminates rather than following the cycle: this code is what it reports instead. The level is NOT attached to a parent, and this reader neither re-numbers the hierarchy nor picks a link to break, because either would be inventing a structure the sender did not send. Every declared pointer stays verbatim on the model and the level's own HL is still on `hierarchies`. Read it as disjoint from a dangling pointer, which is `X12_HL_PARENT_MISMATCH`: that one reports a pointer naming a level that is not present, and this one requires that every pointer on the chain names a level that IS.",
  X12_270_LEVEL_DETACHED:
    "The hierarchical level at `position.segmentIndex` is not attached to the inquiry hierarchy this reader returns, because its declared HL-02 did not resolve to a level of the parent kind the TR3 gives it. Everything that level carried, its name, identifiers, demographics, traces, dates and eligibility inquiries, is therefore absent from the returned tree, and so is everything transmitted beneath it. NOTHING is fabricated to stand in: no parent is synthesized, no level is re-parented onto whichever one happened to be open, and no pointer is re-numbered. This code names THAT loss and nothing else; the separate defect in the pointer is reported by its own code at the same position, one of `X12_HL_PARENT_MISMATCH`, `X12_HL_PARENT_LEVEL_INVALID` or `X12_270_HIERARCHY_CYCLE`, so a level reported here always carries one of those beside it. The level's HL is still on `hierarchies` verbatim and its segments are still on the transaction set; read them there before concluding the sender sent no such level.",
  X12_270_DATE_ROW_DROPPED:
    "270 date row dropped from the typed model: the DTP at `position.segmentIndex` reached this reader short of one of the two elements a date row is built from, so NO row was built for it and the rest of the segment went with it. Both the qualifier that says what the date is for (DTP-01) and the date value itself (DTP-03) are required to build one. The format qualifier (DTP-02), which says whether the value is a single date or a range, is carried ON the row and is not what decides this. Two routes reach it and this code does not say which: DTP-01 was absent, or DTP-03 was. Nothing is fabricated to stand in: no date is defaulted, no qualifier is inferred from the loop the segment sits in, and no half a row is built from the element that IS present. An empty `dates` list on a level or an inquiry is therefore not by itself evidence the sender stated no date, which is exactly the ambiguity this code exists to remove. Read the bound literally, as a property of the READ: this reports a DTP whose row this reader tried to build and could not. It does NOT report a DTP that decoded and then reached no level or inquiry to sit on, which is a different loss, stays silent, and is recorded in KNOWN-LIMITATIONS.md. It is raised on the 270 path ONLY, once per such segment. The verbatim segments are preserved on the transaction set; read them there before concluding the document stated no such date.",
  X12_276_DUPLICATE_HIERARCHY_ID:
    "Two hierarchical levels in this 276 were transmitted with the same HL-01. The one at `position.segmentIndex` is not the first to carry that identifier, and this reader NEVER re-numbers a hierarchy: both levels keep their declared HL-01 verbatim on the model. What the duplication decides is attachment, and the rule is fixed so that the same bytes always decode to the same model: a child naming that identifier in its HL-02 attaches to the FIRST level carrying it in transmitted order, and never to a later one. A later level carrying the identifier is therefore reachable in the hierarchy only if some other pointer reaches it, and where none does it is reported separately as detached. Which of them the sender meant is NOT decided here and is not derivable from the TR3: this reader cannot tell a re-used identifier from a mis-keyed one. The verbatim segments are preserved on the transaction set.",
  X12_276_HIERARCHY_CYCLE:
    "The chain of HL-02 parent pointers starting at the hierarchical level at `position.segmentIndex` returns to a level already on that chain, so the document describes a hierarchy that is not a tree. The walk is bounded by the number of HL segments in the transaction set and visits no level twice on one chain, so it terminates rather than following the cycle: this code is what it reports instead. The level is NOT attached to a parent, and this reader neither re-numbers the hierarchy nor picks a link to break, because either would be inventing a structure the sender did not send. Every declared pointer stays verbatim on the model and the level's own HL is still on `hierarchies`. Read it as disjoint from a dangling pointer, which is `X12_HL_PARENT_MISMATCH`: that one reports a pointer naming a level that is not present, and this one requires that every pointer on the chain names a level that IS.",
  X12_276_LEVEL_DETACHED:
    "The hierarchical level at `position.segmentIndex` is not attached to the claim-status-request hierarchy this reader returns, because its declared HL-02 did not resolve to a level of the parent kind the TR3 gives it. Everything that level carried, its name, identifiers, demographics and the claims asked about under it, is therefore absent from the returned tree, and so is everything transmitted beneath it. NOTHING is fabricated to stand in: no parent is synthesized, no level is re-parented onto whichever one happened to be open, and no pointer is re-numbered. This code names THAT loss and nothing else; the separate defect in the pointer is reported by its own code at the same position, one of `X12_HL_PARENT_MISMATCH`, `X12_HL_PARENT_LEVEL_INVALID` or `X12_276_HIERARCHY_CYCLE`, so a level reported here always carries one of those beside it. The level's HL is still on `hierarchies` verbatim and its segments are still on the transaction set; read them there before concluding the sender sent no such level.",
  X12_276_DATE_ROW_DROPPED:
    "276 date row dropped from the typed model: the DTP at `position.segmentIndex` reached this reader short of one of the two elements a date row is built from, so NO row was built for it and the rest of the segment went with it. Both the qualifier that says what the date is for (DTP-01) and the date value itself (DTP-03) are required to build one. The format qualifier (DTP-02), which says whether the value is a single date or a range, is carried ON the row and is not what decides this. Two routes reach it and this code does not say which: DTP-01 was absent, or DTP-03 was. Nothing is fabricated to stand in: no date is defaulted, no qualifier is inferred from the loop the segment sits in, and no half a row is built from the element that IS present. An empty `dates` list on a claim or a service line is therefore not by itself evidence the sender stated no date, which is exactly the ambiguity this code exists to remove. Read the bound literally, as a property of the READ: this reports a DTP whose row this reader tried to build and could not. It does NOT report a DTP that decoded and then reached no claim or service line to sit on, which is a different loss, stays silent, and is recorded in KNOWN-LIMITATIONS.md. It is raised on the 276 path ONLY, once per such segment. The verbatim segments are preserved on the transaction set; read them there before concluding the document stated no such date.",
  X12_276_REFERENCE_ROW_DROPPED:
    "276 reference row dropped from the typed model: the REF at `position.segmentIndex` reached this reader short of one of the two elements a reference row is built from, so NO row was built for it and the rest of the segment went with it. Both the qualifier that says what the identifier is (REF-01) and the identifier itself (REF-02) are required to build one, and the description (REF-03) is carried ON the row rather than deciding this. Two routes reach it and this code does not say which: REF-01 was absent, or REF-02 was. Nothing is fabricated to stand in: no qualifier is inferred from the loop the segment sits in, no empty string is substituted for the value, and no half a row is built from the element that IS present. An empty `references` list on a claim or a service line is therefore not by itself evidence the sender stated no identifier. Read the bound literally, as a property of the READ: this reports a REF whose row this reader tried to build and could not. It does NOT report a REF that decoded and then reached no claim or service line to sit on, which is a different loss, stays silent, and is recorded in KNOWN-LIMITATIONS.md. It is raised on the 276 path ONLY, once per such segment. The verbatim segments are preserved on the transaction set; read them there before concluding the document stated no such identifier.",
  X12_271_AAA_REJECT_REASON_ABSENT_INFORMATION_SOURCE:
    "271 AAA request validation at the information source level states no reject reason code: AAA-03 is absent, or present and empty. The typed AAA condition carries that code as ABSENT rather than as a value, no placeholder is substituted, and the segment is NOT dropped - everything else the reader read off it is on the condition under its own key. Nothing the sender sent is echoed here; `position` says which segment and which element to read. Compare `X12_271_AAA_UNKNOWN_CODE`, which reports a code that IS stated and resolves to no description.",
  X12_271_AAA_REJECT_REASON_ABSENT_INFORMATION_RECEIVER:
    "271 AAA request validation at the information receiver level states no reject reason code: AAA-03 is absent, or present and empty. The typed AAA condition carries that code as ABSENT rather than as a value, no placeholder is substituted, and the segment is NOT dropped - everything else the reader read off it is on the condition under its own key. Nothing the sender sent is echoed here; `position` says which segment and which element to read. Compare `X12_271_AAA_UNKNOWN_CODE`, which reports a code that IS stated and resolves to no description.",
  X12_271_AAA_REJECT_REASON_ABSENT_SUBSCRIBER:
    "271 AAA request validation at the subscriber level states no reject reason code: AAA-03 is absent, or present and empty. The typed AAA condition carries that code as ABSENT rather than as a value, no placeholder is substituted, and the segment is NOT dropped - everything else the reader read off it is on the condition under its own key. Nothing the sender sent is echoed here; `position` says which segment and which element to read. Compare `X12_271_AAA_UNKNOWN_CODE`, which reports a code that IS stated and resolves to no description.",
  X12_271_AAA_REJECT_REASON_ABSENT_DEPENDENT:
    "271 AAA request validation at the dependent level states no reject reason code: AAA-03 is absent, or present and empty. The typed AAA condition carries that code as ABSENT rather than as a value, no placeholder is substituted, and the segment is NOT dropped - everything else the reader read off it is on the condition under its own key. Nothing the sender sent is echoed here; `position` says which segment and which element to read. Compare `X12_271_AAA_UNKNOWN_CODE`, which reports a code that IS stated and resolves to no description.",
  X12_271_AAA_REJECT_REASON_ABSENT_UNATTACHED:
    "271 AAA request validation under no identified hierarchical level states no reject reason code: AAA-03 is absent, or present and empty. The typed AAA condition carries that code as ABSENT rather than as a value, no placeholder is substituted, and the segment is NOT dropped - everything else the reader read off it is on the condition under its own key. Nothing the sender sent is echoed here; `position` says which segment and which element to read. Compare `X12_271_AAA_UNKNOWN_CODE`, which reports a code that IS stated and resolves to no description.",
  X12_271_AAA_UNKNOWN_CODE_INFORMATION_SOURCE:
    "271 AAA request validation at the information source level states a code outside the bundled snapshot: the reject reason code or the follow-up action code at `position.elementIndex` resolved to no description, so the VERBATIM inbound code is preserved on the typed condition and only its description is absent. The bundled AAA snapshots ship EMPTY, so every stated AAA code is reported here; that is the intended consequence of shipping no descriptions rather than descriptions whose redistribution terms nobody recorded. One warning is raised per unrecognised code occurrence, so a segment stating both codes raises two. Nothing the sender sent is echoed here.",
  X12_271_AAA_UNKNOWN_CODE_INFORMATION_RECEIVER:
    "271 AAA request validation at the information receiver level states a code outside the bundled snapshot: the reject reason code or the follow-up action code at `position.elementIndex` resolved to no description, so the VERBATIM inbound code is preserved on the typed condition and only its description is absent. The bundled AAA snapshots ship EMPTY, so every stated AAA code is reported here; that is the intended consequence of shipping no descriptions rather than descriptions whose redistribution terms nobody recorded. One warning is raised per unrecognised code occurrence, so a segment stating both codes raises two. Nothing the sender sent is echoed here.",
  X12_271_AAA_UNKNOWN_CODE_SUBSCRIBER:
    "271 AAA request validation at the subscriber level states a code outside the bundled snapshot: the reject reason code or the follow-up action code at `position.elementIndex` resolved to no description, so the VERBATIM inbound code is preserved on the typed condition and only its description is absent. The bundled AAA snapshots ship EMPTY, so every stated AAA code is reported here; that is the intended consequence of shipping no descriptions rather than descriptions whose redistribution terms nobody recorded. One warning is raised per unrecognised code occurrence, so a segment stating both codes raises two. Nothing the sender sent is echoed here.",
  X12_271_AAA_UNKNOWN_CODE_DEPENDENT:
    "271 AAA request validation at the dependent level states a code outside the bundled snapshot: the reject reason code or the follow-up action code at `position.elementIndex` resolved to no description, so the VERBATIM inbound code is preserved on the typed condition and only its description is absent. The bundled AAA snapshots ship EMPTY, so every stated AAA code is reported here; that is the intended consequence of shipping no descriptions rather than descriptions whose redistribution terms nobody recorded. One warning is raised per unrecognised code occurrence, so a segment stating both codes raises two. Nothing the sender sent is echoed here.",
  X12_271_AAA_UNKNOWN_CODE_UNATTACHED:
    "271 AAA request validation under no identified hierarchical level states a code outside the bundled snapshot: the reject reason code or the follow-up action code at `position.elementIndex` resolved to no description, so the VERBATIM inbound code is preserved on the typed condition and only its description is absent. The bundled AAA snapshots ship EMPTY, so every stated AAA code is reported here; that is the intended consequence of shipping no descriptions rather than descriptions whose redistribution terms nobody recorded. One warning is raised per unrecognised code occurrence, so a segment stating both codes raises two. Nothing the sender sent is echoed here.",
  X12_271_AAA_SEGMENT_MALFORMED_INFORMATION_SOURCE:
    "271 AAA request validation at the information source level is malformed at `position.elementIndex`: an element is present PAST the highest element position this reader has a source for, or the follow-up action code element is present and empty. What the reader did read is surfaced on the typed condition and the rest of the document is read to completion; reading a 271 never becomes fatal over AAA content. NO MEANING IS ASSIGNED to an element past the sourced positions - this reports that a position is occupied and says nothing whatever about what occupies it, because the layout beyond the follow-up action code is not established here and guessing it is the failure this code exists to avoid. Nothing the sender sent is echoed here.",
  X12_271_AAA_SEGMENT_MALFORMED_INFORMATION_RECEIVER:
    "271 AAA request validation at the information receiver level is malformed at `position.elementIndex`: an element is present PAST the highest element position this reader has a source for, or the follow-up action code element is present and empty. What the reader did read is surfaced on the typed condition and the rest of the document is read to completion; reading a 271 never becomes fatal over AAA content. NO MEANING IS ASSIGNED to an element past the sourced positions - this reports that a position is occupied and says nothing whatever about what occupies it, because the layout beyond the follow-up action code is not established here and guessing it is the failure this code exists to avoid. Nothing the sender sent is echoed here.",
  X12_271_AAA_SEGMENT_MALFORMED_SUBSCRIBER:
    "271 AAA request validation at the subscriber level is malformed at `position.elementIndex`: an element is present PAST the highest element position this reader has a source for, or the follow-up action code element is present and empty. What the reader did read is surfaced on the typed condition and the rest of the document is read to completion; reading a 271 never becomes fatal over AAA content. NO MEANING IS ASSIGNED to an element past the sourced positions - this reports that a position is occupied and says nothing whatever about what occupies it, because the layout beyond the follow-up action code is not established here and guessing it is the failure this code exists to avoid. Nothing the sender sent is echoed here.",
  X12_271_AAA_SEGMENT_MALFORMED_DEPENDENT:
    "271 AAA request validation at the dependent level is malformed at `position.elementIndex`: an element is present PAST the highest element position this reader has a source for, or the follow-up action code element is present and empty. What the reader did read is surfaced on the typed condition and the rest of the document is read to completion; reading a 271 never becomes fatal over AAA content. NO MEANING IS ASSIGNED to an element past the sourced positions - this reports that a position is occupied and says nothing whatever about what occupies it, because the layout beyond the follow-up action code is not established here and guessing it is the failure this code exists to avoid. Nothing the sender sent is echoed here.",
  X12_271_AAA_SEGMENT_MALFORMED_UNATTACHED:
    "271 AAA request validation under no identified hierarchical level is malformed at `position.elementIndex`: an element is present PAST the highest element position this reader has a source for, or the follow-up action code element is present and empty. What the reader did read is surfaced on the typed condition and the rest of the document is read to completion; reading a 271 never becomes fatal over AAA content. NO MEANING IS ASSIGNED to an element past the sourced positions - this reports that a position is occupied and says nothing whatever about what occupies it, because the layout beyond the follow-up action code is not established here and guessing it is the failure this code exists to avoid. Nothing the sender sent is echoed here.",
  X12_271_AAA_LOOP_UNIDENTIFIED_INFORMATION_SOURCE:
    "271 AAA request validation at the information source level could not be attributed to an IDENTIFIED hierarchical loop: the enclosing level states no HL-01. The hierarchical identifier part of the condition's key is left ABSENT rather than synthesised, every other part of the key is still carried, and the AAA is NOT dropped. The occurrence index part of the key is always determinable and is never absent, so the condition still names exactly one loop occurrence in document order. Nothing the sender sent is echoed here.",
  X12_271_AAA_LOOP_UNIDENTIFIED_INFORMATION_RECEIVER:
    "271 AAA request validation at the information receiver level could not be attributed to an IDENTIFIED hierarchical loop: the enclosing level states no HL-01. The hierarchical identifier part of the condition's key is left ABSENT rather than synthesised, every other part of the key is still carried, and the AAA is NOT dropped. The occurrence index part of the key is always determinable and is never absent, so the condition still names exactly one loop occurrence in document order. Nothing the sender sent is echoed here.",
  X12_271_AAA_LOOP_UNIDENTIFIED_SUBSCRIBER:
    "271 AAA request validation at the subscriber level could not be attributed to an IDENTIFIED hierarchical loop: the enclosing level states no HL-01. The hierarchical identifier part of the condition's key is left ABSENT rather than synthesised, every other part of the key is still carried, and the AAA is NOT dropped. The occurrence index part of the key is always determinable and is never absent, so the condition still names exactly one loop occurrence in document order. Nothing the sender sent is echoed here.",
  X12_271_AAA_LOOP_UNIDENTIFIED_DEPENDENT:
    "271 AAA request validation at the dependent level could not be attributed to an IDENTIFIED hierarchical loop: the enclosing level states no HL-01. The hierarchical identifier part of the condition's key is left ABSENT rather than synthesised, every other part of the key is still carried, and the AAA is NOT dropped. The occurrence index part of the key is always determinable and is never absent, so the condition still names exactly one loop occurrence in document order. Nothing the sender sent is echoed here.",
  X12_271_AAA_LOOP_UNIDENTIFIED_UNATTACHED:
    "271 AAA request validation could not be attributed to a hierarchical level at all: no level of a kind this surface names encloses the segment, either because none had opened when it arrived or because the enclosing level's HL-03 is none of them. The level part of the condition's key is left ABSENT rather than guessed, and so is the hierarchical identifier where the enclosing level states none. The occurrence index counts within the AAA segments of this document whose level is likewise unknown, in document order, so two such segments are indexed 0 and 1 and never both 0. The AAA is NOT dropped and nothing the sender sent is echoed here.",
  X12_STATED_AMOUNT_DISCARDED:
    "Stated amount discarded: the RMR or AMT at `position.segmentIndex` populated its amount element and this reader built NO row for it, for a reason that is not a failure to decode that amount. What the sender wrote reaches no part of the typed model, so an empty list of open items or amounts is not evidence the sender stated none. Read that as the only claim made here: this code does NOT assert the amount is decodable, and on the RMR route below it is raised without the bytes ever being DECODED, so they may be unreadable, blank-but-present, or a lone component separator. Two routes reach it and this code does not say which. First, an 820 RMR whose RMR-01 and RMR-02 are BOTH empty while a remittance loop is open: the open item is refused on identity before RMR-04 or RMR-05 is read at all, so a stated payment amount, a stated amount due and the payment action code beside them go together. Second, an 837 AMT arriving while a Loop 2430 line adjudication is open: AMT-02 decoded, and the v1 adjudication model carries no amount row to put it on, so the row is skipped. Compare `X12_AMOUNT_ROW_DROPPED`, which reports the other situation on the same segments: there the amount element decoded no value, so there was no row to build at all. The two can never name the same segment. Read the bound literally, as a property of the READ: this reports a segment whose amount element the sender populated, arriving while the loop that would carry its row was open. It does NOT report an AMT or ADX that reaches a reader with no such loop open, which stays silent and is recorded in KNOWN-LIMITATIONS.md. And on the RMR route it says nothing about whether that amount WOULD have decoded, because the row is refused before the decode is attempted, so no `X12_UNPARSEABLE_DECIMAL` accompanies it even where the bytes are unreadable. Nothing is fabricated to stand in. The verbatim segments are preserved on the transaction set; read them there before concluding the document stated no such amount.",
  X12_GUIDE_NOT_IMPLEMENTED:
    "The transaction set declares an implementation guide this reader does not implement. The declaration is ST-03, decoded of any release escape, or, where ST-03 is absent or empty, GS-08 of the functional group that framed the transaction set, decoded the same way; it is compared exactly, with nothing trimmed, case-folded or prefix-matched, against the guide identifiers this reader's rows in `X12_TR3_CONFORMANCE` name. The reading was still decoded and returned against the element positions of the guide this reader implements, and nothing was refused, dropped or re-decoded because of this code, so a value on it may sit at a position the declared guide defines differently. Nothing the sender declared is echoed here. Where the reading publishes `implementationConventionReference`, that field carries the decoded ST-03; the transaction set's `st` carries ST-03 as framed, and GS-08 is raw, framed bytes on the functional group's `gs`.",
  X12_GUIDE_NOT_DECLARED:
    "The transaction set declares no implementation guide: ST-03 is absent or empty, and GS-08 of the functional group that framed the transaction set is absent or empty too, or no functional group header reached the transaction set at all. The reading was still decoded and returned against the element positions of the guide this reader implements, and nothing was refused, dropped or re-decoded because of this code; that the document follows that guide is assumed here, not established. `X12_TR3_CONFORMANCE` names the guides each reader implements. Nothing is echoed here.",
  X12_BINARY_DATA_TRUNCATED:
    "The input ends before the binary data of this BDS or BIN segment reaches the octet count its length element (BDS-02 or BIN-01) declares. The data element at `position.elementIndex` holds only the octets present in the input: nothing past its end is read or invented, and because the declared count runs to the end of the input, every byte after the length element belongs to this segment and no trailer after it frames. The length element is preserved verbatim and is never rewritten. Nothing is echoed here.",
  X12_BINARY_LENGTH_INVALID:
    "The length element of this BDS or BIN segment (BDS-02 or BIN-01, at `position.elementIndex`) is absent, empty, or not a non-negative integer written as 1 to 15 ASCII digits, so its binary data cannot be framed by a count. No length is inferred from the data or from where a terminator falls: the segment is framed by its delimiters exactly as any other segment is, so a delimiter byte inside the binary data ends an element or the segment there. The length element is preserved verbatim on the model. Nothing is echoed here.",
  X12_BINARY_LENGTH_MISMATCH:
    "The binary data of this BDS or BIN segment does not end where its length element (BDS-02 or BIN-01) says it does: the byte after the declared span is not the segment terminator, or the segment ends before a data element begins. Where a data element is present it holds exactly the declared span, and the bytes between that span and the next segment terminator stay on the segment's raw text, so the default `serializeX12` emit reproduces them; where none is present the segment is framed by its delimiters. Nothing is corrected, the length element is never rewritten, and nothing is echoed here.",
  X12_BINARY_LENGTH_UNVERIFIABLE:
    "The declared span of this BDS or BIN segment's binary data holds a character above U+00FF, which is not one octet, so the octet count its length element declares could not be verified against the input. This arises only for string input: the span is counted in UTF-16 code units, one per octet, and its characters are carried verbatim on the data element at `position.elementIndex`. A Buffer passed to `parseX12` is read one octet per character, where the count is exact. Nothing is echoed here.",
  X12_277_RFAI_HEADER_ABSENT:
    "277 request for additional information with no BHT: the transaction set carries no Beginning of Hierarchical Transaction segment, so the reading's `header` is undefined. Nothing is fabricated to stand in: no purpose code, reference, date or time is inferred, and the rest of the transaction set was read as it stands. The verbatim segments are preserved on the transaction set. Nothing is echoed here.",
  X12_277_RFAI_LEVEL_ABSENT:
    "277 request for additional information with no hierarchical level: the transaction set carries no HL segment, so the reading's `levels` list is empty, and no entity and no claim-level request is reachable on it, because each is read under the level it was sent in. Nothing is fabricated to stand in and no level is synthesized. The verbatim segments are preserved on the transaction set; read them there before concluding the health plan requested nothing. Nothing is echoed here.",
  X12_277_RFAI_REQUEST_ABSENT:
    "277 request for additional information with no claim-level request: no level on the reading carries a request, because no TRN, STC or SVC arrived under an HL. Where the transaction set carries no HL at all, `X12_277_RFAI_LEVEL_ABSENT` is raised beside this code. The reading therefore names no claim and no requested item. Nothing is fabricated to stand in. The verbatim segments are preserved on the transaction set; read them there before concluding the health plan requested nothing. Nothing is echoed here.",
  X12_275_ATTACHMENT_ABSENT:
    "275 with no attachment: the transaction set carries no BDS segment, so the reading's `attachments` list is empty. Nothing is fabricated to stand in. The heading and every LX line are on the reading as usual, and the verbatim segments are preserved on the transaction set, including any segment this reader does not read as an attachment. Nothing is echoed here.",
  X12_999_IK5_ABSENT:
    "999 transaction set response with no IK5: the AK2 at `position.segmentIndex` was closed by the next AK2, by the AK9 or by the end of the transaction set before its IK5 arrived, so the sender stated no disposition for that response. The reading fills one in, fail-safe: `ik5.disposition` reads `R` (rejected) and `ik5.syntaxErrorCodes` is empty. Treat that reject as the reader's, not the sender's. The verbatim segments are preserved on the transaction set. Nothing is echoed here.",
  X12_999_AK9_ABSENT:
    "999 with no AK9: the transaction set ends without a functional group response trailer, so the sender stated no disposition and no counts for the group. The reading fills them in, fail-safe: `ak9.disposition` reads `R` (rejected), the three transaction set counts read 0 and `ak9.syntaxErrorCodes` is empty. Treat that reject and those counts as the reader's, not the sender's. The verbatim segments are preserved on the transaction set. Nothing is echoed here.",
  X12_999_AK1_ABSENT:
    "999 with no AK1: the transaction set carries no functional group response header, so the sender named no functional group this 999 answers. The reading fills one in: `ak1.functionalIdCode` and `ak1.groupControlNumber` read as empty strings and `ak1.versionRelease` is undefined. Treat them as the reader's, not the sender's: nothing on this 999 ties it to a functional group you sent, so do not match it to one by those empty values. The verbatim segments are preserved on the transaction set. Nothing is echoed here.",
  X12_999_IK5_DISPOSITION_UNKNOWN:
    "999 transaction set response disposition the reader could not read: IK5-01 (or AK5-01 on a legacy segment) at `position.segmentIndex` is absent, empty or not one of the seven codes of code list 715 (`A`, `E`, `P`, `R`, `M`, `W`, `X`, compared exactly). The reading falls back, fail-safe: `ik5.disposition` reads `R` (rejected), and the syntax error codes after it are read as sent. Treat that reject as the reader's, not the sender's. Compare `X12_999_IK5_ABSENT`, where the response has no IK5 at all. The verbatim segment is preserved on the transaction set. Nothing is echoed here.",
  X12_999_AK9_DISPOSITION_UNKNOWN:
    "999 functional group disposition the reader could not read: AK9-01 at `position.segmentIndex` is absent, empty or not one of the seven codes of code list 715 (`A`, `E`, `P`, `R`, `M`, `W`, `X`, compared exactly). The reading falls back, fail-safe: `ak9.disposition` reads `R` (rejected), and the counts and syntax error codes after it are read as sent. Treat that reject as the reader's, not the sender's. Compare `X12_999_AK9_ABSENT`, where the 999 has no AK9 at all. The verbatim segment is preserved on the transaction set. Nothing is echoed here.",
  X12_271_HEADER_ABSENT:
    "271 with no BHT: the transaction set carries no Beginning of Hierarchical Transaction segment, which the implementation guide requires right after the ST of every 271, so a trading partner checking against the guide can reject it. Nothing is fabricated to stand in: no purpose code, reference, date or time is inferred, and the rest of the transaction set was read as it stands. The verbatim segments are preserved on the transaction set. Nothing is echoed here.",
  X12_997_AK1_ABSENT:
    "997 with no AK1: the transaction set carries no functional group response header, so the sender named no functional group this 997 answers. Nothing is filled in: `ak1` is undefined, so nothing on this 997 ties it to a functional group you sent. The verbatim segments are preserved on the transaction set. Nothing is echoed here.",
  X12_997_AK5_ABSENT:
    "997 transaction set response with no AK5: the AK2 at `position.segmentIndex` was closed by the next AK2, by the AK9 or by the end of the transaction set before its AK5 arrived, so the sender stated no disposition for that response. Nothing is filled in: that response's `ak5` is undefined. Do not read it as an accept. The verbatim segments are preserved on the transaction set. Nothing is echoed here.",
  X12_997_AK9_ABSENT:
    "997 with no AK9: the transaction set ends without a functional group response trailer, so the sender stated no disposition and no counts for the group. Nothing is filled in: `ak9` is undefined. Do not read it as an accept. The verbatim segments are preserved on the transaction set. Nothing is echoed here.",
  X12_997_AK5_DISPOSITION_UNKNOWN:
    "997 transaction set response disposition outside its code list: AK5-01 at `position.segmentIndex` is absent, empty or not one of the six codes of code list 717 (`A`, `E`, `M`, `R`, `W`, `X`, compared exactly). `ak5.disposition` is undefined and `ak5.dispositionRaw` carries the code as sent, so a code this package does not know survives. Do not read it as an accept. Nothing is echoed here.",
  X12_997_AK9_DISPOSITION_UNKNOWN:
    "997 functional group disposition outside its code list: AK9-01 at `position.segmentIndex` is absent, empty or not one of the seven codes of code list 715 (`A`, `E`, `P`, `R`, `M`, `W`, `X`, compared exactly). `ak9.disposition` is undefined and `ak9.dispositionRaw` carries the code as sent; the counts and syntax error codes after it are read as sent. Do not read it as an accept. Nothing is echoed here.",
  X12_997_SEGMENT_OUT_OF_PLACE:
    "997 segment the reader did not read where it stands: the segment at `position.segmentIndex` is an AK3 or AK5 with no AK2 open, an AK4 with no AK3 open, an AK1 after an AK2, an AK2 after the AK9, or a second AK1 or AK9, which the 997 does not allow. It is not on the reading, and for a repeated AK1 or AK9 the first one stands. The verbatim segment is preserved on the transaction set. Nothing is echoed here.",
  X12_997_SEGMENT_NOT_DEFINED:
    "997 segment the 997 does not define: the segment at `position.segmentIndex` is not one of AK1, AK2, AK3, AK4, AK5 or AK9, such as a CTX or an IK3, IK4 or IK5 of a 999. The 997 has no place for it, so it is not on the reading. The verbatim segment is preserved on the transaction set. Nothing is echoed here.",
} as const;

/**
 * Every message string this library can put on a warning. Exported so a
 * consumer, or a conformance gate, can assert set membership: if
 * `ALL_WARNING_MESSAGES.has(w.message)` is ever false, something
 * interpolated document bytes into a diagnostic.
 *
 * @example
 * ```ts
 * import { parseX12, ALL_WARNING_MESSAGES } from "@cosyte/x12";
 * const ix = parseX12(raw);
 * ix.warnings.every((w) => ALL_WARNING_MESSAGES.has(w.message)); // true, always
 * ```
 */
export const ALL_WARNING_MESSAGES: ReadonlySet<string> = new Set<string>(
  Object.values(WARNING_MESSAGES),
);

/**
 * The four per-level message tables below are keyed by
 * {@link X12AaaLevelContext}, a LIBRARY-OWNED discriminant, and never by a
 * value read out of a document. They are built through
 * {@link "./lookup.js".wireLookup} anyway, as depth rather than as the
 * guarantee: the guarantee is that the caller narrows a document's HL-03 to
 * this closed union first, through a table that is itself null-prototype.
 *
 * What the null prototype buys HERE is the failure mode if that ever stops
 * holding. Indexed as a plain object literal, a key naming an own property of
 * `Object.prototype` answers a FUNCTION, which is truthy, survives every
 * `!== undefined` guard, satisfies no registry membership check and then
 * vanishes under `JSON.stringify`. Indexed here it answers `undefined`, which
 * every assertion in this package already reds on. `satisfies` keeps the
 * exhaustiveness check the declared `Record` used to carry, so a level added
 * to the discriminant without a message for it still fails to compile.
 *
 * @internal
 */
const AAA_REJECT_REASON_ABSENT_MESSAGES: Readonly<Record<X12AaaLevelContext, string>> = wireLookup({
  [AAA_LEVEL_CONTEXTS.INFORMATION_SOURCE]:
    WARNING_MESSAGES.X12_271_AAA_REJECT_REASON_ABSENT_INFORMATION_SOURCE,
  [AAA_LEVEL_CONTEXTS.INFORMATION_RECEIVER]:
    WARNING_MESSAGES.X12_271_AAA_REJECT_REASON_ABSENT_INFORMATION_RECEIVER,
  [AAA_LEVEL_CONTEXTS.SUBSCRIBER]: WARNING_MESSAGES.X12_271_AAA_REJECT_REASON_ABSENT_SUBSCRIBER,
  [AAA_LEVEL_CONTEXTS.DEPENDENT]: WARNING_MESSAGES.X12_271_AAA_REJECT_REASON_ABSENT_DEPENDENT,
  [AAA_LEVEL_CONTEXTS.UNATTACHED]: WARNING_MESSAGES.X12_271_AAA_REJECT_REASON_ABSENT_UNATTACHED,
} satisfies Record<X12AaaLevelContext, string>);

/** Same construction and the same reason as the table above. @internal */
const AAA_UNKNOWN_CODE_MESSAGES: Readonly<Record<X12AaaLevelContext, string>> = wireLookup({
  [AAA_LEVEL_CONTEXTS.INFORMATION_SOURCE]:
    WARNING_MESSAGES.X12_271_AAA_UNKNOWN_CODE_INFORMATION_SOURCE,
  [AAA_LEVEL_CONTEXTS.INFORMATION_RECEIVER]:
    WARNING_MESSAGES.X12_271_AAA_UNKNOWN_CODE_INFORMATION_RECEIVER,
  [AAA_LEVEL_CONTEXTS.SUBSCRIBER]: WARNING_MESSAGES.X12_271_AAA_UNKNOWN_CODE_SUBSCRIBER,
  [AAA_LEVEL_CONTEXTS.DEPENDENT]: WARNING_MESSAGES.X12_271_AAA_UNKNOWN_CODE_DEPENDENT,
  [AAA_LEVEL_CONTEXTS.UNATTACHED]: WARNING_MESSAGES.X12_271_AAA_UNKNOWN_CODE_UNATTACHED,
} satisfies Record<X12AaaLevelContext, string>);

/** Same construction and the same reason as the table above. @internal */
const AAA_SEGMENT_MALFORMED_MESSAGES: Readonly<Record<X12AaaLevelContext, string>> = wireLookup({
  [AAA_LEVEL_CONTEXTS.INFORMATION_SOURCE]:
    WARNING_MESSAGES.X12_271_AAA_SEGMENT_MALFORMED_INFORMATION_SOURCE,
  [AAA_LEVEL_CONTEXTS.INFORMATION_RECEIVER]:
    WARNING_MESSAGES.X12_271_AAA_SEGMENT_MALFORMED_INFORMATION_RECEIVER,
  [AAA_LEVEL_CONTEXTS.SUBSCRIBER]: WARNING_MESSAGES.X12_271_AAA_SEGMENT_MALFORMED_SUBSCRIBER,
  [AAA_LEVEL_CONTEXTS.DEPENDENT]: WARNING_MESSAGES.X12_271_AAA_SEGMENT_MALFORMED_DEPENDENT,
  [AAA_LEVEL_CONTEXTS.UNATTACHED]: WARNING_MESSAGES.X12_271_AAA_SEGMENT_MALFORMED_UNATTACHED,
} satisfies Record<X12AaaLevelContext, string>);

/** Same construction and the same reason as the table above. @internal */
const AAA_LOOP_UNIDENTIFIED_MESSAGES: Readonly<Record<X12AaaLevelContext, string>> = wireLookup({
  [AAA_LEVEL_CONTEXTS.INFORMATION_SOURCE]:
    WARNING_MESSAGES.X12_271_AAA_LOOP_UNIDENTIFIED_INFORMATION_SOURCE,
  [AAA_LEVEL_CONTEXTS.INFORMATION_RECEIVER]:
    WARNING_MESSAGES.X12_271_AAA_LOOP_UNIDENTIFIED_INFORMATION_RECEIVER,
  [AAA_LEVEL_CONTEXTS.SUBSCRIBER]: WARNING_MESSAGES.X12_271_AAA_LOOP_UNIDENTIFIED_SUBSCRIBER,
  [AAA_LEVEL_CONTEXTS.DEPENDENT]: WARNING_MESSAGES.X12_271_AAA_LOOP_UNIDENTIFIED_DEPENDENT,
  [AAA_LEVEL_CONTEXTS.UNATTACHED]: WARNING_MESSAGES.X12_271_AAA_LOOP_UNIDENTIFIED_UNATTACHED,
} satisfies Record<X12AaaLevelContext, string>);

/** @internal */
const UNEXPECTED_SEGMENT_MESSAGES: Readonly<Record<X12UnexpectedSegmentContext, string>> = {
  [UNEXPECTED_SEGMENT_CONTEXTS.TA1_INSIDE_GROUP]:
    WARNING_MESSAGES.X12_UNEXPECTED_SEGMENT_TA1_INSIDE_GROUP,
  [UNEXPECTED_SEGMENT_CONTEXTS.GE_WITHOUT_GS]:
    WARNING_MESSAGES.X12_UNEXPECTED_SEGMENT_GE_WITHOUT_GS,
  [UNEXPECTED_SEGMENT_CONTEXTS.ST_WITHOUT_GS]:
    WARNING_MESSAGES.X12_UNEXPECTED_SEGMENT_ST_WITHOUT_GS,
  [UNEXPECTED_SEGMENT_CONTEXTS.SE_WITHOUT_ST]:
    WARNING_MESSAGES.X12_UNEXPECTED_SEGMENT_SE_WITHOUT_ST,
  [UNEXPECTED_SEGMENT_CONTEXTS.BODY_OUTSIDE_TRANSACTION]:
    WARNING_MESSAGES.X12_UNEXPECTED_SEGMENT_BODY_OUTSIDE_TRANSACTION,
};

/** @internal */
const CONTROL_NUMBER_PAIR_MESSAGES: Readonly<Record<X12ControlNumberPair, string>> = {
  [CONTROL_NUMBER_PAIRS.INTERCHANGE]: WARNING_MESSAGES.X12_CONTROL_NUMBER_MISMATCH_INTERCHANGE,
  [CONTROL_NUMBER_PAIRS.GROUP]: WARNING_MESSAGES.X12_CONTROL_NUMBER_MISMATCH_GROUP,
  [CONTROL_NUMBER_PAIRS.TRANSACTION]: WARNING_MESSAGES.X12_CONTROL_NUMBER_MISMATCH_TRANSACTION,
};

/** @internal */
const BALANCE_INVARIANT_MESSAGES: Readonly<Record<X12BalanceInvariant, string>> = {
  [BALANCE_INVARIANTS.CLAIM]: WARNING_MESSAGES.X12_835_REMIT_BALANCE_MISMATCH_CLAIM,
  [BALANCE_INVARIANTS.SERVICE_LINE]: WARNING_MESSAGES.X12_835_REMIT_BALANCE_MISMATCH_SERVICE_LINE,
  [BALANCE_INVARIANTS.REMIT_TOTAL]: WARNING_MESSAGES.X12_835_REMIT_BALANCE_MISMATCH_REMIT_TOTAL,
};

/** @internal */
const BALANCE_NOT_EVALUABLE_MESSAGES: Readonly<Record<X12BalanceInvariant, string>> = {
  [BALANCE_INVARIANTS.CLAIM]: WARNING_MESSAGES.X12_835_BALANCE_NOT_EVALUABLE_CLAIM,
  [BALANCE_INVARIANTS.SERVICE_LINE]: WARNING_MESSAGES.X12_835_BALANCE_NOT_EVALUABLE_SERVICE_LINE,
  [BALANCE_INVARIANTS.REMIT_TOTAL]: WARNING_MESSAGES.X12_835_BALANCE_NOT_EVALUABLE_REMIT_TOTAL,
};

/** @internal */
const REQUIRED_LOOP_MESSAGES: Readonly<Record<X12RequiredLoop, string>> = {
  [REQUIRED_LOOPS.BILLING_PROVIDER_2000A]: WARNING_MESSAGES.X12_MISSING_REQUIRED_LOOP_2000A,
  [REQUIRED_LOOPS.SUBSCRIBER_2000B]: WARNING_MESSAGES.X12_MISSING_REQUIRED_LOOP_2000B,
  [REQUIRED_LOOPS.SUBSCRIBER_NAME_2010BA]: WARNING_MESSAGES.X12_MISSING_REQUIRED_LOOP_2010BA,
  [REQUIRED_LOOPS.PAYER_NAME_2010BB]: WARNING_MESSAGES.X12_MISSING_REQUIRED_LOOP_2010BB,
  [REQUIRED_LOOPS.INQUIRY_HIERARCHY_2000A]: WARNING_MESSAGES.X12_MISSING_REQUIRED_LOOP_270_2000A,
  [REQUIRED_LOOPS.INQUIRY_NAME_2100]: WARNING_MESSAGES.X12_MISSING_REQUIRED_LOOP_270_2100,
  [REQUIRED_LOOPS.INQUIRY_ELIGIBILITY_2110]: WARNING_MESSAGES.X12_MISSING_REQUIRED_LOOP_270_2110,
};

/**
 * Data shape for every Tier-2 warning emitted by the parser. Warnings are
 * plain data (distinct from `X12ParseError`, which is a thrown `Error`
 * subclass) so they can be safely accumulated on `X12Interchange.warnings`
 * and passed to `onWarning` callbacks.
 *
 * `message` is always a member of {@link ALL_WARNING_MESSAGES}: it names
 * the deviation, never the bytes that caused it. `position` says where to
 * look and the bytes stay on the model. A warning has no `snippet`.
 *
 * @example
 * ```ts
 * import type { X12ParseWarning } from "@cosyte/x12";
 * declare const w: X12ParseWarning;
 * w.code; // "X12_PRE_005010"
 * w.position; // { segmentIndex: 0, interchangeIndex: 0, elementIndex: 12 }
 * ```
 */
export interface X12ParseWarning {
  readonly code: X12WarningCode;
  readonly message: string;
  readonly position: X12Position;
}

/**
 * Build an `X12_CONTROL_NUMBER_MISMATCH` warning. Emitted when an
 * envelope-trailer control number does not match its matching header:
 * ISA-13 ↔ IEA-02, GS-06 ↔ GE-02, or ST-02 ↔ SE-02.
 *
 * Neither side is echoed, not truncated and not hashed. A control number is
 * free-form trading-partner text on five of the six slots (only ISA-13 is
 * fixed-width), routinely carries a batch or patient-account identifier in
 * the field, and is entirely sender-controlled.
 *
 * @example
 * ```ts
 * import { controlNumberMismatch, CONTROL_NUMBER_PAIRS } from "@cosyte/x12";
 * const w = controlNumberMismatch(
 *   { segmentIndex: 6, interchangeIndex: 0, elementIndex: 2 },
 *   CONTROL_NUMBER_PAIRS.INTERCHANGE,
 * );
 * ```
 */
export function controlNumberMismatch(
  position: X12Position,
  pair: X12ControlNumberPair,
): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_CONTROL_NUMBER_MISMATCH,
    message: CONTROL_NUMBER_PAIR_MESSAGES[pair],
    position,
  };
}

/**
 * Build an `X12_PRE_005010` warning. Emitted when the twelfth element of the
 * ISA split does not read `00501`, the HIPAA-mandated baseline interchange
 * control version number. The code name reads as a
 * "pre-005010" test and the guard is an inequality, so a LATER family
 * (`00602`, `00700`) raises it too. The parser still
 * accepts the input (Postel's Law: lenient on parse) but flags the
 * mismatch so consumers know the input may diverge from 005010 semantics.
 *
 * The guard reads that element, so raising this code does NOT establish that
 * the header split into `ISA` plus 16 elements and does not assert what ISA-12
 * itself declares. Where `X12_ISA_EXTRA_ELEMENT_SEPARATOR` is also present the
 * element read may be a displaced one; `isa.raw` carries all 106 bytes and with
 * the ISA fixed widths is the route back.
 *
 * @example
 * ```ts
 * import { pre005010 } from "@cosyte/x12";
 * const w = pre005010({ segmentIndex: 0, interchangeIndex: 0, elementIndex: 12 });
 * ```
 */
export function pre005010(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_PRE_005010,
    message: WARNING_MESSAGES.X12_PRE_005010,
    position,
  };
}

/**
 * Build an `X12_ISA_EXTRA_ELEMENT_SEPARATOR` warning. Emitted when the ISA
 * element area (bytes 0..104) splits on the detected element separator into
 * anything other than `["ISA", e1, …, e16]`.
 *
 * `detectDelimiters` has already verified that the separator sits at all 16
 * fixed 005010 positions, so the split can only come out LONGER than 17: an
 * ISA element value is itself carrying the byte that was declared in-band as
 * the element separator. The interchange is not 005010-conformant either way,
 * and the parser does not choose between the two readings of that byte - it
 * reports that the header did not frame and leaves `isa.elements` exactly as
 * the split produced it, with `isa.raw` carrying all 106 bytes verbatim.
 *
 * `decodeEnvelope` raises this ahead of every warning it raises after it,
 * because when it is present the ISA-derived diagnostics that follow
 * (`X12_PRE_005010` off `elements[12]`, `X12_CONTROL_NUMBER_MISMATCH` off
 * `elements[13]`) may be reading a displaced element rather than the one they
 * name. **That is a statement about `parseX12`'s `warnings` (and `onWarning`)
 * and about nothing else.** `serializeX12(ix, { specClean: true })` runs its own
 * reconciliation off `interchange.isa.elements[13]` with no arity awareness and
 * never raises this code, so on that channel a lone
 * `X12_CONTROL_NUMBER_MISMATCH` can be a displaced read - and its absence is not
 * evidence the header framed. Filed, not fixed here.
 *
 * @example
 * ```ts
 * import { isaExtraElementSeparator } from "@cosyte/x12";
 * const w = isaExtraElementSeparator({ segmentIndex: 0, interchangeIndex: 0 });
 * ```
 */
export function isaExtraElementSeparator(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_ISA_EXTRA_ELEMENT_SEPARATOR,
    message: WARNING_MESSAGES.X12_ISA_EXTRA_ELEMENT_SEPARATOR,
    position,
  };
}

/**
 * Build an `X12_GROUP_COUNT_MISMATCH` warning. Emitted when IEA-01 does not
 * equal the actual number of GS..GE groups present in the interchange.
 * Trading partners use this to detect transmission truncation. Both numbers
 * stay on the model and neither is silently corrected.
 *
 * @example
 * ```ts
 * import { groupCountMismatch } from "@cosyte/x12";
 * const w = groupCountMismatch({ segmentIndex: 5, interchangeIndex: 0, elementIndex: 1 });
 * ```
 */
export function groupCountMismatch(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_GROUP_COUNT_MISMATCH,
    message: WARNING_MESSAGES.X12_GROUP_COUNT_MISMATCH,
    position,
  };
}

/**
 * Build an `X12_TRANSACTION_COUNT_MISMATCH` warning. Emitted when GE-01
 * does not equal the actual number of ST..SE transaction sets present in
 * the group. Both numbers stay on the model.
 *
 * @example
 * ```ts
 * import { transactionCountMismatch } from "@cosyte/x12";
 * const w = transactionCountMismatch({ segmentIndex: 4, groupIndex: 0, elementIndex: 1 });
 * ```
 */
export function transactionCountMismatch(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_TRANSACTION_COUNT_MISMATCH,
    message: WARNING_MESSAGES.X12_TRANSACTION_COUNT_MISMATCH,
    position,
  };
}

/**
 * Build an `X12_SEGMENT_COUNT_MISMATCH` warning. Emitted by the spec-clean
 * serializer when an SE-01 value does not equal the actual number of
 * segments in the transaction set it closes (ST through SE inclusive).
 * Corrected counts are emitted only on `serializeX12(ix, { specClean: true,
 * recomputeCounts: true })`. The parser does not emit this code (it leaves
 * SE-01 reconciliation to the emit half); it is a serializer diagnostic.
 *
 * @example
 * ```ts
 * import { segmentCountMismatch } from "@cosyte/x12";
 * const w = segmentCountMismatch({ segmentIndex: 2, transactionIndex: 0, elementIndex: 1 });
 * ```
 */
export function segmentCountMismatch(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_SEGMENT_COUNT_MISMATCH,
    message: WARNING_MESSAGES.X12_SEGMENT_COUNT_MISMATCH,
    position,
  };
}

/**
 * Build an `X12_TRAILING_GARBAGE` warning. Emitted when non-empty bytes
 * appear after the IEA segment terminator and any optional CRLF. The bytes
 * are preserved verbatim on {@link
 * "./types.js".X12Interchange}.`trailingBytes` so consumers can inspect,
 * measure, or re-emit them. Common cause: a second interchange concatenated
 * into the same file (multi-ISA, out of v1 scope; only the first
 * interchange is decoded).
 *
 * @example
 * ```ts
 * import { trailingGarbage } from "@cosyte/x12";
 * const w = trailingGarbage({ segmentIndex: 6, interchangeIndex: 0 });
 * ```
 */
export function trailingGarbage(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_TRAILING_GARBAGE,
    message: WARNING_MESSAGES.X12_TRAILING_GARBAGE,
    position,
  };
}

/**
 * Build an `X12_MISSING_IEA` warning. Emitted when the input opened a
 * valid ISA but EOF arrived before any IEA segment. The parser returns the
 * groups it managed to decode with `iea: undefined`; the warning surfaces
 * the structural break so consumers know the interchange is truncated.
 *
 * @example
 * ```ts
 * import { missingIea } from "@cosyte/x12";
 * const w = missingIea({ segmentIndex: 4, interchangeIndex: 0 });
 * ```
 */
export function missingIea(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_MISSING_IEA,
    message: WARNING_MESSAGES.X12_MISSING_IEA,
    position,
  };
}

/**
 * Build an `X12_MISSING_GE` warning. Emitted when a GS opened a functional
 * group but no matching GE appeared before the next GS or IEA. The parser
 * returns the group with `ge: undefined` and the transactions it managed
 * to collect.
 *
 * @example
 * ```ts
 * import { missingGe } from "@cosyte/x12";
 * const w = missingGe({ segmentIndex: 3, interchangeIndex: 0, groupIndex: 0 });
 * ```
 */
export function missingGe(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_MISSING_GE,
    message: WARNING_MESSAGES.X12_MISSING_GE,
    position,
  };
}

/**
 * Build an `X12_MISSING_SE` warning. Emitted when an ST opened a
 * transaction set but no matching SE appeared before the next ST, GE, or
 * IEA. The parser returns the transaction with `se: undefined` and the
 * segments it managed to collect.
 *
 * @example
 * ```ts
 * import { missingSe } from "@cosyte/x12";
 * const w = missingSe({ segmentIndex: 2, groupIndex: 0, transactionIndex: 0 });
 * ```
 */
export function missingSe(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_MISSING_SE,
    message: WARNING_MESSAGES.X12_MISSING_SE,
    position,
  };
}

/**
 * Build an `X12_DANGLING_RELEASE_CHAR` warning. Emitted when a release
 * character (`?` per ASC X12 convention; see
 * {@link "./release.js".RELEASE_CHAR}) appears at the end of a segment or
 * element with no following byte to escape - the bytes are preserved
 * verbatim so round-trip stays byte-exact, but the structural truncation
 * is flagged so consumers can decide how to react.
 *
 * @example
 * ```ts
 * import { danglingReleaseChar } from "@cosyte/x12";
 * const w = danglingReleaseChar({ segmentIndex: 7, interchangeIndex: 0 });
 * ```
 */
export function danglingReleaseChar(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_DANGLING_RELEASE_CHAR,
    message: WARNING_MESSAGES.X12_DANGLING_RELEASE_CHAR,
    position,
  };
}

/**
 * Build an `X12_UNEXPECTED_SEGMENT` warning. Emitted when a structurally
 * meaningful segment (`GE`, `SE`, `ST`, `TA1`, or a body segment) appears
 * outside its expected parent. The parser preserves lenient-never-throw and
 * continues; `context` names which structural rule broke and `position`
 * locates the segment.
 *
 * The segment's own id is deliberately not a parameter. Note that a segment
 * in one of these positions is NOT retained on the model at all (it has no
 * open container to belong to), so `position.segmentIndex` against the input
 * is the only way back to its bytes. For a segment that IS retained, the
 * `X12Segment.id` a consumer reads is bounded to the X12 segment-id grammar
 * (see {@link "./segment.js".decodeSegment}) while `seg.raw` and
 * `seg.elements[0]` stay verbatim.
 *
 * @example
 * ```ts
 * import { unexpectedSegment, UNEXPECTED_SEGMENT_CONTEXTS } from "@cosyte/x12";
 * const w = unexpectedSegment(
 *   { segmentIndex: 12, interchangeIndex: 0 },
 *   UNEXPECTED_SEGMENT_CONTEXTS.GE_WITHOUT_GS,
 * );
 * ```
 */
export function unexpectedSegment(
  position: X12Position,
  context: X12UnexpectedSegmentContext,
): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_UNEXPECTED_SEGMENT,
    message: UNEXPECTED_SEGMENT_MESSAGES[context],
    position,
  };
}

/**
 * Build an `X12_835_REMIT_BALANCE_MISMATCH` warning. Emitted by the 835
 * helper when one of the three 835 balance equations fails. `invariant`
 * names which equation broke; the spec'd, computed and delta amounts stay
 * on the model as {@link "../decimal.js".X12Decimal} values and are never
 * rendered into the message.
 *
 * The parser ALWAYS surfaces this and NEVER silently rebalances. To report
 * the numbers, recompute them from the model: `claim.totalChargeAmount`,
 * `claim.totalPaymentAmount` and the CAS adjustments are all present.
 *
 * @example
 * ```ts
 * import { remitBalanceMismatch, BALANCE_INVARIANTS } from "@cosyte/x12";
 * const w = remitBalanceMismatch(
 *   { segmentIndex: 12, groupIndex: 0, transactionIndex: 0 },
 *   BALANCE_INVARIANTS.CLAIM,
 * );
 * ```
 */
export function remitBalanceMismatch(
  position: X12Position,
  invariant: X12BalanceInvariant,
): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_835_REMIT_BALANCE_MISMATCH,
    message: BALANCE_INVARIANT_MESSAGES[invariant],
    position,
  };
}

/**
 * Build an `X12_835_BALANCE_NOT_EVALUABLE` warning. Emitted where a term of
 * one of the three 835 balance equations is `undefined` on the model, so the
 * equation has nothing to compare on one side. `invariant` names which
 * equation could not be run.
 *
 * This is deliberately a DIFFERENT code from
 * {@link remitBalanceMismatch}: that one asserts a computed inequality
 * between amounts the sender supplied, and this one asserts only that the
 * comparison could not be made. Reading an absent term as `0` is what made
 * the two indistinguishable before `X12Decimal | undefined`, and it is the
 * thing this code exists to stop.
 *
 * @example
 * ```ts
 * import { balanceNotEvaluable, BALANCE_INVARIANTS } from "@cosyte/x12";
 * const w = balanceNotEvaluable(
 *   { segmentIndex: 12, groupIndex: 0, transactionIndex: 0 },
 *   BALANCE_INVARIANTS.CLAIM,
 * );
 * ```
 */
export function balanceNotEvaluable(
  position: X12Position,
  invariant: X12BalanceInvariant,
): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_835_BALANCE_NOT_EVALUABLE,
    message: BALANCE_NOT_EVALUABLE_MESSAGES[invariant],
    position,
  };
}

/**
 * Build an `X12_UNKNOWN_CARC` warning. Emitted when a CAS adjustment
 * carries a CARC code outside the bundled snapshot (see
 * {@link "../code-lists/carc.js".CARC}). The verbatim code is preserved on
 * the parsed adjustment (`adjustment.reasonCode`); only the description is
 * missing.
 *
 * @example
 * ```ts
 * import { unknownCarc } from "@cosyte/x12";
 * const w = unknownCarc({ segmentIndex: 14, groupIndex: 0, transactionIndex: 0 });
 * ```
 */
export function unknownCarc(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_UNKNOWN_CARC,
    message: WARNING_MESSAGES.X12_UNKNOWN_CARC,
    position,
  };
}

/**
 * Build an `X12_UNKNOWN_RARC` warning. Companion to {@link unknownCarc}
 * for RARC codes on `MIA` / `MOA` / `LQ` / `NTE`. Same verbatim-preserve
 * posture; the code lives on the parsed remark.
 *
 * @example
 * ```ts
 * import { unknownRarc } from "@cosyte/x12";
 * const w = unknownRarc({ segmentIndex: 16, groupIndex: 0, transactionIndex: 0 });
 * ```
 */
export function unknownRarc(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_UNKNOWN_RARC,
    message: WARNING_MESSAGES.X12_UNKNOWN_RARC,
    position,
  };
}

/**
 * Build an `X12_HL_PARENT_MISMATCH` warning. Emitted when an HL segment's
 * HL-02 (parent id) does not match any earlier-emitted HL-01 in the same
 * transaction. The walker NEVER silently re-numbers the hierarchy (HL
 * parent-pointer integrity is the safety primitive of the 837), so the
 * declared pointer stays verbatim on `hierarchy.parentHlId` and the warning
 * reports only that the pointer is dangling, and where.
 *
 * @example
 * ```ts
 * import { hlParentMismatch } from "@cosyte/x12";
 * const w = hlParentMismatch({ segmentIndex: 14, groupIndex: 0, transactionIndex: 0 });
 * ```
 */
export function hlParentMismatch(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_HL_PARENT_MISMATCH,
    message: WARNING_MESSAGES.X12_HL_PARENT_MISMATCH,
    position,
  };
}

/**
 * Build an `X12_HL_PARENT_LEVEL_INVALID` warning. Emitted when an HL's
 * level code (HL-03) is inconsistent with its declared parent's level code
 * per the TR3 (e.g. a `22` Subscriber claiming a `22` Subscriber as its
 * parent, where the parent must be `20` Information Source). Both level
 * codes stay verbatim on the model.
 *
 * @example
 * ```ts
 * import { hlParentLevelInvalid } from "@cosyte/x12";
 * const w = hlParentLevelInvalid({ segmentIndex: 14, groupIndex: 0, transactionIndex: 0 });
 * ```
 */
export function hlParentLevelInvalid(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_HL_PARENT_LEVEL_INVALID,
    message: WARNING_MESSAGES.X12_HL_PARENT_LEVEL_INVALID,
    position,
  };
}

/**
 * Build an `X12_UNKNOWN_HI_QUALIFIER` warning. Emitted by the 837 / 278
 * helpers when an HI composite's qualifier (first component) is outside the
 * bundled snapshot at {@link "../code-lists/hi-qualifiers.js".
 * HI_QUALIFIERS}. The verbatim qualifier and code are preserved on the
 * parsed diagnosis / procedure with `codeSystem: "unknown"` so consumers
 * can still react.
 *
 * @example
 * ```ts
 * import { unknownHiQualifier } from "@cosyte/x12";
 * const w = unknownHiQualifier({ segmentIndex: 25, groupIndex: 0, transactionIndex: 0 });
 * ```
 */
export function unknownHiQualifier(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_UNKNOWN_HI_QUALIFIER,
    message: WARNING_MESSAGES.X12_UNKNOWN_HI_QUALIFIER,
    position,
  };
}

/**
 * Build an `X12_MISSING_REQUIRED_LOOP` warning. Emitted when a TR3-required
 * loop is structurally absent (e.g. no Loop 2010BB Payer Name inside a
 * Subscriber HL). The parser does not enforce situational rules: only loops
 * marked `usage: "required"` in the loop spec fire this warning, so the
 * loop id and its rationale are both library constants.
 *
 * @example
 * ```ts
 * import { missingRequiredLoop, REQUIRED_LOOPS } from "@cosyte/x12";
 * const w = missingRequiredLoop(
 *   { segmentIndex: 12, groupIndex: 0, transactionIndex: 0 },
 *   REQUIRED_LOOPS.PAYER_NAME_2010BB,
 * );
 * ```
 */
export function missingRequiredLoop(position: X12Position, loop: X12RequiredLoop): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_MISSING_REQUIRED_LOOP,
    message: REQUIRED_LOOP_MESSAGES[loop],
    position,
  };
}

/**
 * Build an `X12_837_UNKNOWN_VARIANT` warning. Emitted when the 837 helper
 * cannot resolve the variant from ST-03's implementation-convention
 * reference AND no SVx service-line segment is present to fall back on.
 * The parsed submission still ships with `variant: "unknown"`, and the
 * walker does its best on shared structure (envelope, HL, claim header) and
 * skips variant-specific service-line decoding. **This message deliberately
 * points at no model field.** Recognition reads `ST-03` as FRAMED while
 * `submission.implementationConventionReference` is decoded of any `?` release
 * escape, so on a document that escapes a delimiter inside `ST-03` the two
 * differ and the model field can hold an identifier this code just said was
 * not recognized. A pointer stood here and
 * in the message text and is DELETED, not reworded.
 *
 * `get837Claims` anchors this at the **ST**, which is `tx.segments[0]` and
 * carries the ST-03 the resolution reads. Through `0.0.10` it passed
 * `segmentIndex: 1`, which is the BHT and has no part in resolving a variant.
 *
 * @example
 * ```ts
 * import { unknown837Variant } from "@cosyte/x12";
 * const w = unknown837Variant({ segmentIndex: 0, groupIndex: 0, transactionIndex: 0 });
 * ```
 */
export function unknown837Variant(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_837_UNKNOWN_VARIANT,
    message: WARNING_MESSAGES.X12_837_UNKNOWN_VARIANT,
    position,
  };
}

/**
 * Build an `X12_837_AMBIGUOUS_VARIANT` warning. Emitted by the 837 helper
 * when the SVx fall-back is what resolved the variant AND the transaction
 * body carries service segments naming more than one variant, so the
 * resolution is a guess between contradictory evidence. The submission still
 * ships with the resolved variant on `submission.variant`; nothing about how
 * any claim or line decodes is changed by this warning.
 *
 * It reports the RESOLUTION, not the document. A caller-supplied `opts.type`
 * wins ahead of the fall-back, and so does an ST-03 naming one of the three
 * known implementation-convention references, and in either case no guess was
 * made and this code is not raised however mixed the body is.
 *
 * Which service segment is the stray one is deliberately not decided: this
 * reader cannot tell a stray service segment from a conformant one, and the
 * fall-back takes the first in the body whether or not a Loop 2400 was open
 * at it. Distinct from {@link unknown837Variant}, which is raised where
 * NOTHING resolved a variant; the two can never travel together, because a
 * body with conflicting service segments has at least one to fall back on.
 *
 * `get837Claims` anchors this at the **ST**, which is `tx.segments[0]` and
 * carries the ST-03 that would have settled the question. No `elementIndex`
 * is set: the conflict is a property of the body rather than of an element,
 * and one route into it is an ST-03 that is absent altogether.
 *
 * @example
 * ```ts
 * import { ambiguous837Variant } from "@cosyte/x12";
 * const w = ambiguous837Variant({ segmentIndex: 0, transactionIndex: 0 });
 * ```
 */
export function ambiguous837Variant(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_837_AMBIGUOUS_VARIANT,
    message: WARNING_MESSAGES.X12_837_AMBIGUOUS_VARIANT,
    position,
  };
}

/**
 * Build an `X12_837_SERVICE_LINE_NOT_DECODED` warning. Emitted by the 837
 * helper when a Loop 2400 service line is closed without ever having
 * decoded an SV1 / SV2 / SV3 for the resolved variant: either the line
 * carries no SVx at all, or it carries one belonging to a different 837
 * variant than ST-03 (or the caller's `type` option) named. The line is
 * still retained, and every segment stays verbatim on the transaction set,
 * but the line's `charge` and `units` are `undefined` rather than anything
 * read off the wire. Through `0.0.12` they were the accumulator's seeded
 * `X12Decimal.ZERO`, which a consumer could not tell from a charge of zero
 * the sender did state. `position` names the LX segment that opened the
 * line.
 *
 * @example
 * ```ts
 * import { serviceLineNotDecoded } from "@cosyte/x12";
 * const w = serviceLineNotDecoded({ segmentIndex: 9, transactionIndex: 0 });
 * ```
 */
export function serviceLineNotDecoded(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_837_SERVICE_LINE_NOT_DECODED,
    message: WARNING_MESSAGES.X12_837_SERVICE_LINE_NOT_DECODED,
    position,
  };
}

/**
 * Build an `X12_837_SERVICE_LINE_DROPPED` warning. Emitted by the 837
 * helper when an LX opens no Loop 2400 at all, so the service line never
 * reaches any claim's `serviceLines`: either no CLM is open at that point
 * in the walk, or the submission's variant is not one of `P` / `I` / `D`
 * and there is no variant-specific line shape to build. That second cause
 * is reachable WITHOUT `X12_837_UNKNOWN_VARIANT`, because a caller-supplied
 * `opts.type` outside the union (from JavaScript or a JSON payload) is a
 * variant this reader never resolved and never warned about. Distinct from
 * {@link serviceLineNotDecoded}, where the line IS retained and only its
 * service segment went unread. `position` names the LX itself - the same
 * anchor, for the same reason: it is the one segment present in every
 * case. Nothing is fabricated to stand in, and the segments stay verbatim
 * on the transaction set.
 *
 * @example
 * ```ts
 * import { serviceLineDropped } from "@cosyte/x12";
 * const w = serviceLineDropped({ segmentIndex: 7, transactionIndex: 0 });
 * ```
 */
export function serviceLineDropped(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_837_SERVICE_LINE_DROPPED,
    message: WARNING_MESSAGES.X12_837_SERVICE_LINE_DROPPED,
    position,
  };
}

/**
 * Build an `X12_837_SERVICE_SEGMENT_WITHOUT_LX` warning. Emitted by the 837
 * helper when an SV1 / SV2 / SV3 arrives with no Loop 2400 open, so there is
 * no service line to decode it into and nothing the segment carries is read.
 * `position` names the service segment itself, because it is the only
 * segment the case has: the other two 837 service-line codes both anchor at
 * an LX, and there is no LX in scope here to anchor to. An LX may still
 * appear elsewhere in the transaction - in an earlier claim, say - so read
 * the condition as "no line was open", not as "the file has no LX".
 *
 * The three do not overlap on one segment. {@link serviceLineDropped} is
 * raised at an LX that opened no line, {@link serviceLineNotDecoded} at an
 * LX whose line was retained undecoded, and this one only where no line is
 * open. Nothing is fabricated to stand in and no line or claim is
 * synthesized; the segments stay verbatim on the transaction set.
 *
 * It says nothing about the submission's variant. A caller-supplied `type`
 * option wins first; absent one, and where ST-03 names no known
 * implementation convention, the reader falls back to the first
 * SV1 / SV2 / SV3 in the transaction, and a segment reported here is
 * eligible for that fallback like any other - pre-existing behavior,
 * documented in `KNOWN-LIMITATIONS.md` and unchanged. Where that fallback
 * decided the variant and the body names more than one,
 * {@link ambiguous837Variant} reports the resolution as contested; it is
 * additive and does not change which documents reach this code.
 *
 * @example
 * ```ts
 * import { serviceSegmentWithoutLx } from "@cosyte/x12";
 * const w = serviceSegmentWithoutLx({ segmentIndex: 8, transactionIndex: 0 });
 * ```
 */
export function serviceSegmentWithoutLx(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_837_SERVICE_SEGMENT_WITHOUT_LX,
    message: WARNING_MESSAGES.X12_837_SERVICE_SEGMENT_WITHOUT_LX,
    position,
  };
}

/**
 * Build an `X12_837_SERVICE_SEGMENT_REPEATED` warning. Emitted by the 837
 * helper at the second and each subsequent `SV1` / `SV2` / `SV3` to arrive
 * inside one open Loop 2400. `position` names the repeated service segment
 * itself, which is the segment a consumer resolves back through
 * `tx.segments`; there is no `elementIndex`, because what is reported is a
 * second occurrence of the segment rather than a defect in any element of it.
 *
 * Once per repeat, so three service segments in one Loop 2400 are two
 * warnings. The count lives on the line and is cleared when the line flushes,
 * so a first service segment under a later `LX` is a first and never a
 * repeat - a scope, not a latch.
 *
 * **The rule the reader applies, because a consumer cannot infer it from a
 * one-slot model:** occurrences are never merged and the LAST one matching
 * the submission's resolved variant wins, writing every slot its kind writes.
 * So an earlier matching occurrence leaves nothing on the line, not even in a
 * slot the later one's own element is absent from - there the later one's
 * `undefined` replaces an amount the earlier one stated. Through `0.0.13` a
 * charge of `8500` and a CPT of `99213` were replaced by a repeat's `12` and
 * `99999` with `warnings: []`. An occurrence whose kind does NOT match the
 * resolved variant is read into nothing and overwrites nothing.
 *
 * It reports that the DOCUMENT sent more than one, and asserts nothing about
 * what usage the TR3s give the segment. It does not decide which occurrence
 * the sender meant: this reader cannot tell a stray service segment from a
 * conformant one, exactly as {@link ambiguous837Variant} records for the
 * variant fallback.
 *
 * Disjoint from {@link serviceSegmentWithoutLx} by construction - that one
 * fires only where no Loop 2400 is open and this one only where one is - so
 * the two can never name the same segment. Read that as disjointness only:
 * a service segment following an `LX` that opened no line is named by
 * NEITHER, because {@link serviceLineDropped} at that `LX` already reports
 * the loss and suppresses the orphan code. {@link serviceLineNotDecoded} is
 * raised at the `LX` and reports that no matching service segment decoded
 * onto the line at all; a document can carry both codes on different
 * segments.
 *
 * @example
 * ```ts
 * import { serviceSegmentRepeated } from "@cosyte/x12";
 * const w = serviceSegmentRepeated({ segmentIndex: 9, transactionIndex: 0 });
 * ```
 */
export function serviceSegmentRepeated(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_837_SERVICE_SEGMENT_REPEATED,
    message: WARNING_MESSAGES.X12_837_SERVICE_SEGMENT_REPEATED,
    position,
  };
}

/**
 * Build an `X12_837_ENTITY_SEGMENT_DISCARDED_AFTER_LX` warning. Emitted by
 * the 837 helper for an `N3` / `N4` / `PER` / `REF` that reached no party
 * because an earlier `LX` with no `CLM` open closed the entity loop that was
 * current at it. `position` names the discarded segment itself, not the `LX`:
 * the loss is per segment (two `N3`s are two losses), and the segment is the
 * one thing a consumer needs to resolve back through `tx.segments`.
 *
 * It is the narrow companion to {@link serviceLineDropped}, which is raised at
 * that same `LX` and reports the SERVICE LINE. Neither reports what the other
 * does, and both can be on one transaction's channel.
 *
 * **Read its bound literally: this is not a general "unattached entity
 * segment" code.** It fires only after such an `LX` and only while nothing has
 * opened a new loop since, so an `N3` / `N4` / `PER` / `REF` that reaches no
 * party by any other route stays silent, exactly as it did before this code
 * existed. Widening it is a guard change and would be its own decision.
 *
 * It reports that the segment reached no party, NOT that it would have reached
 * one: this reader surfaces neither a `PER` on a patient nor one on a pay-to
 * address, on any release.
 *
 * @example
 * ```ts
 * import { entitySegmentDiscardedAfterLx } from "@cosyte/x12";
 * const w = entitySegmentDiscardedAfterLx({ segmentIndex: 8, transactionIndex: 0 });
 * ```
 */
export function entitySegmentDiscardedAfterLx(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_837_ENTITY_SEGMENT_DISCARDED_AFTER_LX,
    message: WARNING_MESSAGES.X12_837_ENTITY_SEGMENT_DISCARDED_AFTER_LX,
    position,
  };
}

/**
 * Build an `X12_837_PAY_TO_ADDRESS_REPEATED` warning. Emitted by the 837
 * helper at the second and each subsequent `NM1*87` within one Loop 2000A,
 * where the TR3s allow Loop 2010AB at most once. `position` names the
 * repeated `NM1*87` itself, which is the segment a consumer resolves back
 * through `tx.segments`; there is no `elementIndex`, because what is being
 * reported is a second occurrence of the segment rather than a defect in
 * any element of it.
 *
 * Once per repeat, so two repeats in one Loop 2000A are two warnings. The
 * counter resets at the Loop 2000A `HL`, beside the pay-to slot it guards -
 * a first `NM1*87` under a later billing provider is a first, not a repeat.
 *
 * It reports that the DOCUMENT named the pay-to address more than once. It
 * does NOT report that anything was mis-read, and it is not a service-line
 * or entity-segment code: nothing else on the channel says this, and this
 * says nothing about the other 837 codes' subjects.
 *
 * **The rule the reader applies, because a consumer cannot infer it from a
 * one-slot model:** occurrences are never merged, the last occurrence that
 * states an address of its own wins, and an occurrence that states none does
 * not blank one that did. "States an address" means exactly what the emit
 * side would write a segment for - see `./address-segments.ts`, which both
 * sides share so they cannot drift.
 *
 * @example
 * ```ts
 * import { payToAddressRepeated } from "@cosyte/x12";
 * const w = payToAddressRepeated({ segmentIndex: 12, transactionIndex: 0 });
 * ```
 */
export function payToAddressRepeated(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_837_PAY_TO_ADDRESS_REPEATED,
    message: WARNING_MESSAGES.X12_837_PAY_TO_ADDRESS_REPEATED,
    position,
  };
}

/**
 * Build an `X12_UNKNOWN_CLAIM_STATUS_CATEGORY` warning. Emitted by the 277
 * / 277CA helpers when an STC composite's Claim Status Category Code
 * (CSCC, first component; X12 code source 507) is outside the bundled
 * snapshot. The verbatim CSCC is preserved on the parsed status; only the
 * description is missing.
 *
 * @example
 * ```ts
 * import { unknownClaimStatusCategory } from "@cosyte/x12";
 * const w = unknownClaimStatusCategory({ segmentIndex: 18, transactionIndex: 0 });
 * ```
 */
export function unknownClaimStatusCategory(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_UNKNOWN_CLAIM_STATUS_CATEGORY,
    message: WARNING_MESSAGES.X12_UNKNOWN_CLAIM_STATUS_CATEGORY,
    position,
  };
}

/**
 * Build an `X12_UNKNOWN_CLAIM_STATUS` warning. Companion to
 * {@link unknownClaimStatusCategory} for the Claim Status Code (CSC, the
 * second component of an STC composite; X12 code source 508). Same
 * verbatim-preserve posture.
 *
 * @example
 * ```ts
 * import { unknownClaimStatus } from "@cosyte/x12";
 * const w = unknownClaimStatus({ segmentIndex: 18, transactionIndex: 0 });
 * ```
 */
export function unknownClaimStatus(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_UNKNOWN_CLAIM_STATUS,
    message: WARNING_MESSAGES.X12_UNKNOWN_CLAIM_STATUS,
    position,
  };
}

/**
 * Build an `X12_834_UNKNOWN_MAINTENANCE_TYPE` warning. Emitted by the 834
 * helper when a member-level `INS-03` (or a health-coverage `HD-01`)
 * maintenance type code falls outside the bundled snapshot (see
 * {@link "../code-lists/maintenance-type.js".MAINTENANCE_TYPE_CODES}).
 * Maintenance type is the 834's safety-critical field: an unknown action
 * code must NEVER be silently coerced to add / change / terminate, so the
 * verbatim code is preserved on the parsed enrollment and this warning
 * flags the gap.
 *
 * @example
 * ```ts
 * import { unknownMaintenanceType } from "@cosyte/x12";
 * const w = unknownMaintenanceType({ segmentIndex: 9, transactionIndex: 0 });
 * ```
 */
export function unknownMaintenanceType(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_834_UNKNOWN_MAINTENANCE_TYPE,
    message: WARNING_MESSAGES.X12_834_UNKNOWN_MAINTENANCE_TYPE,
    position,
  };
}

/**
 * Build an `X12_UNPARSEABLE_DECIMAL` warning. Emitted whenever an element
 * read as a decimal held bytes that are NOT empty and do not match the shape
 * {@link "../decimal.js".X12Decimal} decodes, `[+-]?digits(.digits?)?` - a
 * thousands separator, a currency symbol, `N/A`, two decimal points, a
 * trailing sign, and so on. That shape is what this library reads, stated as
 * such: no clause of X12.6 is cited for it here, so do not read the code as
 * an assertion about what type R does and does not permit.
 *
 * The warning is a property of the READ, not of what the caller does with
 * the result: it fires whether the decoded slot ends up on the model, is
 * discarded, or is replaced by a stand-in. That is what makes it countable
 * against the input rather than against the walker's control flow.
 *
 * `position.elementIndex` is the 1-indexed element that failed, so a
 * consumer can go read the verbatim bytes off the segment. The message
 * takes NO discriminant and deliberately does not name what landed in the
 * slot instead: this library's own readers now either leave the slot
 * `undefined` or drop the row entirely, and a reader built on
 * {@link "./segment.js".elementDecimalOrZero} still substitutes
 * `X12Decimal.ZERO`. The one thing true of all of them is that whatever
 * occupies that slot is not the sender's. Read the model field itself to
 * see which happened.
 *
 * @example
 * ```ts
 * import { unparseableDecimal } from "@cosyte/x12";
 * const w = unparseableDecimal({ segmentIndex: 3, transactionIndex: 0, elementIndex: 2 });
 * ```
 */
export function unparseableDecimal(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_UNPARSEABLE_DECIMAL,
    message: WARNING_MESSAGES.X12_UNPARSEABLE_DECIMAL,
    position,
  };
}

/**
 * Build an `X12_AMOUNT_ROW_DROPPED` warning. Emitted where an `AMT` or `ADX`
 * decoded no value from its amount element (AMT-02, ADX-01) and the reader
 * therefore built no row at all, so the qualifier or adjustment reason code
 * the sender did state is off the model with it.
 *
 * `position` names the `AMT` / `ADX` segment itself and carries NO
 * `elementIndex`: one of the two routes here is an absent element, and an
 * absent element has no index to name. The element the reader was reading is
 * fixed by the segment anyway - AMT-02 or ADX-01 - so the segment locates the
 * loss exactly.
 *
 * It is raised for BOTH routes to an undecoded amount, and
 * {@link unparseableDecimal} is unchanged by it: a present-but-undecodable
 * element still raises `X12_UNPARSEABLE_DECIMAL` at its own `elementIndex`,
 * now ALONGSIDE this code rather than instead of it, so a consumer predicate
 * written against that code alone still fires exactly where it did. The
 * absent route raises this code and nothing else, which is what tells the two
 * apart.
 *
 * Read the bound literally. This reports a row whose AMOUNT was read and
 * decoded no value. A segment a reader discards before reading its amount is
 * not on this channel, and neither is one whose amount decoded and then found
 * nothing open to attach the row to. An 820 `RMR` is not on it either, for its
 * own reason: `decodeRmr` drops on open-item IDENTITY, RMR-01 and RMR-02 both
 * empty, before the amount is read - so an `RMR` that states an open item and
 * no amount keeps its row with `amountPaid` `undefined`, while one that states
 * an amount and no open item is dropped whole. That second case is a separate
 * loss, as is an 837 `AMT` that decoded while a Loop 2430 adjudication was
 * open; {@link statedAmountDiscarded} reports both and this code reports
 * neither. Nothing is fabricated to stand in and the segments stay verbatim on
 * the transaction set.
 *
 * @example
 * ```ts
 * import { amountRowDropped } from "@cosyte/x12";
 * const w = amountRowDropped({ segmentIndex: 7, transactionIndex: 0 });
 * ```
 */
export function amountRowDropped(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_AMOUNT_ROW_DROPPED,
    message: WARNING_MESSAGES.X12_AMOUNT_ROW_DROPPED,
    position,
  };
}

/**
 * Build an `X12_STATED_AMOUNT_DISCARDED` warning. Emitted where a segment
 * POPULATED its amount element, the loop that would carry its row was open,
 * and the reader built no row anyway - for a reason that is not a failure to
 * decode that amount. The money the sender wrote is on no part of the typed
 * model. **This code asserts nothing about whether that amount is decodable**:
 * route 2 below decoded it, route 1 never attempted the decode.
 *
 * Two routes, enumerated because a count without its list cannot correct
 * itself:
 *
 * 1. An 820 `RMR` under an open remittance loop whose RMR-01 and RMR-02 are
 *    BOTH empty while RMR-04 or RMR-05 is populated. `decodeRmr` refuses the
 *    open item on identity before either amount element is read, so a stated
 *    payment, a stated amount due and the payment action code beside them are
 *    lost together.
 * 2. An 837 `AMT` arriving while a Loop 2430 line adjudication (`SVD`) is
 *    open, whose AMT-02 decoded. The v1 adjudication model carries no amount
 *    row, so the row is skipped rather than attached to the service line,
 *    which is this reader's own line and not the other payer's.
 *
 * `position` names the `RMR` / `AMT` segment itself and carries NO
 * `elementIndex`: on the first route the loss spans RMR-04 and RMR-05 and no
 * single element names it, and on the second the element is fixed by the
 * segment.
 *
 * Read the bound as a property of the READ. This does NOT report an `AMT` or
 * `ADX` that reaches a reader with no loop open to carry its row at all: the
 * 834's `AMT` with no `HD` open, the 820's `ADX` with no remittance open, and
 * the 835's and the 837's `AMT` that decodes before any claim or service line
 * is open are all still silent, and recorded in `KNOWN-LIMITATIONS.md`. It is
 * additive: {@link unparseableDecimal} and {@link amountRowDropped} fire on
 * exactly the documents they fired on before. On route 1 no
 * `X12_UNPARSEABLE_DECIMAL` accompanies this code even where the amount bytes
 * are unreadable, because that route never attempts the decode - so never read
 * an unaccompanied instance as evidence the bytes are postable. Read them off
 * the segment and decode them yourself.
 *
 * @example
 * ```ts
 * import { statedAmountDiscarded } from "@cosyte/x12";
 * const w = statedAmountDiscarded({ segmentIndex: 9, transactionIndex: 0 });
 * ```
 */
export function statedAmountDiscarded(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_STATED_AMOUNT_DISCARDED,
    message: WARNING_MESSAGES.X12_STATED_AMOUNT_DISCARDED,
    position,
  };
}

/**
 * Build an `X12_270_NON_CONVENTIONAL_DELIMITER` warning. Raised by the 270
 * reader, once per 270 transaction set, where the delimiter set the shared
 * interchange parse detected out of the ISA is not the conventional one.
 *
 * **The 270 path raises it and shared code does not**, which is deliberate
 * rather than incidental. Both halves of the tolerance this code reports live
 * in the ENVELOPE, so the obvious place to detect them is the shared parse,
 * and raising it there would give every pre-existing non-270 fixture that
 * declares a non-conventional separator a warning it did not have. This reader
 * TAKES the detected set from that parse and reports its own tolerance of it
 * instead; nothing about delimiter handling in shared code moves.
 *
 * `position` is the ISA, which is where the set is declared. No byte is
 * echoed and no role is named: `isa.raw` carries all 106 bytes.
 *
 * @example
 * ```ts
 * import { nonConventionalDelimiter } from "@cosyte/x12";
 * const w = nonConventionalDelimiter({ segmentIndex: 0, interchangeIndex: 0 });
 * ```
 */
export function nonConventionalDelimiter(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_270_NON_CONVENTIONAL_DELIMITER,
    message: WARNING_MESSAGES.X12_270_NON_CONVENTIONAL_DELIMITER,
    position,
  };
}

/**
 * Build an `X12_270_INTER_SEGMENT_LINE_BREAK` warning. Raised by the 270
 * reader, once per 270 transaction set, where the document carries a run of CR
 * or LF bytes between segments. Same scoping as
 * {@link nonConventionalDelimiter} and for the same reason: the shared parse
 * consumes such a run and is not changed here.
 *
 * **CR and LF and nothing else, which is why the name says line break rather
 * than whitespace.** A space or a tab between segments is not consumed by the
 * shared parse: it is taken as the head of the next segment's identifier, so
 * the functional group never frames and there is no 270 to report on. Widening
 * that is a change to the shared parse, which this reader deliberately does not
 * make; the gap is recorded in `KNOWN-LIMITATIONS.md`.
 *
 * The run is observable in the BYTES and not on the model, so only the entry
 * point that receives the bytes can raise it. `position` is the ISA, because
 * the framing is a property of the document rather than of one segment.
 *
 * @example
 * ```ts
 * import { interSegmentLineBreak } from "@cosyte/x12";
 * const w = interSegmentLineBreak({ segmentIndex: 0, interchangeIndex: 0 });
 * ```
 */
export function interSegmentLineBreak(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_270_INTER_SEGMENT_LINE_BREAK,
    message: WARNING_MESSAGES.X12_270_INTER_SEGMENT_LINE_BREAK,
    position,
  };
}

/**
 * Build an `X12_270_DUPLICATE_HIERARCHY_ID` warning. Raised at the second and
 * each subsequent HL in a 270 transaction set to carry an HL-01 an earlier one
 * already carried. `position` names the repeat, never the first occurrence.
 *
 * Attachment is what the duplication decides, and the rule is fixed so the
 * decode is deterministic: a child naming that identifier attaches to the
 * FIRST level carrying it in transmitted order.
 *
 * @example
 * ```ts
 * import { duplicateHierarchyId } from "@cosyte/x12";
 * const w = duplicateHierarchyId({ segmentIndex: 7, transactionIndex: 0 });
 * ```
 */
export function duplicateHierarchyId(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_270_DUPLICATE_HIERARCHY_ID,
    message: WARNING_MESSAGES.X12_270_DUPLICATE_HIERARCHY_ID,
    position,
  };
}

/**
 * Build an `X12_270_HIERARCHY_CYCLE` warning. Raised where the chain of
 * HL-02 parent pointers from the level at `position` returns to a level
 * already on that chain. Disjoint from {@link hlParentMismatch} by
 * construction: this one requires every pointer on the chain to name a level
 * that IS present, and that one reports a pointer that names none.
 *
 * @example
 * ```ts
 * import { hierarchyCycle } from "@cosyte/x12";
 * const w = hierarchyCycle({ segmentIndex: 5, transactionIndex: 0 });
 * ```
 */
export function hierarchyCycle(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_270_HIERARCHY_CYCLE,
    message: WARNING_MESSAGES.X12_270_HIERARCHY_CYCLE,
    position,
  };
}

/**
 * Build an `X12_270_LEVEL_DETACHED` warning. Raised where a 270 hierarchical
 * level's declared parent pointer did not resolve to a level of the parent
 * kind the TR3 gives it, so the level and everything transmitted beneath it
 * is absent from the returned tree.
 *
 * It reports the LOSS. The defect in the pointer itself is reported by its own
 * code at the same position, so a level named here always carries one of
 * {@link hlParentMismatch}, {@link hlParentLevelInvalid} or
 * {@link hierarchyCycle} beside it.
 *
 * @example
 * ```ts
 * import { levelDetached } from "@cosyte/x12";
 * const w = levelDetached({ segmentIndex: 5, transactionIndex: 0 });
 * ```
 */
export function levelDetached(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_270_LEVEL_DETACHED,
    message: WARNING_MESSAGES.X12_270_LEVEL_DETACHED,
    position,
  };
}

/**
 * Build an `X12_270_DATE_ROW_DROPPED` warning. Raised where a 270's DTP reached
 * the reader short of its qualifier (DTP-01) or its value (DTP-03), so no date
 * row was built and the whole segment, the format qualifier included, is absent
 * from the typed model.
 *
 * A DTP is a RECORD and not a slot, which is why the loss is the row rather
 * than one element, and why it is reported at all: without this code an empty
 * `dates` list reads the same whether the sender stated no date or stated one
 * this reader could not build a row from.
 *
 * @example
 * ```ts
 * import { dateRowDropped } from "@cosyte/x12";
 * const w = dateRowDropped({ segmentIndex: 9, transactionIndex: 0 });
 * ```
 */
export function dateRowDropped(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_270_DATE_ROW_DROPPED,
    message: WARNING_MESSAGES.X12_270_DATE_ROW_DROPPED,
    position,
  };
}

/**
 * Build an `X12_276_DUPLICATE_HIERARCHY_ID` warning. The 276's sibling of
 * {@link duplicateHierarchyId}, raised at the second and each subsequent HL in
 * a 276 transaction set to carry an HL-01 an earlier one already carried.
 *
 * A sibling rather than a widening of the 270's code, and for the reason the
 * builder error classes are siblings too: a consumer narrowing on
 * `X12_270_DUPLICATE_HIERARCHY_ID` would start seeing claim-status requests on
 * a predicate they wrote for eligibility inquiries, which is a silent change to
 * a published surface. One code per direction, additions only.
 *
 * @example
 * ```ts
 * import { statusInquiryDuplicateHierarchyId } from "@cosyte/x12";
 * const w = statusInquiryDuplicateHierarchyId({ segmentIndex: 7, transactionIndex: 0 });
 * ```
 */
export function statusInquiryDuplicateHierarchyId(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_276_DUPLICATE_HIERARCHY_ID,
    message: WARNING_MESSAGES.X12_276_DUPLICATE_HIERARCHY_ID,
    position,
  };
}

/**
 * Build an `X12_276_HIERARCHY_CYCLE` warning. The 276's sibling of
 * {@link hierarchyCycle}, raised where the chain of HL-02 parent pointers from
 * the level at `position` returns to a level already on that chain. Disjoint
 * from {@link hlParentMismatch} by construction: this one requires every
 * pointer on the chain to name a level that IS present, and that one reports a
 * pointer that names none.
 *
 * @example
 * ```ts
 * import { statusInquiryHierarchyCycle } from "@cosyte/x12";
 * const w = statusInquiryHierarchyCycle({ segmentIndex: 5, transactionIndex: 0 });
 * ```
 */
export function statusInquiryHierarchyCycle(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_276_HIERARCHY_CYCLE,
    message: WARNING_MESSAGES.X12_276_HIERARCHY_CYCLE,
    position,
  };
}

/**
 * Build an `X12_276_LEVEL_DETACHED` warning. The 276's sibling of
 * {@link levelDetached}, raised where a 276 hierarchical level's declared
 * parent pointer did not resolve to a level of the parent kind the TR3 gives
 * it, so the level and everything transmitted beneath it is absent from the
 * returned tree.
 *
 * It reports the LOSS. The defect in the pointer itself is reported by its own
 * code at the same position, so a level named here always carries one of
 * {@link hlParentMismatch}, {@link hlParentLevelInvalid} or
 * {@link statusInquiryHierarchyCycle} beside it.
 *
 * @example
 * ```ts
 * import { statusInquiryLevelDetached } from "@cosyte/x12";
 * const w = statusInquiryLevelDetached({ segmentIndex: 5, transactionIndex: 0 });
 * ```
 */
export function statusInquiryLevelDetached(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_276_LEVEL_DETACHED,
    message: WARNING_MESSAGES.X12_276_LEVEL_DETACHED,
    position,
  };
}

/**
 * Build an `X12_276_DATE_ROW_DROPPED` warning. The 276's sibling of
 * {@link dateRowDropped}, raised where a 276's DTP reached the reader short of
 * its qualifier (DTP-01) or its value (DTP-03), so no date row was built and
 * the whole segment, the format qualifier included, is absent from the typed
 * model.
 *
 * A DTP is a RECORD and not a slot, which is why the loss is the row rather
 * than one element, and why it is reported at all.
 *
 * @example
 * ```ts
 * import { statusInquiryDateRowDropped } from "@cosyte/x12";
 * const w = statusInquiryDateRowDropped({ segmentIndex: 9, transactionIndex: 0 });
 * ```
 */
export function statusInquiryDateRowDropped(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_276_DATE_ROW_DROPPED,
    message: WARNING_MESSAGES.X12_276_DATE_ROW_DROPPED,
    position,
  };
}

/**
 * Build an `X12_276_REFERENCE_ROW_DROPPED` warning. Raised where a 276's REF
 * reached the reader short of its qualifier (REF-01) or its identifier
 * (REF-02), so no reference row was built and the whole segment, the
 * description included, is absent from the typed model.
 *
 * A REF is a RECORD and not a slot for the same reason a DTP is: a qualifier
 * with no identifier states nothing that can be looked up, and an identifier
 * with no qualifier states nothing about WHAT was identified. Building half a
 * row from either would put a value on the model the sender did not state.
 *
 * @example
 * ```ts
 * import { statusInquiryReferenceRowDropped } from "@cosyte/x12";
 * const w = statusInquiryReferenceRowDropped({ segmentIndex: 9, transactionIndex: 0 });
 * ```
 */
export function statusInquiryReferenceRowDropped(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_276_REFERENCE_ROW_DROPPED,
    message: WARNING_MESSAGES.X12_276_REFERENCE_ROW_DROPPED,
    position,
  };
}

/**
 * Build an `X12_271_AAA_REJECT_REASON_ABSENT` warning. Raised where a 271 AAA
 * request-validation segment states no reject reason code, either because the
 * element is absent or because it is present and empty.
 *
 * The AAA is still surfaced on the typed result with that code ABSENT: this
 * reports a code the payer did not state, never a code this reader replaced.
 * Its counterpart is {@link aaaUnknownCode}, and the two are deliberately
 * different codes so a consumer can tell "no reason given" from "a reason
 * given that this package cannot describe".
 *
 * @example
 * ```ts
 * import { aaaRejectReasonAbsent, AAA_LEVEL_CONTEXTS } from "@cosyte/x12";
 * const w = aaaRejectReasonAbsent(
 *   { segmentIndex: 7, transactionIndex: 0, elementIndex: 3 },
 *   AAA_LEVEL_CONTEXTS.SUBSCRIBER,
 * );
 * ```
 */
export function aaaRejectReasonAbsent(
  position: X12Position,
  level: X12AaaLevelContext,
): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_271_AAA_REJECT_REASON_ABSENT,
    message: AAA_REJECT_REASON_ABSENT_MESSAGES[level],
    position,
  };
}

/**
 * Build an `X12_271_AAA_UNKNOWN_CODE` warning. Raised once per stated AAA code
 * occurrence that resolves to no description in the bundled snapshot, whether
 * it is the reject reason code or the follow-up action code.
 *
 * The bundled AAA snapshots ship empty, so today every stated AAA code raises
 * this. That is the intended consequence of shipping no descriptions rather
 * than descriptions whose redistribution terms nobody recorded.
 *
 * @example
 * ```ts
 * import { aaaUnknownCode, AAA_LEVEL_CONTEXTS } from "@cosyte/x12";
 * const w = aaaUnknownCode(
 *   { segmentIndex: 7, transactionIndex: 0, elementIndex: 3 },
 *   AAA_LEVEL_CONTEXTS.DEPENDENT,
 * );
 * ```
 */
export function aaaUnknownCode(position: X12Position, level: X12AaaLevelContext): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_271_AAA_UNKNOWN_CODE,
    message: AAA_UNKNOWN_CODE_MESSAGES[level],
    position,
  };
}

/**
 * Build an `X12_271_AAA_SEGMENT_MALFORMED` warning. Raised where an AAA
 * element sits PAST the highest element position this reader has a source
 * for, or where the follow-up action code element is present and empty.
 *
 * It reports that a position is occupied and asserts NOTHING about what
 * occupies it. Reading a meaning into an element whose layout is not
 * established is the failure this code exists to avoid, so the reader warns
 * about the position and moves on.
 *
 * @example
 * ```ts
 * import { aaaSegmentMalformed, AAA_LEVEL_CONTEXTS } from "@cosyte/x12";
 * const w = aaaSegmentMalformed(
 *   { segmentIndex: 7, transactionIndex: 0, elementIndex: 5 },
 *   AAA_LEVEL_CONTEXTS.INFORMATION_SOURCE,
 * );
 * ```
 */
export function aaaSegmentMalformed(
  position: X12Position,
  level: X12AaaLevelContext,
): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_271_AAA_SEGMENT_MALFORMED,
    message: AAA_SEGMENT_MALFORMED_MESSAGES[level],
    position,
  };
}

/**
 * Build an `X12_271_AAA_LOOP_UNIDENTIFIED` warning. Raised where an AAA cannot
 * be attributed to an identified hierarchical loop: the enclosing level states
 * no HL-01, or no level of a kind this surface names encloses the segment.
 *
 * The AAA is never dropped for it, and no identifier and no level is
 * synthesised. Every part of the key that could be determined is still
 * carried, and the occurrence index is always one of them.
 *
 * @example
 * ```ts
 * import { aaaLoopUnidentified, AAA_LEVEL_CONTEXTS } from "@cosyte/x12";
 * const w = aaaLoopUnidentified({ segmentIndex: 4 }, AAA_LEVEL_CONTEXTS.UNATTACHED);
 * ```
 */
export function aaaLoopUnidentified(
  position: X12Position,
  level: X12AaaLevelContext,
): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_271_AAA_LOOP_UNIDENTIFIED,
    message: AAA_LOOP_UNIDENTIFIED_MESSAGES[level],
    position,
  };
}

/**
 * Build an `X12_GUIDE_NOT_IMPLEMENTED` warning. Raised by the 275 and 999
 * readers when the implementation guide a transaction set declares is not one
 * that reader implements. The declaration is ST-03, decoded of any release
 * escape, or GS-08 of the enclosing functional group where ST-03 is absent,
 * empty or whitespace alone; the comparison is exact, and the guides a reader
 * implements are the ones its rows in `X12_TR3_CONFORMANCE` name. Every other
 * typed reader raises it only where the declaration, trimmed and upper-cased,
 * names a guide it implements (a padded or lower-cased 005010 guide, which it
 * still reads), and returns no reading where even that names none.
 *
 * Where it is raised, the reading is still decoded and returned: this code
 * refuses, drops and re-decodes nothing. It takes a position and no value, so
 * the declared identifier never reaches the message; readers anchor it at the
 * ST (`segmentIndex: 0`) with no `elementIndex`, because the declaration may
 * have come from GS-08 rather than from an element of the ST.
 *
 * @example
 * ```ts
 * import { guideNotImplemented } from "@cosyte/x12";
 * const w = guideNotImplemented({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_GUIDE_NOT_IMPLEMENTED"
 * ```
 */
export function guideNotImplemented(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_GUIDE_NOT_IMPLEMENTED,
    message: WARNING_MESSAGES.X12_GUIDE_NOT_IMPLEMENTED,
    position,
  };
}

/**
 * Build an `X12_GUIDE_NOT_DECLARED` warning. Raised by a typed reader when a
 * transaction set declares no implementation guide at all: ST-03 is absent or
 * empty and GS-08 of the enclosing functional group is absent or empty too, or
 * no functional group header reached the transaction set (one assembled by
 * hand, say). A declaration of whitespace alone counts as empty: an ST-03 of
 * whitespace falls through to GS-08, and a GS-08 of whitespace declares
 * nothing.
 *
 * The reading is still decoded and returned against the guide the reader
 * implements. Readers anchor it at the ST (`segmentIndex: 0`).
 *
 * @example
 * ```ts
 * import { guideNotDeclared } from "@cosyte/x12";
 * const w = guideNotDeclared({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_GUIDE_NOT_DECLARED"
 * ```
 */
export function guideNotDeclared(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_GUIDE_NOT_DECLARED,
    message: WARNING_MESSAGES.X12_GUIDE_NOT_DECLARED,
    position,
  };
}

/**
 * Build an `X12_BINARY_DATA_TRUNCATED` warning. Raised where the input ends
 * before a BDS or BIN segment's binary data reaches the octet count its length
 * element declares. The data element holds only the octets that are present,
 * so nothing past the end of the input is read, and the declared count is left
 * as the sender wrote it.
 *
 * The parser anchors it at the BDS or BIN segment, with `elementIndex` on the
 * data element (BDS-03 or BIN-02). It takes a position and nothing else, so no
 * byte of the length or the data reaches the message.
 *
 * @example
 * ```ts
 * import { binaryDataTruncated } from "@cosyte/x12";
 * const w = binaryDataTruncated({ segmentIndex: 3, transactionIndex: 0, elementIndex: 2 });
 * w.code; // "X12_BINARY_DATA_TRUNCATED"
 * ```
 */
export function binaryDataTruncated(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_BINARY_DATA_TRUNCATED,
    message: WARNING_MESSAGES.X12_BINARY_DATA_TRUNCATED,
    position,
  };
}

/**
 * Build an `X12_BINARY_LENGTH_INVALID` warning. Raised where a BDS or BIN
 * segment's length element (BDS-02 or BIN-01) is absent, empty, or not a
 * non-negative integer written as 1 to 15 ASCII digits, so a sign, a decimal
 * point or surrounding whitespace is refused and leading zeros are not. No
 * count is inferred: the segment is framed by its delimiters, exactly as a
 * segment of any other id is.
 *
 * The parser anchors it at the BDS or BIN segment, with `elementIndex` on the
 * length element. It takes a position and nothing else.
 *
 * @example
 * ```ts
 * import { binaryLengthInvalid } from "@cosyte/x12";
 * const w = binaryLengthInvalid({ segmentIndex: 3, transactionIndex: 0, elementIndex: 1 });
 * w.code; // "X12_BINARY_LENGTH_INVALID"
 * ```
 */
export function binaryLengthInvalid(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_BINARY_LENGTH_INVALID,
    message: WARNING_MESSAGES.X12_BINARY_LENGTH_INVALID,
    position,
  };
}

/**
 * Build an `X12_BINARY_LENGTH_MISMATCH` warning. Raised where the byte after a
 * BDS or BIN segment's declared span is not the segment terminator, which
 * covers a declared length shorter than the data and one longer than it, and
 * where the segment ends before a data element begins although a non-zero
 * length was declared. The data element holds exactly the declared span; the
 * bytes after it stay on the segment's raw text, so nothing the sender
 * transmitted is lost, and the length element is never rewritten.
 *
 * The parser anchors it at the BDS or BIN segment, with `elementIndex` on the
 * data element. It takes a position and nothing else.
 *
 * @example
 * ```ts
 * import { binaryLengthMismatch } from "@cosyte/x12";
 * const w = binaryLengthMismatch({ segmentIndex: 3, transactionIndex: 0, elementIndex: 3 });
 * w.code; // "X12_BINARY_LENGTH_MISMATCH"
 * ```
 */
export function binaryLengthMismatch(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_BINARY_LENGTH_MISMATCH,
    message: WARNING_MESSAGES.X12_BINARY_LENGTH_MISMATCH,
    position,
  };
}

/**
 * Build an `X12_BINARY_LENGTH_UNVERIFIABLE` warning. Raised where `parseX12`
 * was handed a string and a BDS or BIN segment's declared span holds a UTF-16
 * code unit above U+00FF. Every code unit at or below U+00FF is the latin1
 * image of one octet, so the count is applied one code unit per octet; above
 * that the octet count the sender meant cannot be known from a string, and this
 * reports it rather than guessing. The span's characters are still carried
 * verbatim. A `Buffer` input never raises it.
 *
 * The parser anchors it at the BDS or BIN segment, with `elementIndex` on the
 * data element. It takes a position and nothing else.
 *
 * @example
 * ```ts
 * import { binaryLengthUnverifiable } from "@cosyte/x12";
 * const w = binaryLengthUnverifiable({ segmentIndex: 3, transactionIndex: 0, elementIndex: 2 });
 * w.code; // "X12_BINARY_LENGTH_UNVERIFIABLE"
 * ```
 */
export function binaryLengthUnverifiable(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_BINARY_LENGTH_UNVERIFIABLE,
    message: WARNING_MESSAGES.X12_BINARY_LENGTH_UNVERIFIABLE,
    position,
  };
}

/**
 * Build an `X12_277_RFAI_HEADER_ABSENT` warning. Raised by
 * `get277RequestForAdditionalInformation` when the transaction set carries no
 * BHT, so the reading's `header` is left undefined rather than filled in.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`), because an absent
 * segment has no position of its own. It takes a position and nothing else.
 *
 * @example
 * ```ts
 * import { rfaiHeaderAbsent } from "@cosyte/x12";
 * const w = rfaiHeaderAbsent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_277_RFAI_HEADER_ABSENT"
 * ```
 */
export function rfaiHeaderAbsent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_277_RFAI_HEADER_ABSENT,
    message: WARNING_MESSAGES.X12_277_RFAI_HEADER_ABSENT,
    position,
  };
}

/**
 * Build an `X12_277_RFAI_LEVEL_ABSENT` warning. Raised by
 * `get277RequestForAdditionalInformation` when the transaction set carries no
 * HL segment, so the reading's `levels` list is empty and no level is
 * synthesized.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`). It takes a position and
 * nothing else.
 *
 * @example
 * ```ts
 * import { rfaiLevelAbsent } from "@cosyte/x12";
 * const w = rfaiLevelAbsent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_277_RFAI_LEVEL_ABSENT"
 * ```
 */
export function rfaiLevelAbsent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_277_RFAI_LEVEL_ABSENT,
    message: WARNING_MESSAGES.X12_277_RFAI_LEVEL_ABSENT,
    position,
  };
}

/**
 * Build an `X12_277_RFAI_REQUEST_ABSENT` warning. Raised by
 * `get277RequestForAdditionalInformation` when no level on the reading carries
 * a claim-level request, so the reading names no claim and no requested item.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`). It takes a position and
 * nothing else.
 *
 * @example
 * ```ts
 * import { rfaiRequestAbsent } from "@cosyte/x12";
 * const w = rfaiRequestAbsent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_277_RFAI_REQUEST_ABSENT"
 * ```
 */
export function rfaiRequestAbsent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_277_RFAI_REQUEST_ABSENT,
    message: WARNING_MESSAGES.X12_277_RFAI_REQUEST_ABSENT,
    position,
  };
}

/**
 * Build an `X12_275_ATTACHMENT_ABSENT` warning. Raised by `get275Attachments`
 * when the transaction set carries no BDS segment, so the reading's
 * `attachments` list is empty.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`). It takes a position and
 * nothing else, so no byte of the document reaches the message.
 *
 * @example
 * ```ts
 * import { attachmentAbsent } from "@cosyte/x12";
 * const w = attachmentAbsent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_275_ATTACHMENT_ABSENT"
 * ```
 */
export function attachmentAbsent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_275_ATTACHMENT_ABSENT,
    message: WARNING_MESSAGES.X12_275_ATTACHMENT_ABSENT,
    position,
  };
}

/**
 * Build an `X12_999_IK5_ABSENT` warning. Raised by `parse999` when an AK2
 * transaction set response is closed (by the next AK2, by the AK9 or by the
 * end of the transaction set) before its IK5 arrives, and the reading fills
 * in a reject for it.
 *
 * The reader anchors it at that AK2. It takes a position and nothing else, so
 * no byte of the document reaches the message.
 *
 * @example
 * ```ts
 * import { ack999Ik5Absent } from "@cosyte/x12";
 * const w = ack999Ik5Absent({ segmentIndex: 2, transactionIndex: 0 });
 * w.code; // "X12_999_IK5_ABSENT"
 * ```
 */
export function ack999Ik5Absent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_999_IK5_ABSENT,
    message: WARNING_MESSAGES.X12_999_IK5_ABSENT,
    position,
  };
}

/**
 * Build an `X12_999_AK9_ABSENT` warning. Raised by `parse999` when the
 * transaction set carries no AK9, and the reading fills in a reject and zero
 * counts for the functional group.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`). It takes a position and
 * nothing else, so no byte of the document reaches the message.
 *
 * @example
 * ```ts
 * import { ack999Ak9Absent } from "@cosyte/x12";
 * const w = ack999Ak9Absent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_999_AK9_ABSENT"
 * ```
 */
export function ack999Ak9Absent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_999_AK9_ABSENT,
    message: WARNING_MESSAGES.X12_999_AK9_ABSENT,
    position,
  };
}

/**
 * Build an `X12_999_AK1_ABSENT` warning. Raised by `parse999` when the
 * transaction set carries no AK1, and the reading fills in an empty AK1, so
 * the 999 names no functional group it answers.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`). It takes a position and
 * nothing else, so no byte of the document reaches the message.
 *
 * @example
 * ```ts
 * import { ack999Ak1Absent } from "@cosyte/x12";
 * const w = ack999Ak1Absent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_999_AK1_ABSENT"
 * ```
 */
export function ack999Ak1Absent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_999_AK1_ABSENT,
    message: WARNING_MESSAGES.X12_999_AK1_ABSENT,
    position,
  };
}

/**
 * Build an `X12_999_IK5_DISPOSITION_UNKNOWN` warning. Raised by `parse999`
 * when IK5-01 (or AK5-01 on a legacy segment) is absent, empty or not one of
 * the seven dispositions of code list 715, and the reading falls back to a
 * reject for that response.
 *
 * The reader anchors it at that IK5, element 1. It takes a position and
 * nothing else, so no byte of the document reaches the message.
 *
 * @example
 * ```ts
 * import { ack999Ik5DispositionUnknown } from "@cosyte/x12";
 * const w = ack999Ik5DispositionUnknown({ segmentIndex: 3, transactionIndex: 0, elementIndex: 1 });
 * w.code; // "X12_999_IK5_DISPOSITION_UNKNOWN"
 * ```
 */
export function ack999Ik5DispositionUnknown(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_999_IK5_DISPOSITION_UNKNOWN,
    message: WARNING_MESSAGES.X12_999_IK5_DISPOSITION_UNKNOWN,
    position,
  };
}

/**
 * Build an `X12_999_AK9_DISPOSITION_UNKNOWN` warning. Raised by `parse999`
 * when AK9-01 is absent, empty or not one of the seven dispositions of code
 * list 715, and the reading falls back to a reject for the functional group.
 *
 * The reader anchors it at that AK9, element 1. It takes a position and
 * nothing else, so no byte of the document reaches the message.
 *
 * @example
 * ```ts
 * import { ack999Ak9DispositionUnknown } from "@cosyte/x12";
 * const w = ack999Ak9DispositionUnknown({ segmentIndex: 4, transactionIndex: 0, elementIndex: 1 });
 * w.code; // "X12_999_AK9_DISPOSITION_UNKNOWN"
 * ```
 */
export function ack999Ak9DispositionUnknown(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_999_AK9_DISPOSITION_UNKNOWN,
    message: WARNING_MESSAGES.X12_999_AK9_DISPOSITION_UNKNOWN,
    position,
  };
}

/**
 * Build an `X12_271_HEADER_ABSENT` warning. Raised by `get271Eligibility` when
 * the transaction set carries no BHT, which 005010X279A1 requires after the ST
 * of every 271. Nothing stands in for it on the reading.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`), because an absent
 * segment has no position of its own. It takes a position and nothing else.
 *
 * @example
 * ```ts
 * import { eligibility271HeaderAbsent } from "@cosyte/x12";
 * const w = eligibility271HeaderAbsent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_271_HEADER_ABSENT"
 * ```
 */
export function eligibility271HeaderAbsent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_271_HEADER_ABSENT,
    message: WARNING_MESSAGES.X12_271_HEADER_ABSENT,
    position,
  };
}

/**
 * Build an `X12_997_AK1_ABSENT` warning. Raised by `parse997` when the 997
 * carries no AK1, so `ak1` is undefined.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`), because an absent
 * segment has no position of its own. It takes a position and nothing else.
 *
 * @example
 * ```ts
 * import { ack997Ak1Absent } from "@cosyte/x12";
 * const w = ack997Ak1Absent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_997_AK1_ABSENT"
 * ```
 */
export function ack997Ak1Absent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_997_AK1_ABSENT,
    message: WARNING_MESSAGES.X12_997_AK1_ABSENT,
    position,
  };
}

/**
 * Build an `X12_997_AK5_ABSENT` warning. Raised by `parse997` when an AK2 is
 * closed before its AK5, so that response's `ak5` is undefined.
 *
 * The reader anchors it at the AK2. It takes a position and nothing else.
 *
 * @example
 * ```ts
 * import { ack997Ak5Absent } from "@cosyte/x12";
 * const w = ack997Ak5Absent({ segmentIndex: 2, transactionIndex: 0 });
 * w.code; // "X12_997_AK5_ABSENT"
 * ```
 */
export function ack997Ak5Absent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_997_AK5_ABSENT,
    message: WARNING_MESSAGES.X12_997_AK5_ABSENT,
    position,
  };
}

/**
 * Build an `X12_997_AK9_ABSENT` warning. Raised by `parse997` when the 997
 * carries no AK9, so `ak9` is undefined.
 *
 * The reader anchors it at the ST (`segmentIndex: 0`). It takes a position
 * and nothing else.
 *
 * @example
 * ```ts
 * import { ack997Ak9Absent } from "@cosyte/x12";
 * const w = ack997Ak9Absent({ segmentIndex: 0, transactionIndex: 0 });
 * w.code; // "X12_997_AK9_ABSENT"
 * ```
 */
export function ack997Ak9Absent(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_997_AK9_ABSENT,
    message: WARNING_MESSAGES.X12_997_AK9_ABSENT,
    position,
  };
}

/**
 * Build an `X12_997_AK5_DISPOSITION_UNKNOWN` warning. Raised by `parse997`
 * when AK5-01 is absent, empty or outside code list 717, so
 * `ak5.disposition` is undefined and `ak5.dispositionRaw` carries the code.
 *
 * The reader anchors it at that AK5, element 1. It takes a position and
 * nothing else, so no byte of the document reaches the message.
 *
 * @example
 * ```ts
 * import { ack997Ak5DispositionUnknown } from "@cosyte/x12";
 * const w = ack997Ak5DispositionUnknown({ segmentIndex: 3, transactionIndex: 0, elementIndex: 1 });
 * w.code; // "X12_997_AK5_DISPOSITION_UNKNOWN"
 * ```
 */
export function ack997Ak5DispositionUnknown(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_997_AK5_DISPOSITION_UNKNOWN,
    message: WARNING_MESSAGES.X12_997_AK5_DISPOSITION_UNKNOWN,
    position,
  };
}

/**
 * Build an `X12_997_AK9_DISPOSITION_UNKNOWN` warning. Raised by `parse997`
 * when AK9-01 is absent, empty or outside code list 715, so
 * `ak9.disposition` is undefined and `ak9.dispositionRaw` carries the code.
 *
 * The reader anchors it at that AK9, element 1. It takes a position and
 * nothing else.
 *
 * @example
 * ```ts
 * import { ack997Ak9DispositionUnknown } from "@cosyte/x12";
 * const w = ack997Ak9DispositionUnknown({ segmentIndex: 4, transactionIndex: 0, elementIndex: 1 });
 * w.code; // "X12_997_AK9_DISPOSITION_UNKNOWN"
 * ```
 */
export function ack997Ak9DispositionUnknown(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_997_AK9_DISPOSITION_UNKNOWN,
    message: WARNING_MESSAGES.X12_997_AK9_DISPOSITION_UNKNOWN,
    position,
  };
}

/**
 * Build an `X12_997_SEGMENT_OUT_OF_PLACE` warning. Raised by `parse997` for
 * an AK3 or AK5 with no AK2 open, an AK4 with no AK3 open, an AK1 after an
 * AK2, an AK2 after the AK9, or a second AK1 or AK9,
 * none of which reaches the reading.
 *
 * The reader anchors it at that segment. It takes a position and nothing
 * else.
 *
 * @example
 * ```ts
 * import { ack997SegmentOutOfPlace } from "@cosyte/x12";
 * const w = ack997SegmentOutOfPlace({ segmentIndex: 2, transactionIndex: 0 });
 * w.code; // "X12_997_SEGMENT_OUT_OF_PLACE"
 * ```
 */
export function ack997SegmentOutOfPlace(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_997_SEGMENT_OUT_OF_PLACE,
    message: WARNING_MESSAGES.X12_997_SEGMENT_OUT_OF_PLACE,
    position,
  };
}

/**
 * Build an `X12_997_SEGMENT_NOT_DEFINED` warning. Raised by `parse997` for a
 * segment inside a 997 that the 997 does not define (anything but AK1, AK2,
 * AK3, AK4, AK5 and AK9, such as a 999's CTX, IK3, IK4 or IK5), which does not
 * reach the reading.
 *
 * The reader anchors it at that segment. It takes a position and nothing
 * else.
 *
 * @example
 * ```ts
 * import { ack997SegmentNotDefined } from "@cosyte/x12";
 * const w = ack997SegmentNotDefined({ segmentIndex: 3, transactionIndex: 0 });
 * w.code; // "X12_997_SEGMENT_NOT_DEFINED"
 * ```
 */
export function ack997SegmentNotDefined(position: X12Position): X12ParseWarning {
  return {
    code: X12_WARNING_CODES.X12_997_SEGMENT_NOT_DEFINED,
    message: WARNING_MESSAGES.X12_997_SEGMENT_NOT_DEFINED,
    position,
  };
}
