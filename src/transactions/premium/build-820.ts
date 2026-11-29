/**
 * `build820` - pure-function builder for a 005010X218 Payroll Deducted and
 * Other Group Premium Payment for Insurance Products (820). NEVER
 * auto-sends, NEVER opens a socket, NEVER touches the filesystem. The
 * library mechanically emits the premium payment it is told; a spec whose
 * remittance loops cannot form a self-consistent structure is REFUSED via
 * {@link "./build-errors.js".Premium820BuildError}.
 *
 * The read side ({@link "./get-820.js".get820Payments}) is lenient - a real
 * 820 with a stray, un-openable RMR is preserved verbatim, never rejected.
 * The builder takes the opposite stance: it REFUSES rather than emit a
 * remittance a downstream cash-poster would silently drop or merge into the
 * next loop. A caller that must reproduce a knowingly-malformed payer
 * artifact drops to {@link "../../builder/build-interchange.js".buildInterchange},
 * which applies no domain guard.
 *
 * Output shape: a complete {@link X12Interchange} wrapping a single GS..GE
 * functional group (GS-01 `"RA"`) containing a single ST..SE 820
 * transaction set (ST-03 `005010X218`), spec-clean and round-trippable
 * through {@link parseX12}. The builder emits segments in TR3 loop order so
 * a well-formed spec round-trips through `get820Payments` field-for-field.
 *
 * Known limitation: the 820 carries no hard TR3 balance equation (BPR-02 is
 * not required to equal Σ of the RMR open items), so the builder emits all
 * monetary amounts verbatim and never raises a balance-mismatch refusal - a
 * deliberate contrast with `build835`.
 */

import { PREMIUM_820_BUILD_ERROR_CODES, Premium820BuildError } from "./build-errors.js";
import type {
  Build820AddressInput,
  Build820OpenItemInput,
  Build820PartyInput,
  Build820PersonInput,
  Build820ReferenceInput,
  Build820RemittanceInput,
  Build820Input,
} from "./build-820-types.js";
import { SegmentLog, builtInterchange } from "../../builder/assemble.js";
import type { X12Interchange } from "../../parser/types.js";
import type { X12Decimal } from "../../decimal.js";
import { requireCallerArray, requireCallerEntries } from "../../builder/caller-array.js";
import { requireCallerDecimal } from "../../builder/caller-decimal.js";
import { requireCallerSegment } from "../../builder/caller-segment.js";
import { renderCallerValue } from "../../builder/caller-value.js";
import { makeCallerEscaper } from "../../builder/caller-string.js";
import { requireControlNumber } from "../../builder/caller-control-number.js";
import { padIsaElement, padIsaUsageIndicator } from "../../builder/caller-isa.js";

/**
 * Refuse with this module's typed error, for {@link requireCallerArray}. A
 * forged array-like is a structurally impossible spec, so it reuses
 * `X12_820_BUILD_INVALID_SPEC` rather than minting a code. @internal
 */
function refuseSpec(message: string): never {
  throw new Premium820BuildError(PREMIUM_820_BUILD_ERROR_CODES.X12_820_BUILD_INVALID_SPEC, message);
}

/**
 * Escape a caller-supplied `X12Decimal` into an element, refusing a raw
 * `number` instead of emitting its JavaScript rendering. @internal
 */
function escDec(value: X12Decimal, esc: (value: string) => string): string {
  return esc(requireCallerDecimal(value, "build820", refuseSpec).toString());
}

/** GS-08 / ST-03 version + release emitted for every 820 - the WPC TR3 `005010X218`. @internal */
const X218_VERSION_RELEASE = "005010X218";

/** GS-01 functional identifier code for the 820. `RA` = Payment Order/Remittance Advice. @internal */
const X12_820_FUNCTIONAL_ID = "RA";

/** GS-07 standards agency code - `X` for ASC X12. @internal */
const X12_AGENCY_CODE = "X";

/**
 * `build820` - assemble a 005010X218 820 around the supplied spec.
 *
 * Refused via {@link "./build-errors.js".Premium820BuildError} with code
 * `X12_820_BUILD_INVALID_SPEC`:
 * - no TRN trace, or no remittance loop;
 * - a remittance with neither an `entity` nor an `individual` (nothing opens
 *   its loop), or with no `openItems`;
 * - an open item with empty `qualifier` AND empty `referenceId` (the read
 *   side drops it);
 * - an over-long (> 9 char) interchange control number.
 *
 * @example
 * ```ts
 * import { build820, X12Decimal } from "@cosyte/x12";
 * const ix = build820({
 *   envelope: {
 *     senderId: "EMPLOYERCO", receiverId: "MEDPAY",
 *     interchangeDate: "260601", interchangeTime: "1200",
 *     interchangeControlNumber: "000000001",
 *     groupControlNumber: "1", transactionSetControlNumber: "0001",
 *   },
 *   payment: {
 *     transactionHandlingCode: "I",
 *     totalPremiumAmount: X12Decimal.fromString("250.00")!,
 *     creditDebitFlag: "C", method: "ACH", paymentDate: "20260601",
 *   },
 *   traces: [{ traceTypeCode: "1", referenceId: "PREM-202606" }],
 *   remittances: [{
 *     individual: { entityIdentifierCode: "IL", lastName: "DOE", idQualifier: "34", idCode: "MBR0001" },
 *     openItems: [{ qualifier: "AZ", referenceId: "POL-0001", amountPaid: X12Decimal.fromString("250.00")! }],
 *   }],
 * });
 * ```
 */
export function build820(spec: Build820Input): X12Interchange {
  const { envelope } = spec;

  // ---- Structural preconditions (refuse an impossible remittance) -------

  enforceStructuralSpec(spec);

  // ---- Delimiter resolution + escape helper -----------------------------

  const elementSeparator = envelope.elementSeparator ?? "*";
  const repetitionSeparator = envelope.repetitionSeparator ?? "^";
  const componentSeparator = envelope.componentSeparator ?? ":";
  const segmentTerminator = envelope.segmentTerminator ?? "~";
  const delimiters = {
    element: elementSeparator,
    repetition: repetitionSeparator,
    component: componentSeparator,
    segment: segmentTerminator,
  };
  const esc = makeCallerEscaper(delimiters, "build820", refuseSpec);

  // Every segment written, in order, so the result is made from them (see `builtInterchange`).
  const log = new SegmentLog();

  /**
   * Join already-escaped element strings into a segment, dropping trailing
   * empty elements (interior empties are positionally meaningful and kept).
   */
  const seg = (parts: readonly string[]): string => {
    requireCallerSegment(parts, "build820", refuseSpec);
    let end = parts.length;
    while (end > 1 && parts[end - 1] === "") end -= 1;
    const kept = parts.slice(0, end);
    return log.record(kept, kept.join(elementSeparator), segmentTerminator);
  };

  // ---- ISA envelope -----------------------------------------------------

  const senderQualifier = envelope.senderQualifier ?? "ZZ";
  const receiverQualifier = envelope.receiverQualifier ?? "ZZ";
  const usageIndicator = envelope.usageIndicator ?? "P";
  // ---- Envelope control numbers -----------------------------------------
  //
  // Refused before the envelope is assembled, because every one of the three
  // pairs was silent on an empty value and two of them were silent in different
  // ways: `padControl("", 9)` FABRICATES `"000000000"` into ISA-13 / IEA-02,
  // while GS-06 / GE-02 and ST-02 / SE-02 reach the wire through `esc`, which
  // early-returns on `""`.
  //
  // 🛑 SAY `warnings: []`, NEVER "the pair reconciled against itself". That is
  // true only of `buildInterchange` and `build999`, which join untrimmed. THIS
  // builder's `seg` trims a trailing empty element, so the trailer carried no
  // GE-02 and no SE-02 at all, with GS-06 and ST-02 empty mid-segment and
  // `warnings: []` throughout - measured at `28b417f` in all seven domain
  // builders. A draft published the `buildInterchange` reading as the class and
  // pass 2 measured it false here. The refuse-rather-than-warn reasoning is in
  // `src/builder/caller-control-number.ts`.
  //
  // Placed here rather than at the top of the function, so every guard ABOVE
  // this line keeps its precedence. It does NOT preserve every ordering, and a
  // draft of this comment claimed it did: a defect this builder detects LATER,
  // during body assembly, now reports THIS refusal instead, on this module's
  // own `*_INVALID_SPEC` code. Measured in `build999` and disclosed in
  // `CHANGELOG.md`; do not restate it as "the same first refusal as before".
  requireControlNumber(
    envelope.interchangeControlNumber,
    "ISA-13 / IEA-02",
    "interchangeControlNumber",
    "build820",
    refuseSpec,
  );
  requireControlNumber(
    envelope.groupControlNumber,
    "GS-06 / GE-02",
    "groupControlNumber",
    "build820",
    refuseSpec,
  );
  requireControlNumber(
    envelope.transactionSetControlNumber,
    "ST-02 / SE-02",
    "transactionSetControlNumber",
    "build820",
    refuseSpec,
  );

  const interchangeControlNumber = padControl(envelope.interchangeControlNumber, 9);
  const isa =
    [
      "ISA",
      "00", // ISA-01
      " ".repeat(10), // ISA-02
      "00", // ISA-03
      " ".repeat(10), // ISA-04
      padIsaElement(senderQualifier, 2, "ISA-05", "senderQualifier", "build820", refuseSpec), // ISA-05
      padIsaElement(envelope.senderId, 15, "ISA-06", "senderId", "build820", refuseSpec), // ISA-06
      padIsaElement(receiverQualifier, 2, "ISA-07", "receiverQualifier", "build820", refuseSpec), // ISA-07
      padIsaElement(envelope.receiverId, 15, "ISA-08", "receiverId", "build820", refuseSpec), // ISA-08
      padIsaElement(
        envelope.interchangeDate,
        6,
        "ISA-09",
        "interchangeDate",
        "build820",
        refuseSpec,
      ), // ISA-09 - YYMMDD
      padIsaElement(
        envelope.interchangeTime,
        4,
        "ISA-10",
        "interchangeTime",
        "build820",
        refuseSpec,
      ), // ISA-10 - HHMM
      repetitionSeparator, // ISA-11
      "00501", // ISA-12
      interchangeControlNumber, // ISA-13
      "0", // ISA-14
      padIsaUsageIndicator(usageIndicator, "build820", refuseSpec), // ISA-15
      componentSeparator, // ISA-16
    ].join(elementSeparator) + segmentTerminator;

  // ---- GS / ST ----------------------------------------------------------

  const groupDate = envelope.groupDate ?? expandYY(envelope.interchangeDate);
  const groupTime = envelope.groupTime ?? envelope.interchangeTime;
  const applicationSenderCode = envelope.applicationSenderCode ?? envelope.senderId;
  const applicationReceiverCode = envelope.applicationReceiverCode ?? envelope.receiverId;

  const gs = seg([
    "GS",
    X12_820_FUNCTIONAL_ID, // GS-01 - "RA"
    esc(applicationSenderCode), // GS-02
    esc(applicationReceiverCode), // GS-03
    esc(groupDate), // GS-04 - CCYYMMDD
    esc(groupTime), // GS-05 - HHMM
    esc(envelope.groupControlNumber), // GS-06
    X12_AGENCY_CODE, // GS-07
    X218_VERSION_RELEASE, // GS-08
  ]);

  const stControlNumber = envelope.transactionSetControlNumber;
  const st = seg(["ST", "820", esc(stControlNumber), X218_VERSION_RELEASE]);

  // ---- Body segments ----------------------------------------------------

  const body: string[] = [];

  // BPR - payment header. BPR-16 (payment date) is positionally pinned at
  // element 16, so interior elements 6..15 are emitted empty and held in
  // place by the trailing date.
  body.push(
    seg([
      "BPR",
      esc(spec.payment.transactionHandlingCode),
      escDec(spec.payment.totalPremiumAmount, esc),
      esc(spec.payment.creditDebitFlag),
      esc(spec.payment.method),
      esc(spec.payment.paymentFormatCode ?? ""),
      "", // BPR-06
      "", // BPR-07
      "", // BPR-08
      "", // BPR-09
      "", // BPR-10
      "", // BPR-11
      "", // BPR-12
      "", // BPR-13
      "", // BPR-14
      "", // BPR-15
      esc(spec.payment.paymentDate), // BPR-16
    ]),
  );

  for (const trace of spec.traces) {
    body.push(
      seg([
        "TRN",
        esc(trace.traceTypeCode),
        esc(trace.referenceId),
        esc(trace.originatingCompanyId ?? ""),
        esc(trace.originatingCompanySupplementalCode ?? ""),
      ]),
    );
  }

  // Header parties - receiver (Loop 1000A, N1*PE) then remitter (Loop
  // 1000B, N1*PR / N1*RM). The read side keys on the N1 qualifier, not the
  // order, but each party's N3/N4/REF must immediately follow its N1.
  if (spec.receiver !== undefined) emitParty(spec.receiver, body, seg, esc);
  if (spec.remitter !== undefined) emitParty(spec.remitter, body, seg, esc);

  for (const remittance of spec.remittances) {
    emitRemittance(remittance, body, seg, esc);
  }

  // ---- SE / GE / IEA ----------------------------------------------------

  // SE-01 counts every segment in the set, ST and SE inclusive.
  const seCount = body.length + 2;
  const se = seg(["SE", String(seCount), esc(stControlNumber)]);
  const ge = seg(["GE", "1", esc(envelope.groupControlNumber)]);
  const iea = seg(["IEA", "1", interchangeControlNumber]);

  // The interchange the bytes read as, made from the segments written: the
  // reader's own envelope walk runs over them, so it reports what parsing the
  // bytes reports, and the bytes are parsed instead where that is not certain.
  return builtInterchange(isa, [gs, st, ...body, se, ge, iea], log);
}

// ---------------------------------------------------------------------------
// Structural guards.
// ---------------------------------------------------------------------------

/**
 * Refuse a structurally impossible spec before any emit. PHI-clean: messages
 * carry indices + counts, never a member id / name. @internal
 */
function enforceStructuralSpec(spec: Build820Input): void {
  const traces = requireCallerEntries(spec.traces, "build820: spec.traces", refuseSpec);
  if (traces.length === 0) {
    throw new Premium820BuildError(
      PREMIUM_820_BUILD_ERROR_CODES.X12_820_BUILD_INVALID_SPEC,
      "build820: at least one TRN trace is required (TR3 005010X218 header).",
    );
  }
  const remittances = requireCallerArray(
    spec.remittances,
    "build820: spec.remittances",
    refuseSpec,
  );
  if (remittances.length === 0) {
    throw new Premium820BuildError(
      PREMIUM_820_BUILD_ERROR_CODES.X12_820_BUILD_INVALID_SPEC,
      "build820: at least one remittance (Loop 2000) is required.",
    );
  }
  for (let r = 0; r < remittances.length; r += 1) {
    const remittance = remittances[r];
    // A hole in a sparse list, or a `null` from a JSON spec, used to be skipped
    // here and then read by the emitter, which threw an untyped TypeError.
    if (typeof remittance !== "object" || remittance === null) {
      refuseSpec(`build820: spec.remittances[${String(r)}] must be an object.`);
    }
    if (remittance.entity === undefined && remittance.individual === undefined) {
      throw new Premium820BuildError(
        PREMIUM_820_BUILD_ERROR_CODES.X12_820_BUILD_INVALID_SPEC,
        `build820: remittance at index ${String(r)} has neither an entity (ENT) nor an individual (NM1) to open its loop.`,
      );
    }
    const openItems = requireCallerArray(
      remittance.openItems,
      `build820: spec.remittances[${String(r)}].openItems`,
      refuseSpec,
    );
    if (openItems.length === 0) {
      throw new Premium820BuildError(
        PREMIUM_820_BUILD_ERROR_CODES.X12_820_BUILD_INVALID_SPEC,
        `build820: remittance at index ${String(r)} has no RMR open item.`,
      );
    }
    for (let o = 0; o < openItems.length; o += 1) {
      const item = openItems[o];
      if (typeof item !== "object" || item === null) {
        refuseSpec(
          `build820: spec.remittances[${String(r)}].openItems[${String(o)}] must be an object.`,
        );
      }
      if (item.qualifier === "" && item.referenceId === "") {
        throw new Premium820BuildError(
          PREMIUM_820_BUILD_ERROR_CODES.X12_820_BUILD_INVALID_SPEC,
          `build820: open item at remittance[${String(r)}].openItems[${String(o)}] has no identity (empty RMR-01 qualifier and RMR-02 reference id).`,
        );
      }
    }
  }
}

// ---------------------------------------------------------------------------
// Segment emitters. Each pushes spec-clean segment strings onto `body` in
// TR3 005010X218 loop order so the result round-trips through `get820Payments`.
// ---------------------------------------------------------------------------

/** Emit a Loop 1000A/1000B party (N1 + N3 + N4 + REF*). @internal */
function emitParty(
  party: Build820PartyInput,
  body: string[],
  seg: (parts: readonly string[]) => string,
  esc: (value: string) => string,
): void {
  body.push(
    seg([
      "N1",
      esc(party.entityIdentifierCode),
      esc(party.name),
      esc(party.idQualifier ?? ""),
      esc(party.idCode ?? ""),
    ]),
  );
  emitAddress(party.address, body, seg, esc);
  for (const ref of requireCallerEntries(
    party.references,
    "build820: party.references",
    refuseSpec,
  ))
    body.push(emitRef(ref, seg, esc));
}

/** Emit N3 + N4 for an address block, only the present lines / fields. @internal */
function emitAddress(
  address: Build820AddressInput | undefined,
  body: string[],
  seg: (parts: readonly string[]) => string,
  esc: (value: string) => string,
): void {
  if (address === undefined) return;
  if (address.lines.length > 0) {
    body.push(seg(["N3", ...address.lines.map(esc)]));
  }
  if (
    address.city !== undefined ||
    address.state !== undefined ||
    address.postalCode !== undefined ||
    address.countryCode !== undefined
  ) {
    body.push(
      seg([
        "N4",
        esc(address.city ?? ""),
        esc(address.state ?? ""),
        esc(address.postalCode ?? ""),
        esc(address.countryCode ?? ""),
      ]),
    );
  }
}

/**
 * Emit a Loop 2000 remittance. The ENT (if any) opens an organization
 * summary; an NM1 immediately after it (before any RMR) names the loop's
 * individual on the read side, so the NM1 MUST precede the open items. REF /
 * DTM / RMR / ADX then attach to the open loop. @internal
 */
function emitRemittance(
  remittance: Build820RemittanceInput,
  body: string[],
  seg: (parts: readonly string[]) => string,
  esc: (value: string) => string,
): void {
  if (remittance.entity !== undefined) {
    const e = remittance.entity;
    body.push(
      seg([
        "ENT",
        esc(e.assignedNumber ?? ""),
        esc(e.entityIdentifierCode ?? ""),
        esc(e.idQualifier ?? ""),
        esc(e.idCode ?? ""),
      ]),
    );
  }
  if (remittance.individual !== undefined) {
    body.push(emitPerson(remittance.individual, seg, esc));
  }
  for (const ref of requireCallerEntries(
    remittance.references,
    "build820: remittance.references",
    refuseSpec,
  ))
    body.push(emitRef(ref, seg, esc));
  for (const date of requireCallerEntries(
    remittance.dates,
    "build820: remittance.dates",
    refuseSpec,
  )) {
    body.push(seg(["DTM", esc(date.qualifier), esc(date.value)]));
  }
  for (const item of remittance.openItems) body.push(emitOpenItem(item, seg, esc));
  for (const adjustment of requireCallerEntries(
    remittance.adjustments,
    "build820: remittance.adjustments",
    refuseSpec,
  )) {
    body.push(
      seg([
        "ADX",
        escDec(adjustment.amount, esc),
        esc(adjustment.reasonCode),
        esc(adjustment.referenceQualifier ?? ""),
        esc(adjustment.referenceId ?? ""),
      ]),
    );
  }
}

/** Emit an NM1 individual (entity type qualifier `"1"`, ignored on read). @internal */
function emitPerson(
  person: Build820PersonInput,
  seg: (parts: readonly string[]) => string,
  esc: (value: string) => string,
): string {
  return seg([
    "NM1",
    esc(person.entityIdentifierCode),
    "1", // NM1-02 entity type qualifier - not read by get820Payments
    esc(person.lastName ?? ""),
    esc(person.firstName ?? ""),
    esc(person.middleName ?? ""),
    "", // NM1-06 name prefix
    esc(person.suffix ?? ""),
    esc(person.idQualifier ?? ""),
    esc(person.idCode ?? ""),
  ]);
}

/** Emit an RMR open item. RMR-05 amount due is emitted only when supplied. @internal */
function emitOpenItem(
  item: Build820OpenItemInput,
  seg: (parts: readonly string[]) => string,
  esc: (value: string) => string,
): string {
  return seg([
    "RMR",
    esc(item.qualifier),
    esc(item.referenceId),
    esc(item.paymentActionCode ?? ""),
    escDec(item.amountPaid, esc),
    item.amountDue === undefined ? "" : escDec(item.amountDue, esc),
  ]);
}

/** @internal */
function emitRef(
  ref: Build820ReferenceInput,
  seg: (parts: readonly string[]) => string,
  esc: (value: string) => string,
): string {
  return seg(["REF", esc(ref.qualifier), esc(ref.value), esc(ref.description ?? "")]);
}

// ---------------------------------------------------------------------------
// String helpers - mirror the `build835` emit primitives.
// ---------------------------------------------------------------------------

/**
 * Zero-pad a control number to `width` chars (ISA-13 / IEA-02 are always 9).
 * Throws {@link Premium820BuildError} if the value already exceeds the
 * width - a silently-truncated control number would break ISA-13↔IEA-02
 * reconciliation. @internal
 */
function padControl(value: string, width: number): string {
  if (value.length === width) return value;
  if (value.length < width) return "0".repeat(width - value.length) + value;
  throw new Premium820BuildError(
    PREMIUM_820_BUILD_ERROR_CODES.X12_820_BUILD_INVALID_SPEC,
    `build820: control number ${renderCallerValue(value)} exceeds the ${String(width)}-char spec limit.`,
  );
}

/**
 * Expand a 6-digit YYMMDD into CCYYMMDD for GS-04. Years `00` to `49` are 21st
 * century, `50` to `99` are 20th. A value already in CCYYMMDD form passes
 * through unchanged. @internal
 */
function expandYY(yymmdd: string): string {
  if (yymmdd.length !== 6) return yymmdd;
  const yy = parseInt(yymmdd.slice(0, 2), 10);
  if (Number.isNaN(yy)) return yymmdd;
  const century = yy < 50 ? "20" : "19";
  return century + yymmdd;
}
