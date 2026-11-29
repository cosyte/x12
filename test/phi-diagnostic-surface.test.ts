/**
 * PHI: no consumer-controlled input reaches a diagnostic surface.
 *
 * Driven by `assertNoDiagnosticPhiLeak` from `@cosyte/test-utils`, over the
 * slot table in `test/_helpers/phi-slots.ts`. Read that file first: the slot
 * table, not this one, is what the gate is worth.
 *
 * This file adds the four checks the shared runner cannot make:
 *
 * 1. **Registry membership.** Every message the library emits is a member of
 *    the frozen `ALL_WARNING_MESSAGES`. That survives a slot table nobody
 *    remembers to extend.
 * 2. **Elements too narrow to carry a marker.** The four delimiters, the
 *    1-and-2-character ISA elements and the TA1 disposition codes cannot hold
 *    a probe, so they are asserted directly against the diagnostic text.
 * 3. **A leak carried only as a number.** The runner matches text, so an
 *    unbounded numeric amount is outside its scope. Asserted by measurement.
 * 4. **The 834 enrollment stream**, whose reader is an `AsyncIterable` and so
 *    is unreachable from the synchronous runner.
 */

import { PHI_MARKER_UNIT, assertNoDiagnosticPhiLeak } from "@cosyte/test-utils";
import { describe, expect, it } from "vitest";

import {
  ALL_WARNING_MESSAGES,
  ATTACHMENT_275_BUILD_ERROR_CODES,
  Attachment275BuildError,
  NON_SPEC_SEGMENT_ID,
  RFAI_277_BUILD_ERROR_CODES,
  Rfai277BuildError,
  X12_WARNING_CODES,
  X12ParseError,
  attachmentAbsent,
  build275,
  build277RequestForAdditionalInformation,
  get275Attachments,
  get277RequestForAdditionalInformation,
  get834Enrollments,
  parseX12,
  rfaiHeaderAbsent,
  rfaiLevelAbsent,
  rfaiRequestAbsent,
  type Build275Input,
  type Build277RfaiInput,
  type X12ParseWarning,
  type X12WarningCode,
} from "../src/index.js";

import { buildInterchange, buildIsa } from "./_helpers/envelope.js";
import { PHI_RUNNER, PHI_SLOTS, phiParse } from "./_helpers/phi-slots.js";

const LONG_MARKER = PHI_MARKER_UNIT.repeat(64);

describe("PHI: no consumer-controlled input reaches a diagnostic surface", () => {
  /**
   * The suite-wide `testTimeout` is 10s and this one sweep is not reliably
   * inside it: every slot in the table, planted at several marker lengths,
   * each a full parse of a golden interchange. The count that used to be
   * quoted here is deliberately gone - it drifted the first time a slot was
   * added, and the cost is a property of the table's size, not of any one
   * number for it. The ceiling is set here rather than by
   * raising the global timeout, so a slot table that starts genuinely hanging
   * still fails somewhere, and so no other suite silently gets a longer leash.
   *
   * WHAT IT COSTS VARIES WITH THE BOX BY SEVERAL TIMES OVER, WHICH IS THE WHOLE
   * REASON THE CEILING IS GENEROUS AND LOCAL. This comment carried "~15s in this
   * repo's `test:coverage` run" and that figure did NOT reproduce on re-measurement
   * (2026-08-03, `PARSER-TESTTIMEOUT-ASSERTS-AN-IDLE-BOX`). On a 12-CPU cgroup quota
   * with `availableParallelism()` 12 and other workers running, the same test under
   * `pnpm test:coverage` measured **2.7s to 3.5s** across four interleaved runs, and
   * **7.6s** under heavier load on the same box. The old figure is left quoted rather
   * than deleted because the spread is the point: do not treat any of these as the
   * cost, and do not shrink this ceiling toward whichever one your box produced.
   * `vitest.config.ts` carries the full profile and the reasoning.
   */
  it("holds for every consumer-controlled slot in the X12 envelope and body", () => {
    assertNoDiagnosticPhiLeak({ ...PHI_RUNNER, slots: PHI_SLOTS });
  }, 120_000);

  it("emits only messages that are members of the frozen registry", () => {
    const seen = new Set<string>();
    for (const slot of PHI_SLOTS) {
      for (const marker of [PHI_MARKER_UNIT, PHI_MARKER_UNIT.repeat(3)]) {
        let diagnostics;
        try {
          diagnostics = phiParse(slot.plant(marker)).diagnostics;
        } catch {
          continue; // a Tier-3 fatal carries no warnings; the runner sweeps it
        }
        for (const w of diagnostics) {
          seen.add(w.code);
          expect(
            ALL_WARNING_MESSAGES.has(w.message),
            `${slot.name} produced a ${w.code} message outside the registry: ${w.message}`,
          ).toBe(true);
        }
      }
    }
    // Guard against the corpus going quiet: the assertion above means nothing
    // if the slot table stops producing warnings. The property, which is
    // what to re-derive rather than the pair of counts that used to be
    // quoted here and had gone stale by two registry additions: the table
    // exercises every registered code but ONE, and the floor is set under
    // that rather than at a number a halved corpus would still clear. The one
    // code no synchronous slot reaches is `X12_834_UNKNOWN_MAINTENANCE_TYPE`,
    // which is emitted per member by the `AsyncIterable` enrollment reader and
    // is covered by the 834 stream test at the end of this file instead.
    expect(seen.size).toBeGreaterThanOrEqual(20);
  });
});

describe("PHI: slots too narrow to carry a marker", () => {
  /**
   * The four delimiters are one byte each, so no probe fits and the shared
   * runner cannot cover them. They are still sender-controlled, and
   * `detectDelimiters` used to echo the detected element separator into the
   * `X12_INVALID_DELIMITERS` message. Constructed positive control: the
   * chosen bytes are ones that would be unmistakable in the output.
   */
  it("never echoes a detected delimiter byte into a fatal message", () => {
    // `%` element separator, `@` repetition, `;` component, `!` terminator:
    // all valid delimiter bytes, none of which appear in a spec-clean ISA.
    const isa = buildIsa({ element: "%", repetition: "@", component: ";", segment: "!" });
    // Break the fixed ISA element layout at byte 100 so the layout check fires.
    const broken = `${isa.slice(0, 99)}#${isa.slice(100)}`;
    let thrown: unknown;
    try {
      parseX12(broken);
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(X12ParseError);
    const err = thrown as X12ParseError;
    expect(err.code).toBe("X12_INVALID_DELIMITERS");
    for (const byte of ["%", "@", ";", "!"]) {
      expect(err.message).not.toContain(byte);
    }
    // Positive control: the assertion above is only meaningful if a message
    // that DID echo the separator would have failed it.
    expect(`Element separator "%" was detected`).toContain("%");
  });

  /**
   * ISA-01/03/05/07 are two bytes and ISA-11/14/15/16 are one, all below the
   * runner's four-byte match floor. None of them reaches a factory that takes
   * a value, and after this change no factory takes one at all, so the
   * standing assertion is registry membership on whatever they produce.
   */
  it("keeps every message registry-bound when the narrow ISA elements are hostile", () => {
    const raw = buildInterchange({ senderQual: "%%", receiverQual: "@@", usageIndicator: "#" });
    for (const w of phiParse(raw).diagnostics) {
      expect(ALL_WARNING_MESSAGES.has(w.message)).toBe(true);
    }
  });
});

describe("PHI: leaks the text sweep cannot see", () => {
  /**
   * The runner matches text, so a diagnostic that grew because it rendered an
   * unbounded **number** is invisible to it. An EDI monetary amount is a
   * consumer-controlled element like any other, and the 835 balance warning
   * used to render three of them. Measured, not asserted by inspection.
   */
  it("bounds the 835 balance-mismatch message against a 100,000-digit amount", () => {
    const huge = "9".repeat(100_000);
    const raw = buildInterchange({
      functionalIdCode: "HP",
      transactionSetId: "835",
      versionRelease: "005010X221A1",
      transactionBody: [
        "BPR*I*1.00*C*ACH*CCP*01*111111111*DA*222222222*1512345678**01*111111111*DA*222222222*20260601",
        "TRN*1*0012345*1512345678",
        "N1*PR*SYNTHETIC PAYER",
        "N1*PE*SYNTHETIC PAYEE",
        "LX*1",
        `CLP*SYNTHACCT1*1*${huge}*1.00*0.00*MC*SYNTHCLAIM1*11*1`,
      ],
    });
    const balance = phiParse(raw).diagnostics.filter(
      (w) => w.code === X12_WARNING_CODES.X12_835_REMIT_BALANCE_MISMATCH,
    );
    expect(balance.length).toBeGreaterThanOrEqual(1);
    for (const w of balance) {
      // The registry entry is a few hundred bytes. Anything approaching the
      // planted amount's length means an amount was rendered into it.
      expect(w.message.length).toBeLessThan(1_000);
      expect(w.message).not.toContain("999999");
    }
  });

  /**
   * The same measurement one layer out. `X12Segment.id` is the library's own
   * structural identifier, and an unbounded one re-creates the leak on the
   * model rather than in the message: `@cosyte/hl7` bounded its messages and
   * `@cosyte/deid` still leaked, because `segment.type` stayed unbounded and
   * `deid` interpolated it to build a manifest locus.
   */
  it("bounds the derived segment id against a 100,000-byte segment name", () => {
    const huge = "Z".repeat(100_000);
    const raw = buildInterchange({ transactionBody: [`${huge}*STRAY`] });
    const segments = parseX12(raw).groups[0]?.transactions[0]?.segments ?? [];
    const planted = segments.find((s) => s.raw.startsWith(huge));
    expect(planted).toBeDefined();
    expect(planted?.id).toBe(NON_SPEC_SEGMENT_ID);
    // The bytes are not lost: `raw` and `elements` stay verbatim so round-trip
    // remains byte-exact. Only the derived locator is bounded.
    expect(planted?.elements[0]).toBe(huge);
  });
});

describe("PHI: the 834 enrollment stream", () => {
  /**
   * `get834Enrollments` is an `AsyncIterable`, so the synchronous runner
   * cannot reach it, and INS-03 / HD-01 (the 834's safety-critical
   * maintenance type) are only decoded there. Same probe, driven by hand.
   */
  const enrollment = (ins03: string, hd01: string): string =>
    buildInterchange({
      functionalIdCode: "BE",
      transactionSetId: "834",
      versionRelease: "005010X220A1",
      transactionBody: [
        "BGN*00*SYNTHENR1*20260601*1200****2",
        "N1*P5*SYNTHETIC SPONSOR*FI*000000000",
        "N1*IN*SYNTHETIC PAYER*FI*000000001",
        `INS*Y*18*${ins03}*EC*A***FT`,
        "REF*0F*SYNTHMBR1",
        "NM1*IL*1*SYNTHLAST*SYNTHFIRST****MI*SYNTHMBR1",
        "DMG*D8*19800101*F",
        `HD*${hd01}**HLT*SYNTHETIC PLAN*FAM`,
        "DTP*348*D8*20260101",
      ],
    });

  const drain = async (raw: string): Promise<readonly string[]> => {
    const ix = parseX12(raw);
    const tx = ix.groups[0]?.transactions[0];
    if (tx === undefined) throw new Error("fixture produced no transaction set");
    const messages: string[] = [];
    let codes = 0;
    for await (const member of get834Enrollments(ix.delimiters, tx)) {
      for (const w of member.warnings) {
        messages.push(w.message);
        if (w.code === X12_WARNING_CODES.X12_834_UNKNOWN_MAINTENANCE_TYPE) codes += 1;
      }
    }
    expect(codes).toBeGreaterThanOrEqual(1);
    return messages;
  };

  it("puts neither INS-03 nor HD-01 on a diagnostic surface", async () => {
    for (const raw of [
      enrollment(PHI_MARKER_UNIT, "021"),
      enrollment(LONG_MARKER, "021"),
      enrollment("021", PHI_MARKER_UNIT),
      enrollment("021", LONG_MARKER),
    ]) {
      for (const message of await drain(raw)) {
        expect(message.toLowerCase()).not.toContain(PHI_MARKER_UNIT.slice(0, 4).toLowerCase());
        expect(ALL_WARNING_MESSAGES.has(message)).toBe(true);
      }
    }
  });
});

describe("PHI: binary segment framing (AC-8)", () => {
  /**
   * Every binary framing code, each driven with a marker planted in the
   * length element (BDS-02 / BIN-01) or the data element (BDS-03 / BIN-02).
   * The slot table carries the four slots; this adds the two codes no slot
   * reaches (a truncated span and a non-octet character) and the strict-mode
   * `snippet`, which the shared runner does not read.
   */
  const binary = (layout: "BDS" | "BIN", length: string, data: string): string =>
    buildInterchange({
      functionalIdCode: "PI",
      transactionSetId: "275",
      versionRelease: "005010X210",
      transactionBody: [`${layout === "BDS" ? "BDS*B64" : "BIN"}*${length}*${data}`],
    });

  const windows = (marker: string): string[] =>
    Array.from({ length: marker.length - 3 }, (_, i) => marker.slice(i, i + 4).toLowerCase());

  const cases = (layout: "BDS" | "BIN", m: string): readonly [string, string][] => [
    [X12_WARNING_CODES.X12_BINARY_LENGTH_INVALID, binary(layout, m, "DATA")],
    [X12_WARNING_CODES.X12_BINARY_LENGTH_MISMATCH, binary(layout, "4", m)],
    [X12_WARNING_CODES.X12_BINARY_DATA_TRUNCATED, binary(layout, "999999", m)],
    [
      X12_WARNING_CODES.X12_BINARY_LENGTH_UNVERIFIABLE,
      binary(layout, String(m.length + 1), `€${m}`),
    ],
  ];

  for (const layout of ["BDS", "BIN"] as const) {
    it(`AC-8: every ${layout} framing warning is registry-built, echoes no marker, and strict mode carries no snippet`, () => {
      for (const marker of [PHI_MARKER_UNIT, LONG_MARKER]) {
        for (const [code, raw] of cases(layout, marker)) {
          const raised = parseX12(raw).warnings.filter((w) => w.code === code);
          expect(raised.length, `${layout} ${code}`).toBeGreaterThanOrEqual(1);
          for (const w of raised) {
            expect(ALL_WARNING_MESSAGES.has(w.message)).toBe(true);
            for (const window of windows(PHI_MARKER_UNIT)) {
              expect(w.message.toLowerCase()).not.toContain(window);
            }
          }

          let thrown: unknown;
          try {
            parseX12(raw, { strict: true });
          } catch (err) {
            thrown = err;
          }
          expect(thrown).toBeInstanceOf(X12ParseError);
          const err = thrown as X12ParseError;
          expect(err.code).toBe(code);
          expect(err.snippet).toBe("");
          for (const window of windows(PHI_MARKER_UNIT)) {
            expect(err.message.toLowerCase()).not.toContain(window);
          }
        }
      }
    });
  }
});

describe("PHI: the claims attachments readers and builders (AC-11)", () => {
  /**
   * Every four-character window of the shared marker, lower-cased, so a
   * partial or re-cased echo is caught as well as a whole one.
   */
  const WINDOWS: readonly string[] = Array.from({ length: PHI_MARKER_UNIT.length - 3 }, (_, i) =>
    PHI_MARKER_UNIT.slice(i, i + 4).toLowerCase(),
  );
  const M = PHI_MARKER_UNIT;

  /** Every string anywhere on `value`, so a leak through any field is caught. */
  function strings(value: unknown): readonly string[] {
    if (typeof value === "string") return [value];
    if (typeof value !== "object" || value === null) return [];
    return Object.values(value).flatMap(strings);
  }

  function carriesNoMarker(text: string, where: string): void {
    for (const window of WINDOWS) expect(text.toLowerCase(), where).not.toContain(window);
  }

  const ADDED: readonly X12WarningCode[] = [
    X12_WARNING_CODES.X12_277_RFAI_HEADER_ABSENT,
    X12_WARNING_CODES.X12_277_RFAI_LEVEL_ABSENT,
    X12_WARNING_CODES.X12_277_RFAI_REQUEST_ABSENT,
    X12_WARNING_CODES.X12_275_ATTACHMENT_ABSENT,
  ];

  it("AC-11: registers each new warning code and sweeps each through the slot table", () => {
    const at = { segmentIndex: 0, transactionIndex: 0 };
    const built = [rfaiHeaderAbsent, rfaiLevelAbsent, rfaiRequestAbsent, attachmentAbsent].map(
      (f) => f(at),
    );
    expect(built.map((w) => w.code)).toEqual(ADDED);
    for (const warning of built) {
      expect(Object.values(X12_WARNING_CODES)).toContain(warning.code);
      expect(ALL_WARNING_MESSAGES.has(warning.message)).toBe(true);
    }
    for (const code of ADDED) {
      expect(
        PHI_SLOTS.some((slot) => slot.expectCode === code),
        `${code} has no slot in test/_helpers/phi-slots.ts`,
      ).toBe(true);
    }
  });

  /** A 275 or 277 interchange declaring its 006020 guide in GS-08, body as given. */
  const doc = (set: "275" | "277", body: readonly string[]): string =>
    buildInterchange({
      functionalIdCode: set === "275" ? "PI" : "HN",
      transactionSetId: set,
      versionRelease: set === "275" ? "006020X314" : "006020X313",
      transactionBody: body,
    });

  function readerWarnings(raw: string): readonly X12ParseWarning[] {
    const ix = parseX12(raw);
    const tx = ix.groups[0]?.transactions[0];
    if (tx === undefined) throw new Error("the fixture framed no transaction set");
    return [
      ...(get275Attachments(ix.delimiters, tx)?.warnings ?? []),
      ...(get277RequestForAdditionalInformation(ix.delimiters, tx)?.warnings ?? []),
    ];
  }

  it("AC-11: no warning either new reader raises carries an attachment octet or any document value", () => {
    const heading275 = [`BGN*02*${M}*20260601`, `NM1*QC*1*${M}*${M}****MI*${M}`];
    const line275 = ["LX*1", `TRN*2*${M}`, `STC*R0:${M}::LOI`, `REF*1K*${M}`];
    const documents: readonly string[] = [
      // A 275 whose every framing warning is driven with the marker in the data.
      doc("275", [...heading275, ...line275, `BDS*B64*4*${M}`, "REF*ZZ*AFTER"]),
      doc("275", [...heading275, ...line275, `BDS*${M}*${M}*${M}`]),
      doc("275", [...heading275, ...line275, `BDS*B64*${String(M.length + 1)}*€${M}`]),
      doc("275", [...heading275, ...line275, `BDS*B64*${String(M.length)}*${M}`, `BIN*4*${M}`]),
      doc("275", [...heading275, ...line275, `BDS*B64*999999*${M}`]),
      // A 275 with no BDS at all.
      doc("275", [...heading275, ...line275]),
      // A 277 request: unknown codes, an undecodable amount, and each absence.
      doc("277", [
        `BHT*0010*08*${M}`,
        `HL*1**${M}*0`,
        `NM1*QC*1*${M}*${M}****MI*${M}`,
        `TRN*1*${M}`,
        `STC*${M}:${M}*20260601*WQ*${M}`,
        `STC*R0:${M}::${M}`,
        `REF*1K*${M}`,
        `DTP*472*D8*${M}`,
        `AMT*T3*${M}`,
        `QTY*90*${M}`,
        `SVC*HC:${M}*${M}`,
      ]),
      doc("277", ["HL*1**22*0", `TRN*1*${M}`]),
      doc("277", [`BHT*0010*08*${M}`]),
      doc("277", [`BHT*0010*08*${M}`, "HL*1**22*0", `NM1*QC*1*${M}`]),
    ];
    const seen = new Set<string>();
    for (const raw of documents) {
      for (const warning of readerWarnings(raw)) {
        seen.add(warning.code);
        expect(ALL_WARNING_MESSAGES.has(warning.message), warning.code).toBe(true);
        for (const text of strings(warning)) carriesNoMarker(text, warning.code);
      }
    }
    // Non-vacuity: every code these readers can raise was raised above.
    for (const code of [
      ...ADDED,
      X12_WARNING_CODES.X12_BINARY_DATA_TRUNCATED,
      X12_WARNING_CODES.X12_BINARY_LENGTH_INVALID,
      X12_WARNING_CODES.X12_BINARY_LENGTH_MISMATCH,
      X12_WARNING_CODES.X12_BINARY_LENGTH_UNVERIFIABLE,
      X12_WARNING_CODES.X12_UNKNOWN_CLAIM_STATUS_CATEGORY,
      X12_WARNING_CODES.X12_UNKNOWN_CLAIM_STATUS,
      X12_WARNING_CODES.X12_UNPARSEABLE_DECIMAL,
    ]) {
      expect(seen, code).toContain(code);
    }
  });

  const ENVELOPE = {
    senderId: "SENDER",
    receiverId: "RECEIVER",
    interchangeDate: "260601",
    interchangeTime: "1200",
    interchangeControlNumber: "000000001",
    groupControlNumber: "1",
    transactionSetControlNumber: "0001",
  } as const;

  /** A JS or JSON caller who defeated their own type checker. */
  const asJsCaller = <T>(value: unknown): T => value as T;

  /** A request carrying the marker in every string it has. */
  const MARKED_REQUEST = {
    trace: { traceTypeCode: "1", referenceId: M, originatingCompanyId: M },
    statuses: [
      { codes: [{ categoryCode: "R0", statusCode: M, codeListQualifier: "LOI" }], message: M },
    ],
    references: [{ qualifier: "1K", value: M }],
    dates: [{ qualifier: "472", formatQualifier: "D8", value: M }],
  };
  const MARKED_LEVEL = {
    levelCode: "22",
    entities: [
      {
        entityIdentifierCode: "QC",
        entityTypeQualifier: "1",
        lastOrOrganizationName: M,
        idCode: M,
      },
    ],
  };
  const RFAI: Build277RfaiInput = {
    envelope: ENVELOPE,
    header: { hierarchicalStructureCode: "0010", transactionSetPurposeCode: "08", referenceId: M },
    levels: [{ ...MARKED_LEVEL, requests: [MARKED_REQUEST] }],
  };
  const withRequest = (request: unknown): Build277RfaiInput => ({
    ...RFAI,
    levels: [{ ...MARKED_LEVEL, requests: [asJsCaller(request)] }],
  });

  const RFAI_REFUSALS: readonly (readonly [string, Build277RfaiInput, string])[] = [
    ["no level", { ...RFAI, levels: [] }, RFAI_277_BUILD_ERROR_CODES.X12_277_RFAI_BUILD_NO_LEVEL],
    [
      "no request",
      { ...RFAI, levels: [MARKED_LEVEL] },
      RFAI_277_BUILD_ERROR_CODES.X12_277_RFAI_BUILD_NO_REQUEST,
    ],
    [
      "no trace",
      withRequest({ ...MARKED_REQUEST, trace: undefined }),
      RFAI_277_BUILD_ERROR_CODES.X12_277_RFAI_BUILD_NO_TRACE,
    ],
    [
      "an empty C043-01 beside a marked C043-02",
      withRequest({
        ...MARKED_REQUEST,
        statuses: [{ codes: [{ categoryCode: "", statusCode: M }] }],
      }),
      RFAI_277_BUILD_ERROR_CODES.X12_277_RFAI_BUILD_STATUS_CODE_EMPTY,
    ],
    [
      "an empty C043-02 beside a marked C043-01",
      withRequest({
        ...MARKED_REQUEST,
        statuses: [{ codes: [{ categoryCode: M, statusCode: "" }] }],
      }),
      RFAI_277_BUILD_ERROR_CODES.X12_277_RFAI_BUILD_STATUS_CODE_EMPTY,
    ],
    [
      "a service line with no SVC",
      withRequest({
        ...MARKED_REQUEST,
        serviceLines: [{ references: [{ qualifier: "FJ", value: M }] }],
      }),
      RFAI_277_BUILD_ERROR_CODES.X12_277_RFAI_BUILD_NO_SERVICE,
    ],
    [
      "a member id sent as a number",
      withRequest({ ...MARKED_REQUEST, trace: { traceTypeCode: "1", referenceId: 900412345678 } }),
      RFAI_277_BUILD_ERROR_CODES.X12_277_RFAI_BUILD_INVALID_SPEC,
    ],
    [
      "an over-long interchange control number",
      { ...RFAI, envelope: { ...ENVELOPE, interchangeControlNumber: `${M}${M}` } },
      RFAI_277_BUILD_ERROR_CODES.X12_277_RFAI_BUILD_INVALID_SPEC,
    ],
  ];
  for (const [name, spec, code] of RFAI_REFUSALS) {
    it(`AC-11: build277RequestForAdditionalInformation refuses ${name} and echoes nothing`, () => {
      let thrown: unknown;
      try {
        build277RequestForAdditionalInformation(spec);
      } catch (err) {
        thrown = err;
      }
      expect(thrown).toBeInstanceOf(Rfai277BuildError);
      const err = thrown as Rfai277BuildError;
      expect(err.code).toBe(code);
      carriesNoMarker(err.message, name);
      expect(err.message).not.toContain("900412345678");
      expect(err.message).not.toContain("412345");
    });
  }

  /** The data of every attachment below: a marker, so a leak of one octet run is visible. */
  const DATA = `${M}${M}`;
  const SPEC_275: Build275Input = {
    envelope: ENVELOPE,
    beginning: { transactionSetPurposeCode: "02", referenceId: M },
    entities: [{ entityIdentifierCode: "QC", entityTypeQualifier: "1", lastOrOrganizationName: M }],
    lines: [
      {
        trace: { traceTypeCode: "2", referenceId: M },
        references: [{ qualifier: "1K", value: M }],
        attachments: [{ filterCode: "B64", data: DATA }],
      },
    ],
  };
  const withAttachment = (attachment: unknown): Build275Input => ({
    ...SPEC_275,
    lines: [
      { trace: { traceTypeCode: "2", referenceId: M }, attachments: [asJsCaller(attachment)] },
    ],
  });

  const REFUSALS_275: readonly (readonly [string, Build275Input, string])[] = [
    [
      "no attachment",
      { ...SPEC_275, lines: [{ trace: { traceTypeCode: "2", referenceId: M } }] },
      ATTACHMENT_275_BUILD_ERROR_CODES.X12_275_BUILD_NO_ATTACHMENT,
    ],
    [
      "empty data",
      withAttachment({ filterCode: "B64", data: "" }),
      ATTACHMENT_275_BUILD_ERROR_CODES.X12_275_BUILD_EMPTY_DATA,
    ],
    [
      "a filter code of the wrong length",
      withAttachment({ filterCode: M, data: DATA }),
      ATTACHMENT_275_BUILD_ERROR_CODES.X12_275_BUILD_FILTER_CODE_INVALID,
    ],
    [
      "data holding a character above U+00FF",
      withAttachment({ filterCode: "B64", data: `${DATA}€${DATA}` }),
      ATTACHMENT_275_BUILD_ERROR_CODES.X12_275_BUILD_DATA_NOT_OCTETS,
    ],
    [
      "data that is neither a string nor a Uint8Array",
      withAttachment({ filterCode: "B64", data: 900412345678 }),
      ATTACHMENT_275_BUILD_ERROR_CODES.X12_275_BUILD_INVALID_SPEC,
    ],
    [
      "an over-long interchange control number",
      { ...SPEC_275, envelope: { ...ENVELOPE, interchangeControlNumber: DATA } },
      ATTACHMENT_275_BUILD_ERROR_CODES.X12_275_BUILD_INVALID_SPEC,
    ],
  ];
  for (const [name, spec, code] of REFUSALS_275) {
    it(`AC-11: build275 refuses ${name} and carries no attachment octet or document value`, () => {
      let thrown: unknown;
      try {
        build275(spec);
      } catch (err) {
        thrown = err;
      }
      expect(thrown).toBeInstanceOf(Attachment275BuildError);
      const err = thrown as Attachment275BuildError;
      expect(err.code).toBe(code);
      carriesNoMarker(err.message, name);
      expect(err.message).not.toContain("412345");
    });
  }
});
