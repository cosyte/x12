/**
 * Unit tests for the 005010X220A1 834 emit surface - `build834`. Covers:
 *
 * - Happy path: an enrollment round-trips through `get834Header` +
 *   `get834Enrollments` (an `AsyncIterable`, driven with `for await`)
 *   field-for-field with zero warnings - BGN header, sponsor (`N1*P5`) +
 *   payer (`N1*IN`), and per-member INS + NM1/DMG/N3/N4 + REF + DTP + COB +
 *   Loop 2300 HD/DTP/AMT.
 * - Maintenance-type fidelity (the 834's safety primitive): INS-03 and
 *   HD-01 are emitted VERBATIM and round-trip byte-for-byte, with the
 *   bundled description looked up by the reader.
 * - Maintenance refusals: an unknown INS-03 / HD-01 code →
 *   `X12_834_BUILD_UNKNOWN_MAINTENANCE_TYPE`; an empty INS-03 / no member /
 *   an over-long control number → `X12_834_BUILD_INVALID_SPEC`.
 * - Envelope identity: GS-01 `BE`, ST-01 `834`, ST-03 `005010X220A1`.
 * - Pure-function discipline: returns a frozen interchange.
 * - PHI safety: a thrown error's message carries indices / counts (and the
 *   non-PHI maintenance control code) only - no member id / name.
 */
/* eslint-disable no-sparse-arrays -- a hole in a caller's list is the input several tests here drive */

import { describe, expect, it } from "vitest";

import {
  BUILD_REFUSAL_VALUE_MAX_RENDERED,
  build834,
  ENROLLMENT_834_BUILD_ERROR_CODES,
  Enrollment834BuildError,
  get834Enrollments,
  get834Header,
  X12Decimal,
  type Build834Input,
  type X12Enrollment,
  type X12Interchange,
} from "../src/index.js";

function dec(value: string): X12Decimal {
  const d = X12Decimal.fromString(value);
  if (d === undefined) throw new Error(`bad test decimal: ${value}`);
  return d;
}

async function membersOf(ix: X12Interchange): Promise<X12Enrollment[]> {
  const tx = ix.groups[0]?.transactions[0];
  if (tx === undefined) throw new Error("built interchange has no transaction");
  const out: X12Enrollment[] = [];
  for await (const member of get834Enrollments(ix.delimiters, tx)) out.push(member);
  return out;
}

const ENVELOPE = {
  senderId: "EMPLOYERCO",
  receiverId: "MEDPAY",
  interchangeDate: "260601",
  interchangeTime: "1200",
  interchangeControlNumber: "000000001",
  groupControlNumber: "1",
  transactionSetControlNumber: "0001",
} as const;

// A canonical enrollment file: original full file, one subscriber addition
// with a health coverage, one dependent termination.
const CANONICAL_SPEC: Build834Input = {
  envelope: ENVELOPE,
  header: {
    transactionSetPurposeCode: "00",
    referenceId: "FILE-202606",
    date: "20260601",
    time: "1200",
    actionCode: "2",
    sponsor: {
      entityIdentifierCode: "P5",
      name: "EMPLOYER CO",
      idQualifier: "FI",
      idCode: "FEIN123",
    },
    payer: {
      entityIdentifierCode: "IN",
      name: "MEDPAY INSURANCE",
      idQualifier: "FI",
      idCode: "FEIN999",
    },
    references: [{ qualifier: "38", value: "MASTER-POL-1" }],
    dates: [{ qualifier: "007", value: "20260601" }],
  },
  members: [
    {
      subscriberIndicator: "Y",
      relationshipCode: "18",
      maintenanceTypeCode: "021",
      maintenanceReasonCode: "AI",
      benefitStatusCode: "A",
      employmentStatusCode: "FT",
      member: {
        lastName: "DOE",
        firstName: "JANE",
        middleName: "Q",
        idQualifier: "34",
        idCode: "MBR0001",
        dateOfBirth: "19850515",
        genderCode: "F",
        address: { lines: ["100 MAIN ST"], city: "COLUMBUS", state: "OH", postalCode: "43004" },
      },
      references: [{ qualifier: "0F", value: "MBR0001" }],
      dates: [{ qualifier: "356", value: "20260101" }],
      coordinationOfBenefits: [
        { payerResponsibility: "S", referenceId: "OTHERGRP-1", coordinationOfBenefitsCode: "1" },
      ],
      healthCoverages: [
        {
          maintenanceTypeCode: "021",
          insuranceLineCode: "HLT",
          planCoverageDescription: "GOLD PPO",
          coverageLevelCode: "FAM",
          dates: [{ qualifier: "348", value: "20260101" }],
          amounts: [{ qualifier: "P3", amount: dec("125.00") }],
        },
      ],
    },
    {
      subscriberIndicator: "N",
      relationshipCode: "19",
      maintenanceTypeCode: "024",
      member: { lastName: "DOE", firstName: "JIMMY", idQualifier: "34", idCode: "MBR0001-01" },
      dates: [{ qualifier: "357", value: "20260531" }],
    },
  ],
};

describe("build834 - envelope identity", () => {
  it("emits GS-01 BE, ST-01 834, ST-03 005010X220A1", () => {
    const ix = build834(CANONICAL_SPEC);
    expect(ix.groups).toHaveLength(1);
    expect(ix.groups[0]?.gs.elements[1]).toBe("BE");
    const tx = ix.groups[0]?.transactions[0];
    expect(tx?.st.elements[1]).toBe("834");
    expect(tx?.st.elements[3]).toBe("005010X220A1");
  });

  it("returns a frozen interchange with no parse warnings", () => {
    const ix = build834(CANONICAL_SPEC);
    expect(Object.isFrozen(ix)).toBe(true);
    expect(ix.warnings).toHaveLength(0);
  });
});

describe("build834 → get834Header round-trip", () => {
  it("reproduces the BGN header and sponsor / payer parties", () => {
    const ix = build834(CANONICAL_SPEC);
    const tx = ix.groups[0]?.transactions[0];
    const header = tx === undefined ? undefined : get834Header(ix.delimiters, tx);
    expect(header?.transactionSetPurposeCode).toBe("00");
    expect(header?.referenceId).toBe("FILE-202606");
    expect(header?.date).toBe("20260601");
    expect(header?.time).toBe("1200");
    expect(header?.actionCode).toBe("2");
    expect(header?.sponsor?.name).toBe("EMPLOYER CO");
    expect(header?.sponsor?.idCode).toBe("FEIN123");
    expect(header?.payer?.name).toBe("MEDPAY INSURANCE");
    expect(header?.references[0]?.value).toBe("MASTER-POL-1");
    expect(header?.dates[0]?.qualifier).toBe("007");
  });
});

describe("build834 → get834Enrollments round-trip", () => {
  it("streams one member per INS loop with member identity and coverage", async () => {
    const members = await membersOf(build834(CANONICAL_SPEC));
    expect(members).toHaveLength(2);

    const subscriber = members[0];
    expect(subscriber?.subscriberIndicator).toBe("Y");
    expect(subscriber?.relationshipCode).toBe("18");
    expect(subscriber?.maintenanceTypeCode).toBe("021");
    expect(subscriber?.maintenanceTypeDescription).toBeUndefined();
    expect(subscriber?.benefitStatusCode).toBe("A");
    expect(subscriber?.employmentStatusCode).toBe("FT");
    expect(subscriber?.member?.lastName).toBe("DOE");
    expect(subscriber?.member?.firstName).toBe("JANE");
    expect(subscriber?.member?.idCode).toBe("MBR0001");
    expect(subscriber?.member?.dateOfBirth).toBe("19850515");
    expect(subscriber?.member?.genderCode).toBe("F");
    expect(subscriber?.member?.address?.lines).toEqual(["100 MAIN ST"]);
    expect(subscriber?.member?.address?.city).toBe("COLUMBUS");
    // Member DTPs must precede the first HD so they bind to the member.
    expect(subscriber?.references[0]?.value).toBe("MBR0001");
    expect(subscriber?.dates[0]?.qualifier).toBe("356");
    expect(subscriber?.dates[0]?.value).toBe("20260101");
    expect(subscriber?.coordinationOfBenefits[0]?.payerResponsibility).toBe("S");

    expect(subscriber?.healthCoverages).toHaveLength(1);
    const coverage = subscriber?.healthCoverages[0];
    expect(coverage?.maintenanceTypeCode).toBe("021");
    expect(coverage?.insuranceLineCode).toBe("HLT");
    expect(coverage?.planCoverageDescription).toBe("GOLD PPO");
    expect(coverage?.coverageLevelCode).toBe("FAM");
    expect(coverage?.dates[0]?.qualifier).toBe("348");
    expect(coverage?.amounts[0]?.qualifier).toBe("P3");
    expect(coverage?.amounts[0]?.amount.toString()).toBe("125.00");

    expect(subscriber?.warnings).toHaveLength(0);
  });

  it("preserves the dependent termination's maintenance type verbatim", async () => {
    const members = await membersOf(build834(CANONICAL_SPEC));
    const dependent = members[1];
    expect(dependent?.subscriberIndicator).toBe("N");
    expect(dependent?.maintenanceTypeCode).toBe("024");
    expect(dependent?.maintenanceTypeDescription).toBeUndefined();
    expect(dependent?.member?.firstName).toBe("JIMMY");
    expect(dependent?.dates[0]?.qualifier).toBe("357");
    expect(dependent?.warnings).toHaveLength(0);
  });
});

describe("build834 - maintenance-type refusals", () => {
  it("refuses an unknown INS-03 maintenance type code", () => {
    const spec: Build834Input = {
      ...CANONICAL_SPEC,
      members: [{ maintenanceTypeCode: "999", member: { lastName: "DOE" } }],
    };
    expect(() => build834(spec)).toThrow(Enrollment834BuildError);
    try {
      build834(spec);
    } catch (err) {
      expect((err as Enrollment834BuildError).code).toBe(
        ENROLLMENT_834_BUILD_ERROR_CODES.X12_834_BUILD_UNKNOWN_MAINTENANCE_TYPE,
      );
    }
  });

  it("refuses an unknown HD-01 coverage maintenance type code", () => {
    const spec: Build834Input = {
      ...CANONICAL_SPEC,
      members: [
        {
          maintenanceTypeCode: "021",
          member: { lastName: "DOE" },
          healthCoverages: [{ maintenanceTypeCode: "999", insuranceLineCode: "HLT" }],
        },
      ],
    };
    expect(() => build834(spec)).toThrow(Enrollment834BuildError);
    try {
      build834(spec);
    } catch (err) {
      expect((err as Enrollment834BuildError).code).toBe(
        ENROLLMENT_834_BUILD_ERROR_CODES.X12_834_BUILD_UNKNOWN_MAINTENANCE_TYPE,
      );
    }
  });

  it("refuses an empty (required) INS-03 maintenance type code", () => {
    const spec: Build834Input = {
      ...CANONICAL_SPEC,
      members: [{ maintenanceTypeCode: "", member: { lastName: "DOE" } }],
    };
    expect(() => build834(spec)).toThrow(Enrollment834BuildError);
    try {
      build834(spec);
    } catch (err) {
      expect((err as Enrollment834BuildError).code).toBe(
        ENROLLMENT_834_BUILD_ERROR_CODES.X12_834_BUILD_INVALID_SPEC,
      );
    }
  });

  it("refuses a spec with no member loop", () => {
    const spec: Build834Input = { ...CANONICAL_SPEC, members: [] };
    expect(() => build834(spec)).toThrow(Enrollment834BuildError);
  });

  it("refuses an over-long interchange control number", () => {
    const spec: Build834Input = {
      ...CANONICAL_SPEC,
      envelope: { ...ENVELOPE, interchangeControlNumber: "0000000001" },
    };
    expect(() => build834(spec)).toThrow(Enrollment834BuildError);
  });

  // #51. The branch fires BECAUSE the value is over-long, so
  // this site echoed the whole thing: measured at 120,066 bytes on the base
  // commit. Every caller value now goes through `renderCallerValue`, whose
  // rendered fragment is capped at BUILD_REFUSAL_VALUE_MAX_RENDERED; 500
  // leaves room for the site's own fixed template text and nothing else.
  it("names no part of a 120,000-character control number in its refusal", () => {
    const huge = "9".repeat(120_000);
    try {
      build834({ ...CANONICAL_SPEC, envelope: { ...ENVELOPE, interchangeControlNumber: huge } });
      throw new Error("expected build834 to refuse an over-long control number");
    } catch (err) {
      expect(err).toBeInstanceOf(Enrollment834BuildError);
      const { message } = err as Error;
      expect(message).not.toContain(huge);
      expect(message).not.toMatch(/characters\)|9{5}/u);
      expect(message).toContain("control number exceeds the 9-char spec limit.");
      expect(message.length).toBeLessThan(500);
      expect(message.length).toBeLessThan(BUILD_REFUSAL_VALUE_MAX_RENDERED + 500);
    }
  });
});

describe("build834 - PHI safety", () => {
  it("an unknown-maintenance error names neither the code nor the member id / name", () => {
    const spec: Build834Input = {
      ...CANONICAL_SPEC,
      members: [
        { maintenanceTypeCode: "999", member: { lastName: "SECRETNAME", idCode: "MBR-SECRET" } },
      ],
    };
    try {
      build834(spec);
      throw new Error("expected build834 to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(Enrollment834BuildError);
      const message = (err as Enrollment834BuildError).message;
      // No builder refusal names a value it was handed, the code included.
      expect(message).not.toContain("999");
      // The member id / name are PHI - they are NEVER named.
      expect(message).not.toContain("MBR-SECRET");
      expect(message).not.toContain("SECRETNAME");
    }
  });
});

describe("build834 - refusal-message bounds (#51)", () => {
  // Two of the SEVEN slots that had no length gate at all. INS-03 and HD-01
  // are 2-3 character X12 Code Source 875 values; the refusal echoed whatever
  // arrived, so an unknown code of any size became the message.
  const HUGE = "9".repeat(120_000);

  function expectBounded(spec: Build834Input): void {
    try {
      build834(spec);
      throw new Error("expected build834 to refuse an unknown maintenance type");
    } catch (err) {
      expect(err).toBeInstanceOf(Enrollment834BuildError);
      expect((err as Enrollment834BuildError).code).toBe(
        ENROLLMENT_834_BUILD_ERROR_CODES.X12_834_BUILD_UNKNOWN_MAINTENANCE_TYPE,
      );
      const { message } = err as Error;
      expect(message).not.toContain(HUGE);
      expect(message).not.toMatch(/characters\)|9{5}/u);
      expect(message).toMatch(
        /^build834: \S.* maintenance type code \(outside X12 Code Source 875\)\.$/u,
      );
      expect(message.length).toBeLessThan(500);
    }
  }

  it("bounds the unknown INS-03 refusal", () => {
    expectBounded({
      ...CANONICAL_SPEC,
      members: [{ maintenanceTypeCode: HUGE, member: { lastName: "DOE" } }],
    });
  });

  it("bounds the unknown HD-01 refusal", () => {
    expectBounded({
      ...CANONICAL_SPEC,
      members: [
        {
          maintenanceTypeCode: "021",
          member: { lastName: "DOE" },
          healthCoverages: [{ maintenanceTypeCode: HUGE, insuranceLineCode: "HLT" }],
        },
      ],
    });
  });

  it("names no maintenance code, however short", () => {
    try {
      build834({
        ...CANONICAL_SPEC,
        members: [{ maintenanceTypeCode: "999", member: { lastName: "DOE" } }],
      });
    } catch (err) {
      expect((err as Error).message).toBe(
        "build834: member at index 0 has an unknown INS-03 maintenance type code (outside X12 Code Source 875).",
      );
    }
  });
});

// ---------------------------------------------------------------------------
// #101: the three envelope control-number pairs.
// ---------------------------------------------------------------------------

describe("build834 - an empty envelope control number is refused", () => {
  // All three were silent at base commit `28b417f`, in two different ways.
  // ISA-13 / IEA-02 FABRICATED `000000000` out of `""`, because `padControl`
  // zero-pads and nothing stood in front of it; GS-06 / GE-02 and ST-02 / SE-02
  // reach the wire through `esc`, which early-returns on `""`, so the required
  // element went out short.
  //
  // 🛑 Say `warnings: []`, never "the pair reconciled against itself". That
  // holds only for `buildInterchange` and `build999`, which join untrimmed.
  // This builder's `seg` trims a trailing empty element, so the trailer carried
  // no GE-02 and no SE-02 at all, with GS-06 and ST-02 empty mid-segment.
  // Measured at base in all seven domain builders. The census across the
  // builders and the refuse-rather-than-warn reasoning live in
  // `src/builder/caller-control-number.ts`; the cross-builder cases are in
  // `test/builder-control-number-empty.test.ts`.
  //
  // The message is asserted, never only the class: `toThrow(SomeBuildError)`
  // passes on any unrelated refusal in these specs.

  it("🩺 refuses an empty interchangeControlNumber (ISA-13 / IEA-02)", () => {
    expect(() =>
      build834({ ...CANONICAL_SPEC, envelope: { ...ENVELOPE, interchangeControlNumber: "" } }),
    ).toThrow(
      /build834: interchangeControlNumber is empty\. ISA-13 \/ IEA-02 is a required control number/,
    );
  });

  it("refuses an empty groupControlNumber (GS-06 / GE-02)", () => {
    expect(() =>
      build834({ ...CANONICAL_SPEC, envelope: { ...ENVELOPE, groupControlNumber: "" } }),
    ).toThrow(
      /build834: groupControlNumber is empty\. GS-06 \/ GE-02 is a required control number/,
    );
  });

  it("refuses an empty transactionSetControlNumber (ST-02 / SE-02)", () => {
    expect(() =>
      build834({ ...CANONICAL_SPEC, envelope: { ...ENVELOPE, transactionSetControlNumber: "" } }),
    ).toThrow(
      /build834: transactionSetControlNumber is empty\. ST-02 \/ SE-02 is a required control number/,
    );
  });

  it("still builds the unmodified spec, and still zero-pads a SHORT control number", () => {
    // The green control for the three cases above, and the pin that the guard
    // is not "ISA-13 must be nine characters": padding a value the caller DID
    // supply is what `padControl` is for and is unchanged.
    expect(build834(CANONICAL_SPEC).warnings).toHaveLength(0);
    const short = build834({
      ...CANONICAL_SPEC,
      envelope: { ...ENVELOPE, interchangeControlNumber: "1" },
    });
    expect(short.isa.elements[13]).toBe("000000001");
  });
});

describe("#102: build834", () => {
  // One red case per slot this builder routes through `requireControlNumber`,
  // with an ARRAY - the shape that, at base commit `a226595`, walked past the
  // byte-strict `=== ""` test and reached `padControl`, which took the pad
  // branch on `.length === 0` and emitted ISA-13 as the FABRICATED
  // `000000000`, `warnings: []`. The other two slots reach the wire through
  // `esc` and refused a non-string at base too: what changed there is that the
  // refusal now names the slot. Assert the MESSAGE, never the class - a class
  // assertion passes on any unrelated refusal in these specs.

  it("🩺 refuses a non-string interchangeControlNumber (ISA-13 / IEA-02)", () => {
    expect(() =>
      build834({
        ...CANONICAL_SPEC,
        envelope: { ...ENVELOPE, interchangeControlNumber: [] as unknown as string },
      }),
    ).toThrow(
      /build834: interchangeControlNumber must be a string, but received an array\. ISA-13 \/ IEA-02 is a required control number/,
    );
  });

  it("refuses a non-string groupControlNumber (GS-06 / GE-02)", () => {
    expect(() =>
      build834({
        ...CANONICAL_SPEC,
        envelope: { ...ENVELOPE, groupControlNumber: [] as unknown as string },
      }),
    ).toThrow(
      /build834: groupControlNumber must be a string, but received an array\. GS-06 \/ GE-02 is a required control number/,
    );
  });

  it("refuses a non-string transactionSetControlNumber (ST-02 / SE-02)", () => {
    expect(() =>
      build834({
        ...CANONICAL_SPEC,
        envelope: { ...ENVELOPE, transactionSetControlNumber: [] as unknown as string },
      }),
    ).toThrow(
      /build834: transactionSetControlNumber must be a string, but received an array\. ST-02 \/ SE-02 is a required control number/,
    );
  });

  it("🩺 still builds the unmodified spec, and a WHITESPACE control number still pads", () => {
    // The green control for the three cases above, and the residual the type
    // test deliberately does not reach: `" "` is a real string, so it passes
    // both tests and still pads. Trimming would be a normalisation rule and no
    // source consulted for this package states one.
    expect(build834(CANONICAL_SPEC).warnings).toHaveLength(0);
    const blank = build834({
      ...CANONICAL_SPEC,
      envelope: { ...ENVELOPE, interchangeControlNumber: " " },
    });
    expect(blank.isa.elements[13]).toBe("00000000 ");
  });
});

describe("build834 - #106", () => {
  it('🩺 refuses a delimiter set whose component separator is the release character "?"', () => {
    // The guard is in `makeCallerEscaper`, so it reaches this builder without
    // naming it - but a source gate establishes nothing about behaviour, so the
    // behavioural case lives here beside the valid spec it mutates.
    // Every composite this builder joins would be emitted as an escape sequence.
    expect(() =>
      build834({
        ...CANONICAL_SPEC,
        envelope: { ...ENVELOPE, componentSeparator: "?" },
      }),
    ).toThrow(
      'build834: "?" is the X12 release character and cannot also be the component separator.',
    );
  });

  it("the same spec on the conventional set still builds (the red control)", () => {
    expect(build834(CANONICAL_SPEC).warnings).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Residual branches: list entries that are not objects, a member with no name,
// a bare COB and HD, partial NM1, DMG and N4, and the GS-04 century window.
// ---------------------------------------------------------------------------

describe("build834 - residual branches", () => {
  const forged = <T>(value: unknown): T => value as T;
  const FIRST = CANONICAL_SPEC.members[0];
  if (FIRST === undefined) throw new Error("CANONICAL_SPEC shape");
  const withMember = (member: typeof FIRST): Build834Input => ({
    ...CANONICAL_SPEC,
    members: [member],
  });
  const segmentsOf = (spec: Build834Input): string[] =>
    (build834(spec).groups[0]?.transactions[0]?.segments ?? []).map((s) => s.raw);

  function refusal(spec: Build834Input): Enrollment834BuildError {
    try {
      build834(spec);
    } catch (err) {
      if (err instanceof Enrollment834BuildError) return err;
      throw err;
    }
    throw new Error("build834 did not refuse");
  }

  // A hole in a sparse array, or a `null` from a JSON spec, passed the
  // structural check and then threw an untyped TypeError while emitting.
  it("refuses a member or coverage entry that is not an object", () => {
    const member = refusal({ ...CANONICAL_SPEC, members: forged([, FIRST]) });
    expect(member.code).toBe(ENROLLMENT_834_BUILD_ERROR_CODES.X12_834_BUILD_INVALID_SPEC);
    expect(member.message).toContain("spec.members[0] must be an object");
    const coverage = refusal(withMember({ ...FIRST, healthCoverages: forged([null]) }));
    expect(coverage.code).toBe(ENROLLMENT_834_BUILD_ERROR_CODES.X12_834_BUILD_INVALID_SPEC);
    expect(coverage.message).toContain("spec.members[0].healthCoverages[0] must be an object");
  });

  it("writes a member with no name, a bare COB and a bare HD without inventing values", () => {
    const segments = segmentsOf(
      withMember({
        subscriberIndicator: "Y",
        relationshipCode: "18",
        maintenanceTypeCode: "021",
        coordinationOfBenefits: [{}],
        healthCoverages: [{ coverageLevelCode: "IND" }],
      }),
    );
    expect(segments.some((s) => s.startsWith("NM1*IL"))).toBe(false);
    expect(segments).toContain("COB");
    expect(segments).toContain("HD*****IND");
  });

  it("writes NM1 with no last name, and a DMG with only the date of birth or only the gender", () => {
    const dobOnly = segmentsOf(
      withMember({
        ...FIRST,
        member: {
          firstName: "JANE",
          idQualifier: "MI",
          idCode: "MBR0001",
          dateOfBirth: "19850515",
        },
      }),
    );
    expect(dobOnly).toContain("NM1*IL*1**JANE****MI*MBR0001");
    expect(dobOnly).toContain("DMG*D8*19850515");
    const genderOnly = segmentsOf(
      withMember({ ...FIRST, member: { lastName: "DOE", genderCode: "F" } }),
    );
    expect(genderOnly).toContain("DMG*D8**F");
  });

  it("writes only the N3 or only the N4 a member address carries, one field at a time", () => {
    const addressed = (address: { lines: string[] } & Record<string, unknown>): string[] =>
      segmentsOf(withMember({ ...FIRST, member: { lastName: "DOE", address } }));
    expect(addressed({ lines: [], state: "OH" })).toContain("N4**OH");
    expect(addressed({ lines: [], postalCode: "43004" })).toContain("N4***43004");
    expect(addressed({ lines: [], countryCode: "CA" })).toContain("N4****CA");
    const linesOnly = addressed({ lines: ["100 MAIN ST"] });
    expect(linesOnly).toContain("N3*100 MAIN ST");
    expect(linesOnly.some((s) => s.startsWith("N4"))).toBe(false);
    const empty = addressed({ lines: [] });
    expect(empty.some((s) => s.startsWith("N3") || s.startsWith("N4"))).toBe(false);
  });

  it("expands GS-04 through the century window and passes other shapes through", () => {
    const gs04 = (interchangeDate: string): string | undefined =>
      build834({ ...CANONICAL_SPEC, envelope: { ...ENVELOPE, interchangeDate } }).groups[0]?.gs
        .elements[4];
    expect(gs04("990601")).toBe("19990601");
    expect(gs04("260601")).toBe("20260601");
    expect(gs04("2606")).toBe("2606");
    expect(gs04("AB0601")).toBe("AB0601");
  });
});
