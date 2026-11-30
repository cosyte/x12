/**
 * Unit tests for the 005010 837 emit surface - `build837P` / `build837I` /
 * `build837D`. Covers:
 *
 * - Envelope identity: GS-01 `HC`, ST-01 `837`, ST-03 per variant.
 * - Happy path: a P / I / D spec round-trips through `get837Claims`
 *   field-for-field with zero parse warnings, including the computed HL
 *   spine (HL-01 / HL-02 / HL-03 / HL-04).
 * - Dependent-patient hierarchy: a Loop 2000C patient emits an HL level-23
 *   child of the subscriber HL.
 * - COB + line adjudication + drug + tooth + pay-to + contacts composites
 *   round-trip; a >6-triple CAS group chunks across CAS segments.
 * - Structural refusals: empty billing providers, a childless billing
 *   provider, a subscriber with neither claim nor patient, a childless
 *   patient, an empty claimId, a claim with no service line, a variant
 *   mismatch, an empty procedure / revenue code → `Claim837BuildError`.
 * - PHI safety: a refusal message carries structural locators only - never
 *   the claimId (patient-account number) or member id.
 * - Pure-function discipline: returns a frozen interchange; the spec is not
 *   mutated.
 */
/* eslint-disable no-sparse-arrays -- a hole in a caller's list is the input several tests here drive */

import { describe, expect, it } from "vitest";

import {
  BUILD_REFUSAL_VALUE_MAX_RENDERED,
  build837D,
  build837I,
  build837P,
  CLAIM_837_BUILD_ERROR_CODES,
  Claim837BuildError,
  get837Claims,
  X12Decimal,
  serializeX12,
  type Build837AdjustmentInput,
  type Build837BillingProviderInput,
  type Build837ClaimInput,
  type Build837ServiceLineProfessionalInput,
  type Build837Input,
  type Build837SubscriberInput,
  type X12Interchange,
  type X12_837Submission,
} from "../src/index.js";

function dec(value: string): X12Decimal {
  const d = X12Decimal.fromString(value);
  if (d === undefined) throw new Error(`bad test decimal: ${value}`);
  return d;
}

function submissionOf(ix: X12Interchange): X12_837Submission {
  const tx = ix.groups[0]?.transactions[0];
  if (tx === undefined) throw new Error("built interchange has no transaction");
  const sub = get837Claims(ix.delimiters, tx);
  if (sub === undefined) throw new Error("get837Claims did not recognize the built 837");
  return sub;
}

const ENVELOPE = {
  senderId: "SUBMITTER",
  receiverId: "RECEIVER",
  interchangeDate: "260601",
  interchangeTime: "1200",
  interchangeControlNumber: "000000001",
  groupControlNumber: "1",
  transactionSetControlNumber: "0001",
} as const;

const SUBMITTER = {
  entityIdentifierCode: "41",
  entityTypeQualifier: "2",
  name: "SUBMITTER ONE",
  idQualifier: "46",
  idCode: "SUB001",
} as const;

const RECEIVER = {
  entityIdentifierCode: "40",
  entityTypeQualifier: "2",
  name: "RECEIVER ONE",
  idQualifier: "46",
  idCode: "REC001",
} as const;

// Named building blocks so the refusal cases can mutate one node without
// array-indexing into the spec (the ESLint config forbids non-null `!`).
const P_LINE: Build837ServiceLineProfessionalInput = {
  variant: "P",
  procedureQualifier: "HC",
  procedureCode: "99213",
  modifiers: ["25"],
  charge: dec("150.00"),
  unitOfMeasure: "UN",
  units: dec("1"),
  placeOfServiceCode: "11",
  diagnosisPointers: ["1"],
  dates: [{ qualifier: "472", formatQualifier: "D8", value: "20260601" }],
};

const P_CLAIM: Build837ClaimInput = {
  claimId: "PT-ACCT-001",
  totalCharge: dec("150.00"),
  placeOfServiceCode: "11",
  facilityCodeQualifier: "B",
  claimFrequencyCode: "1",
  providerSignatureOnFile: "Y",
  providerAcceptAssignment: "A",
  benefitsAssignment: "Y",
  releaseOfInformationCode: "Y",
  diagnoses: [{ qualifier: "ABK", code: "J20.9" }],
  dates: [{ qualifier: "431", formatQualifier: "D8", value: "20260520" }],
  amounts: [{ qualifier: "F5", amount: dec("25.00") }],
  references: [{ qualifier: "D9", value: "CLAIM-REF-1" }],
  serviceLines: [P_LINE],
};

const P_SUBSCRIBER: Build837SubscriberInput = {
  info: {
    payerResponsibilityCode: "P",
    individualRelationshipCode: "18",
    groupNumber: "GROUP123",
    claimFilingIndicator: "MB",
  },
  subscriber: {
    entityIdentifierCode: "IL",
    entityTypeQualifier: "1",
    name: "PATIENT",
    firstName: "TEST",
    idQualifier: "MI",
    idCode: "MEMBER001",
  },
  payer: {
    entityIdentifierCode: "PR",
    entityTypeQualifier: "2",
    name: "PAYER ONE",
    idQualifier: "PI",
    idCode: "PAYER01",
  },
  claims: [P_CLAIM],
};

const P_BILLING: Build837BillingProviderInput = {
  provider: {
    entityIdentifierCode: "85",
    entityTypeQualifier: "2",
    name: "BILLING CLINIC INC",
    idQualifier: "XX",
    idCode: "1234567890",
    address: { lines: ["123 BILLING WAY"], city: "CLEVELAND", state: "OH", postalCode: "44113" },
    references: [{ qualifier: "EI", value: "987654321" }],
  },
  subscribers: [P_SUBSCRIBER],
};

const P_SPEC: Build837Input = {
  envelope: ENVELOPE,
  submitter: SUBMITTER,
  receiver: RECEIVER,
  billingProviders: [P_BILLING],
};

/** Compose a P spec around a single (possibly broken) subscriber. */
function pSpecWithSubscriber(subscriber: Build837SubscriberInput): Build837Input {
  return { ...P_SPEC, billingProviders: [{ ...P_BILLING, subscribers: [subscriber] }] };
}

/** Compose a P spec around a single (possibly broken) direct claim. */
function pSpecWithClaim(claim: Build837ClaimInput): Build837Input {
  return pSpecWithSubscriber({ ...P_SUBSCRIBER, claims: [claim] });
}

describe("build837 - envelope identity", () => {
  it("emits GS-01 HC, ST-01 837, ST-03 per variant", () => {
    const ix = build837P(P_SPEC);
    expect(ix.groups).toHaveLength(1);
    expect(ix.groups[0]?.gs.elements[1]).toBe("HC");
    const tx = ix.groups[0]?.transactions[0];
    expect(tx?.st.elements[1]).toBe("837");
    expect(tx?.st.elements[3]).toBe("005010X222A2");
  });

  it("returns a frozen interchange with no parse warnings", () => {
    const ix = build837P(P_SPEC);
    expect(Object.isFrozen(ix)).toBe(true);
    expect(ix.warnings).toHaveLength(0);
  });

  it("does not mutate the input spec", () => {
    const replacer = (_k: string, v: unknown): unknown =>
      v instanceof X12Decimal ? v.toString() : v;
    const before = JSON.stringify(P_SPEC, replacer);
    build837P(P_SPEC);
    expect(JSON.stringify(P_SPEC, replacer)).toBe(before);
  });

  it("honours explicit delimiters and envelope overrides", () => {
    const ix = build837P({
      ...P_SPEC,
      envelope: {
        ...ENVELOPE,
        elementSeparator: "*",
        repetitionSeparator: "^",
        componentSeparator: ":",
        segmentTerminator: "~",
        senderQualifier: "30",
        receiverQualifier: "30",
        usageIndicator: "T",
        groupDate: "20260601",
        groupTime: "1230",
        applicationSenderCode: "APPSENDER",
        applicationReceiverCode: "APPRECV",
        transactionReferenceId: "BHT-REF",
        transactionDate: "20260601",
        transactionTime: "1230",
        claimOrEncounterIndicator: "RP",
      },
    });
    expect(ix.isa.elements[15]).toBe("T");
    expect(ix.groups[0]?.gs.elements[2]).toBe("APPSENDER");
    expect(ix.groups[0]?.gs.elements[3]).toBe("APPRECV");
    expect(submissionOf(ix).warnings).toHaveLength(0);
  });

  it("zero-pads an under-width interchange control number to 9", () => {
    const ix = build837P({ ...P_SPEC, envelope: { ...ENVELOPE, interchangeControlNumber: "1" } });
    expect(ix.isa.elements[13]).toBe("000000001");
  });

  it("expands a 20th-century YYMMDD interchange date for GS-04", () => {
    const ix = build837P({ ...P_SPEC, envelope: { ...ENVELOPE, interchangeDate: "990601" } });
    expect(ix.groups[0]?.gs.elements[4]).toBe("19990601");
  });

  it("refuses an over-long ISA-06 sender id rather than cutting it to 15 chars", () => {
    expect(() =>
      build837P({
        ...P_SPEC,
        envelope: { ...ENVELOPE, senderId: "SENDERIDWAYTOOLONGFORISA06" },
      }),
    ).toThrow(/build837: senderId is 26 characters, and ISA-06 holds 15/);
  });
});

describe("build837P → get837Claims round-trip", () => {
  it("reproduces the variant, parties, and HL spine", () => {
    const sub = submissionOf(build837P(P_SPEC));
    expect(sub.warnings).toHaveLength(0);
    expect(sub.variant).toBe("P");
    expect(sub.submitter?.name).toBe("SUBMITTER ONE");
    expect(sub.receiver?.name).toBe("RECEIVER ONE");

    expect(sub.hierarchies).toHaveLength(2);
    expect(sub.hierarchies[0]).toMatchObject({
      hlId: "1",
      parentHlId: undefined,
      levelCode: "20",
      hasChild: "1",
    });
    expect(sub.hierarchies[1]).toMatchObject({
      hlId: "2",
      parentHlId: "1",
      levelCode: "22",
      hasChild: "0",
    });
  });

  it("reproduces the claim header, billing provider, subscriber, and payer", () => {
    const sub = submissionOf(build837P(P_SPEC));
    expect(sub.claims).toHaveLength(1);
    const claim = sub.claims[0];
    expect(claim?.claimId).toBe("PT-ACCT-001");
    expect(claim?.totalCharge?.toString()).toBe("150.00");
    expect(claim?.placeOfServiceCode).toBe("11");
    expect(claim?.facilityCodeQualifier).toBe("B");
    expect(claim?.claimFrequencyCode).toBe("1");
    expect(claim?.providerSignatureOnFile).toBe("Y");
    expect(claim?.providerAcceptAssignment).toBe("A");
    expect(claim?.benefitsAssignment).toBe("Y");
    expect(claim?.releaseOfInformationCode).toBe("Y");

    expect(claim?.billingProvider?.name).toBe("BILLING CLINIC INC");
    expect(claim?.billingProvider?.idCode).toBe("1234567890");
    expect(claim?.billingProvider?.address?.city).toBe("CLEVELAND");
    expect(claim?.billingProvider?.references[0]?.qualifier).toBe("EI");

    expect(claim?.subscriber?.entity.name).toBe("PATIENT");
    expect(claim?.subscriber?.entity.firstName).toBe("TEST");
    expect(claim?.subscriber?.entity.idCode).toBe("MEMBER001");
    expect(claim?.subscriber?.info.payerResponsibilityCode).toBe("P");
    expect(claim?.subscriber?.info.individualRelationshipCode).toBe("18");
    expect(claim?.subscriber?.info.groupNumber).toBe("GROUP123");
    expect(claim?.subscriber?.info.claimFilingIndicator).toBe("MB");
    expect(claim?.payer?.name).toBe("PAYER ONE");
    expect(claim?.payer?.idCode).toBe("PAYER01");
  });

  it("reproduces the claim-scoped diagnoses, dates, amounts, references", () => {
    const claim = submissionOf(build837P(P_SPEC)).claims[0];
    expect(claim?.diagnoses).toHaveLength(1);
    expect(claim?.diagnoses[0]?.code).toBe("J20.9");
    expect(claim?.dates[0]?.qualifier).toBe("431");
    expect(claim?.dates[0]?.value).toBe("20260520");
    expect(claim?.amounts[0]?.qualifier).toBe("F5");
    expect(claim?.amounts[0]?.amount.toString()).toBe("25.00");
    expect(claim?.references[0]?.qualifier).toBe("D9");
    expect(claim?.references[0]?.value).toBe("CLAIM-REF-1");
  });

  it("reproduces the professional service line (SV1) and its dates", () => {
    const line = submissionOf(build837P(P_SPEC)).claims[0]?.serviceLines[0];
    expect(line?.variant).toBe("P");
    if (line?.variant !== "P") throw new Error("expected P line");
    expect(line.procedureQualifier).toBe("HC");
    expect(line.procedureCode).toBe("99213");
    expect(line.modifiers).toEqual(["25"]);
    expect(line.charge?.toString()).toBe("150.00");
    expect(line.unitOfMeasure).toBe("UN");
    expect(line.units?.toString()).toBe("1");
    expect(line.placeOfServiceCode).toBe("11");
    expect(line.diagnosisPointers).toEqual(["1"]);
    expect(line.dates[0]?.qualifier).toBe("472");
    expect(line.dates[0]?.value).toBe("20260601");
  });
});

describe("build837P - maximal optional coverage", () => {
  // A spec exercising pay-to address, contacts, claim notes/procedures/otherHi,
  // a dependent patient with PAT-01, COB, a drug, a >6-triple CAS group, line
  // notes/amounts/references/providers, and the institutional pay-to-plan branch
  // (which the P builder must NOT emit).
  const MAX_SPEC: Build837Input = {
    envelope: ENVELOPE,
    submitter: {
      ...SUBMITTER,
      contacts: [
        {
          contactFunctionCode: "IC",
          name: "HELP DESK",
          communications: [{ qualifier: "TE", value: "5555550101" }],
        },
      ],
    },
    receiver: RECEIVER,
    billingProviders: [
      {
        provider: {
          entityIdentifierCode: "85",
          entityTypeQualifier: "2",
          name: "BILLING CLINIC INC",
          idQualifier: "XX",
          idCode: "1234567890",
        },
        payToAddress: { lines: ["PO BOX 1"], city: "DAYTON", state: "OH", postalCode: "45402" },
        payToPlan: {
          entityIdentifierCode: "PE",
          entityTypeQualifier: "2",
          name: "PAYTO PLAN (P-IGNORED)",
        },
        subscribers: [
          {
            info: {
              payerResponsibilityCode: "P",
              individualRelationshipCode: "01",
              claimFilingIndicator: "MB",
            },
            subscriber: {
              entityIdentifierCode: "IL",
              entityTypeQualifier: "1",
              name: "GUARANTOR",
              firstName: "PARENT",
              idQualifier: "MI",
              idCode: "MEMBER001",
            },
            payer: {
              entityIdentifierCode: "PR",
              entityTypeQualifier: "2",
              name: "PAYER ONE",
              idQualifier: "PI",
              idCode: "PAYER01",
            },
            patients: [
              {
                individualRelationshipCode: "19",
                patient: {
                  entityIdentifierCode: "QC",
                  entityTypeQualifier: "1",
                  name: "CHILD",
                  firstName: "DEP",
                },
                claims: [
                  {
                    claimId: "DEP-CLAIM-1",
                    totalCharge: dec("80.00"),
                    diagnoses: [{ qualifier: "ABK", code: "J06.9" }],
                    procedures: [
                      { qualifier: "BBR", code: "0DTJ4ZZ", dateQualifier: "D8", date: "20260518" },
                    ],
                    otherHi: [{ qualifier: "BE", code: "A2", monetaryAmount: dec("12.00") }],
                    notes: [{ noteReferenceCode: "ADD", description: "SUPPLEMENTAL INFO" }],
                    providers: [
                      {
                        entityIdentifierCode: "82",
                        entityTypeQualifier: "1",
                        name: "RENDERING",
                        firstName: "DOC",
                      },
                    ],
                    otherSubscribers: [
                      {
                        payerResponsibilityCode: "S",
                        individualRelationshipCode: "01",
                        claimFilingIndicator: "CI",
                        otherSubscriber: {
                          entityIdentifierCode: "IL",
                          entityTypeQualifier: "1",
                          name: "SPOUSE",
                        },
                        otherPayer: {
                          entityIdentifierCode: "PR",
                          entityTypeQualifier: "2",
                          name: "SECONDARY PLAN",
                        },
                      },
                    ],
                    serviceLines: [
                      {
                        variant: "P",
                        procedureQualifier: "HC",
                        procedureCode: "J1885",
                        charge: dec("80.00"),
                        unitOfMeasure: "UN",
                        units: dec("1"),
                        diagnosisPointers: ["1"],
                        emergencyIndicator: "Y",
                        epsdtIndicator: "Y",
                        familyPlanningIndicator: "Y",
                        notes: [{ noteReferenceCode: "DCP", description: "LINE NOTE" }],
                        amounts: [{ qualifier: "T", amount: dec("5.00") }],
                        references: [{ qualifier: "6R", value: "LINE-1" }],
                        providers: [
                          {
                            entityIdentifierCode: "82",
                            entityTypeQualifier: "1",
                            name: "LINE RENDERING",
                          },
                        ],
                        drug: {
                          qualifier: "N4",
                          code: "00093721410",
                          quantity: dec("1.5"),
                          unitOfMeasure: "ML",
                        },
                        adjudications: [
                          {
                            otherPayerId: "PAYER02",
                            amountPaid: dec("50.00"),
                            procedureQualifier: "HC",
                            procedureCode: "J1885",
                            paidUnits: dec("1"),
                            adjustments: [
                              { groupCode: "CO", reasonCode: "45", amount: dec("1.00") },
                              { groupCode: "CO", reasonCode: "45", amount: dec("1.00") },
                              { groupCode: "CO", reasonCode: "45", amount: dec("1.00") },
                              { groupCode: "CO", reasonCode: "45", amount: dec("1.00") },
                              { groupCode: "CO", reasonCode: "45", amount: dec("1.00") },
                              { groupCode: "CO", reasonCode: "45", amount: dec("1.00") },
                              {
                                groupCode: "CO",
                                reasonCode: "45",
                                amount: dec("1.00"),
                                quantity: dec("1"),
                              },
                              { groupCode: "OA", reasonCode: "23", amount: dec("3.00") },
                            ],
                            dateAdjudicated: "20260520",
                          },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };

  it("round-trips the maximal spec with zero warnings and the level-23 patient HL", () => {
    const ix = build837P(MAX_SPEC);
    const sub = submissionOf(ix);
    expect(sub.warnings).toHaveLength(0);
    expect(sub.hierarchies).toHaveLength(3);
    expect(sub.hierarchies[2]).toMatchObject({
      hlId: "3",
      parentHlId: "2",
      levelCode: "23",
      hasChild: "0",
    });

    const claim = sub.claims[0];
    expect(claim?.patient?.entity.name).toBe("CHILD");
    expect(claim?.payToAddress?.city).toBe("DAYTON");
    // The P builder must NOT emit the institutional pay-to plan (NM1*PE).
    expect(claim?.payToPlan).toBeUndefined();
    expect(claim?.notes[0]?.noteReferenceCode).toBe("ADD");
    expect(claim?.procedures[0]?.code).toBe("0DTJ4ZZ");
    expect(claim?.otherSubscribers[0]?.otherPayer?.name).toBe("SECONDARY PLAN");

    const line = claim?.serviceLines[0];
    expect(line?.drug?.code).toBe("00093721410");
    expect(line?.notes[0]?.description).toBe("LINE NOTE");
    expect(line?.references[0]?.value).toBe("LINE-1");
    expect(line?.adjudications[0]?.otherPayerId).toBe("PAYER02");
    expect(line?.adjudications[0]?.dateAdjudicated).toBe("20260520");
  });

  it("chunks a >6-triple line CAS group across two CAS segments", () => {
    const tx = build837P(MAX_SPEC).groups[0]?.transactions[0];
    const cas = (tx?.segments ?? []).filter((s) => s.id === "CAS");
    // CO group of 7 chunks into 6+1; OA group is a third CAS.
    expect(cas).toHaveLength(3);
  });

  it("round-trips the SV1 emergency / EPSDT / family-planning indicators", () => {
    const line = submissionOf(build837P(MAX_SPEC)).claims[0]?.serviceLines[0];
    if (line?.variant !== "P") throw new Error("expected P line");
    expect(line.emergencyIndicator).toBe("Y");
    expect(line.epsdtIndicator).toBe("Y");
    expect(line.familyPlanningIndicator).toBe("Y");
  });
});

describe("build837I → get837Claims round-trip", () => {
  const I_SPEC: Build837Input = {
    envelope: ENVELOPE,
    submitter: SUBMITTER,
    receiver: RECEIVER,
    billingProviders: [
      {
        provider: {
          entityIdentifierCode: "85",
          entityTypeQualifier: "2",
          name: "BILLING HOSPITAL",
          idQualifier: "XX",
          idCode: "1234567890",
        },
        payToPlan: {
          entityIdentifierCode: "PE",
          entityTypeQualifier: "2",
          name: "PAYTO PLAN",
          idQualifier: "XX",
          idCode: "9999999999",
        },
        subscribers: [
          {
            info: {
              payerResponsibilityCode: "P",
              individualRelationshipCode: "18",
              claimFilingIndicator: "MA",
            },
            subscriber: {
              entityIdentifierCode: "IL",
              entityTypeQualifier: "1",
              name: "INPATIENT",
              firstName: "TEST",
              idQualifier: "MI",
              idCode: "MEMBER001",
            },
            payer: {
              entityIdentifierCode: "PR",
              entityTypeQualifier: "2",
              name: "MEDICARE A",
              idQualifier: "PI",
              idCode: "PAYER01",
            },
            claims: [
              {
                claimId: "INP-CLAIM-1",
                totalCharge: dec("1500.00"),
                placeOfServiceCode: "11",
                facilityCodeQualifier: "A",
                claimFrequencyCode: "1",
                diagnoses: [{ qualifier: "ABK", code: "J18.9", poaIndicator: "Y" }],
                serviceLines: [
                  {
                    variant: "I",
                    revenueCode: "0120",
                    procedureQualifier: "HC",
                    procedureCode: "99221",
                    charge: dec("1500.00"),
                    unitOfMeasure: "UN",
                    units: dec("1"),
                    serviceLineRate: dec("100.00"),
                    nonCoveredCharge: dec("0.00"),
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };

  it("emits ST-03 005010X223A3 and round-trips the institutional line (SV2)", () => {
    const ix = build837I(I_SPEC);
    expect(ix.groups[0]?.transactions[0]?.st.elements[3]).toBe("005010X223A3");
    const sub = submissionOf(ix);
    expect(sub.warnings).toHaveLength(0);
    expect(sub.variant).toBe("I");
    const line = sub.claims[0]?.serviceLines[0];
    expect(line?.variant).toBe("I");
    if (line?.variant !== "I") throw new Error("expected I line");
    expect(line.revenueCode).toBe("0120");
    expect(line.procedureCode).toBe("99221");
    expect(line.charge?.toString()).toBe("1500.00");
    expect(line.serviceLineRate?.toString()).toBe("100.00");
    expect(line.nonCoveredCharge?.toString()).toBe("0.00");
  });

  it("round-trips the POA indicator and the pay-to plan (NM1*PE)", () => {
    const claim = submissionOf(build837I(I_SPEC)).claims[0];
    expect(claim?.diagnoses[0]?.code).toBe("J18.9");
    expect(claim?.diagnoses[0]?.poaIndicator).toBe("Y");
    expect(claim?.payToPlan?.name).toBe("PAYTO PLAN");
  });
});

describe("build837D → get837Claims round-trip", () => {
  const D_SPEC: Build837Input = {
    envelope: ENVELOPE,
    submitter: SUBMITTER,
    receiver: RECEIVER,
    billingProviders: [
      {
        provider: {
          entityIdentifierCode: "85",
          entityTypeQualifier: "2",
          name: "DENTAL GROUP",
          idQualifier: "XX",
          idCode: "1234567890",
        },
        subscribers: [
          {
            info: {
              payerResponsibilityCode: "P",
              individualRelationshipCode: "18",
              claimFilingIndicator: "CI",
            },
            subscriber: {
              entityIdentifierCode: "IL",
              entityTypeQualifier: "1",
              name: "DENTALPT",
              firstName: "TEST",
              idQualifier: "MI",
              idCode: "MEMBER001",
            },
            payer: {
              entityIdentifierCode: "PR",
              entityTypeQualifier: "2",
              name: "DENTAL PLAN",
              idQualifier: "PI",
              idCode: "PAYER01",
            },
            claims: [
              {
                claimId: "DEN-CLAIM-1",
                totalCharge: dec("180.00"),
                serviceLines: [
                  {
                    variant: "D",
                    procedureQualifier: "AD",
                    procedureCode: "D2391",
                    charge: dec("180.00"),
                    units: dec("1"),
                    placeOfServiceCode: "11",
                    oralCavityArea: ["10"],
                    prosthesisCrownInlayCode: "I",
                    toothInformation: [{ qualifier: "JP", toothCode: "14", surfaces: ["O"] }],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };

  it("emits ST-03 005010X224A2 and round-trips the dental line (SV3) + tooth", () => {
    const ix = build837D(D_SPEC);
    expect(ix.groups[0]?.transactions[0]?.st.elements[3]).toBe("005010X224A2");
    const sub = submissionOf(ix);
    expect(sub.warnings).toHaveLength(0);
    expect(sub.variant).toBe("D");
    const line = sub.claims[0]?.serviceLines[0];
    expect(line?.variant).toBe("D");
    if (line?.variant !== "D") throw new Error("expected D line");
    expect(line.procedureQualifier).toBe("AD");
    expect(line.procedureCode).toBe("D2391");
    expect(line.charge?.toString()).toBe("180.00");
    expect(line.oralCavityArea).toEqual(["10"]);
    expect(line.prosthesisCrownInlayCode).toBe("I");
    expect(line.toothInformation[0]?.toothCode).toBe("14");
    expect(line.toothInformation[0]?.surfaces).toEqual(["O"]);
  });
});

describe("build837 - structural refusals", () => {
  it("refuses a spec with no billing providers", () => {
    try {
      build837P({ ...P_SPEC, billingProviders: [] });
      throw new Error("expected build837P to throw");
    } catch (err) {
      expect(err).toBeInstanceOf(Claim837BuildError);
      expect((err as Claim837BuildError).code).toBe(
        CLAIM_837_BUILD_ERROR_CODES.X12_837_BUILD_INVALID_HIERARCHY,
      );
    }
  });

  it("refuses a billing provider with no subscriber", () => {
    expect(() =>
      build837P({ ...P_SPEC, billingProviders: [{ ...P_BILLING, subscribers: [] }] }),
    ).toThrow(Claim837BuildError);
  });

  it("refuses a subscriber with neither a claim nor a dependent patient", () => {
    try {
      build837P(pSpecWithSubscriber({ ...P_SUBSCRIBER, claims: [], patients: [] }));
      throw new Error("expected build837P to throw");
    } catch (err) {
      expect((err as Claim837BuildError).code).toBe(
        CLAIM_837_BUILD_ERROR_CODES.X12_837_BUILD_INVALID_HIERARCHY,
      );
    }
  });

  it("refuses a dependent patient with no claim", () => {
    const broken = pSpecWithSubscriber({
      ...P_SUBSCRIBER,
      claims: [],
      patients: [
        {
          patient: { entityIdentifierCode: "QC", entityTypeQualifier: "1", name: "CHILD" },
          claims: [],
        },
      ],
    });
    expect(() => build837P(broken)).toThrow(Claim837BuildError);
  });

  it("refuses a claim with an empty claimId", () => {
    expect(() => build837P(pSpecWithClaim({ ...P_CLAIM, claimId: "" }))).toThrow(
      Claim837BuildError,
    );
  });

  it("refuses a claim with no service line", () => {
    expect(() => build837P(pSpecWithClaim({ ...P_CLAIM, serviceLines: [] }))).toThrow(
      Claim837BuildError,
    );
  });

  it("refuses a P builder fed an institutional service line", () => {
    const broken = pSpecWithClaim({
      ...P_CLAIM,
      serviceLines: [{ variant: "I", revenueCode: "0120", charge: dec("10.00"), units: dec("1") }],
    });
    expect(() => build837P(broken)).toThrow(/every line must be "P"/);
  });

  it("refuses a service line with an empty procedure code", () => {
    const broken = pSpecWithClaim({ ...P_CLAIM, serviceLines: [{ ...P_LINE, procedureCode: "" }] });
    expect(() => build837P(broken)).toThrow(Claim837BuildError);
  });

  it("refuses an institutional service line with an empty revenue code", () => {
    const broken = pSpecWithClaim({
      ...P_CLAIM,
      serviceLines: [{ variant: "I", revenueCode: "", charge: dec("10.00"), units: dec("1") }],
    });
    expect(() => build837I(broken)).toThrow(/empty revenue code/);
  });

  it("refuses an over-long interchange control number", () => {
    expect(() =>
      build837P({ ...P_SPEC, envelope: { ...ENVELOPE, interchangeControlNumber: "0123456789" } }),
    ).toThrow(Claim837BuildError);
  });

  // #51. The branch fires BECAUSE the value is over-long, so
  // this site echoed the whole thing: measured at 120,066 bytes on the base
  // commit. Every caller value now goes through `renderCallerValue`, whose
  // rendered fragment is capped at BUILD_REFUSAL_VALUE_MAX_RENDERED; 500
  // leaves room for the site's own fixed template text and nothing else.
  it("names no part of a 120,000-character control number in its refusal", () => {
    const huge = "9".repeat(120_000);
    try {
      build837P({ ...P_SPEC, envelope: { ...ENVELOPE, interchangeControlNumber: huge } });
      throw new Error("expected build837P to refuse an over-long control number");
    } catch (err) {
      expect(err).toBeInstanceOf(Claim837BuildError);
      const { message } = err as Error;
      expect(message).not.toContain(huge);
      expect(message).not.toMatch(/characters\)|9{5}/u);
      expect(message).toContain("control number exceeds the 9-char spec limit.");
      expect(message.length).toBeLessThan(500);
      expect(message.length).toBeLessThan(BUILD_REFUSAL_VALUE_MAX_RENDERED + 500);
    }
  });
});

describe("build837 - PHI-clean refusal messages", () => {
  it("a refusal message carries structural locators only - no claimId or member id", () => {
    try {
      build837P(pSpecWithClaim({ ...P_CLAIM, serviceLines: [] }));
      throw new Error("expected build837P to throw");
    } catch (err) {
      const message = (err as Claim837BuildError).message;
      expect(message).not.toContain("PT-ACCT-001");
      expect(message).not.toContain("MEMBER001");
      expect(message).toContain("billing[0].subscriber[0].claim[0]");
    }
  });
});

describe("build837 - delimiter-bearing values round-trip losslessly", () => {
  it("escapes a claim reference carrying the active delimiters and parses it back", () => {
    const spec = pSpecWithClaim({
      ...P_CLAIM,
      references: [{ qualifier: "D9", value: "AB~CD*EF:GH" }],
    });
    const sub = submissionOf(build837P(spec));
    expect(sub.warnings).toHaveLength(0);
    expect(sub.claims[0]?.references[0]?.value).toBe("AB~CD*EF:GH");
  });
});

describe("build837 - a composite is escaped once (the envelope is written inline)", () => {
  // `build837` composes a composite element (CLM-05, HI, SV1-01, SV1-07) by
  // escaping each component and joining them with the component separator,
  // then writes the envelope around its own segments. `buildInterchange`
  // escapes every element it is handed, so routing these segments through it
  // would release the component separator of a composite that is already
  // composed: SV1-01 `HC:99213` would go out as `HC?:99213`, one element value
  // with no components. These tests fail on that change.
  const spec = pSpecWithClaim({
    ...P_CLAIM,
    serviceLines: [{ ...P_LINE, procedureCode: "TEST:CODE" }],
  });

  it("writes each component separator of a composite raw and each caller value released once", () => {
    const text = serializeX12(build837P(spec));
    expect(text).toContain("~CLM*PT-ACCT-001*150.00***11:B:1*Y*A*Y*Y~");
    expect(text).toContain("~HI*ABK:J20.9~");
    expect(text).toContain("~SV1*HC:TEST?:CODE:25*150.00*UN*1*11**1~");
    expect(text).not.toContain("?:B");
    expect(text).not.toContain("HC?:");
    expect(text).not.toContain("ABK?:");
    expect(text).not.toContain("???");
  });

  it("reads each composite back as the components the caller gave", () => {
    const sub = submissionOf(build837P(spec));
    expect(sub.warnings).toHaveLength(0);
    const claim = sub.claims[0];
    expect(claim?.placeOfServiceCode).toBe("11");
    expect(claim?.facilityCodeQualifier).toBe("B");
    expect(claim?.claimFrequencyCode).toBe("1");
    expect(claim?.diagnoses[0]?.code).toBe("J20.9");
    const line = claim?.serviceLines[0];
    expect(line?.variant).toBe("P");
    if (line?.variant !== "P") throw new Error("expected a professional service line");
    expect(line.procedureQualifier).toBe("HC");
    expect(line.procedureCode).toBe("TEST:CODE");
    expect(line.modifiers).toEqual(["25"]);
    expect(line.diagnosisPointers).toEqual(["1"]);
  });
});

describe("build837 - refusal-message bounds (#51)", () => {
  // The service-line variant is one of the SEVEN slots with no length gate.
  // Note the asymmetry the source gate encodes: the builder-fixed `variant`
  // ("P" here, chosen by the entry point) is library-computed and stays
  // verbatim; the caller-supplied `line.variant` in the same template is the
  // one that had to be bounded.
  const HUGE = "9".repeat(120_000);

  it("names no part of a 120,000-character line variant in the variant-mismatch refusal", () => {
    const spec = pSpecWithClaim({
      ...P_CLAIM,
      serviceLines: [{ ...P_LINE, variant: HUGE as unknown as "P" }],
    });
    try {
      build837P(spec);
      throw new Error("expected build837P to refuse a mismatched service-line variant");
    } catch (err) {
      expect(err).toBeInstanceOf(Claim837BuildError);
      const { message } = err as Error;
      expect(message).not.toContain(HUGE);
      expect(message).not.toMatch(/characters\)|9{5}/u);
      // The builder-fixed variant is still rendered in full at both ends.
      expect(message).toContain("build837P:");
      expect(message).toContain(
        ' has a service line at index 0 of another variant; every line must be "P".',
      );
      expect(message.length).toBeLessThan(500);
    }
  });
});

// ---------------------------------------------------------------------------
// #101: the three envelope control-number pairs.
// ---------------------------------------------------------------------------

describe("build837 - an empty envelope control number is refused", () => {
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
      build837P({ ...P_SPEC, envelope: { ...ENVELOPE, interchangeControlNumber: "" } }),
    ).toThrow(
      /build837: interchangeControlNumber is empty\. ISA-13 \/ IEA-02 is a required control number/,
    );
  });

  it("refuses an empty groupControlNumber (GS-06 / GE-02)", () => {
    expect(() =>
      build837P({ ...P_SPEC, envelope: { ...ENVELOPE, groupControlNumber: "" } }),
    ).toThrow(
      /build837: groupControlNumber is empty\. GS-06 \/ GE-02 is a required control number/,
    );
  });

  it("refuses an empty transactionSetControlNumber (ST-02 / SE-02)", () => {
    expect(() =>
      build837P({ ...P_SPEC, envelope: { ...ENVELOPE, transactionSetControlNumber: "" } }),
    ).toThrow(
      /build837: transactionSetControlNumber is empty\. ST-02 \/ SE-02 is a required control number/,
    );
  });

  it("still builds the unmodified spec, and still zero-pads a SHORT control number", () => {
    // The green control for the three cases above, and the pin that the guard
    // is not "ISA-13 must be nine characters": padding a value the caller DID
    // supply is what `padControl` is for and is unchanged.
    expect(build837P(P_SPEC).warnings).toHaveLength(0);
    const short = build837P({
      ...P_SPEC,
      envelope: { ...ENVELOPE, interchangeControlNumber: "1" },
    });
    expect(short.isa.elements[13]).toBe("000000001");
  });
});

describe("#102: build837", () => {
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
      build837P({
        ...P_SPEC,
        envelope: { ...ENVELOPE, interchangeControlNumber: [] as unknown as string },
      }),
    ).toThrow(
      /build837: interchangeControlNumber must be a string, but received an array\. ISA-13 \/ IEA-02 is a required control number/,
    );
  });

  it("refuses a non-string groupControlNumber (GS-06 / GE-02)", () => {
    expect(() =>
      build837P({
        ...P_SPEC,
        envelope: { ...ENVELOPE, groupControlNumber: [] as unknown as string },
      }),
    ).toThrow(
      /build837: groupControlNumber must be a string, but received an array\. GS-06 \/ GE-02 is a required control number/,
    );
  });

  it("refuses a non-string transactionSetControlNumber (ST-02 / SE-02)", () => {
    expect(() =>
      build837P({
        ...P_SPEC,
        envelope: { ...ENVELOPE, transactionSetControlNumber: [] as unknown as string },
      }),
    ).toThrow(
      /build837: transactionSetControlNumber must be a string, but received an array\. ST-02 \/ SE-02 is a required control number/,
    );
  });

  it("🩺 still builds the unmodified spec, and a WHITESPACE control number still pads", () => {
    // The green control for the three cases above, and the residual the type
    // test deliberately does not reach: `" "` is a real string, so it passes
    // both tests and still pads. Trimming would be a normalisation rule and no
    // source consulted for this package states one.
    expect(build837P(P_SPEC).warnings).toHaveLength(0);
    const blank = build837P({
      ...P_SPEC,
      envelope: { ...ENVELOPE, interchangeControlNumber: " " },
    });
    expect(blank.isa.elements[13]).toBe("00000000 ");
  });
});

describe("build837P - #106", () => {
  it('🩺 refuses a delimiter set whose component separator is the release character "?"', () => {
    // The guard is in `makeCallerEscaper`, so it reaches this builder without
    // naming it - but a source gate establishes nothing about behaviour, so the
    // behavioural case lives here beside the valid spec it mutates.
    // 🩺 Measured at base: SV1-01-2 (the procedure code) and HI-01-2 (the
    // diagnosis code) both read `undefined` on EVERY document, no trigger byte
    // in any value, `warnings: []`.
    expect(() =>
      build837P({
        ...P_SPEC,
        envelope: { ...ENVELOPE, componentSeparator: "?" },
      }),
    ).toThrow(
      'build837: "?" is the X12 release character and cannot also be the component separator.',
    );
  });

  it("the same spec on the conventional set still builds (the red control)", () => {
    expect(build837P(P_SPEC).warnings).toEqual([]);
  });
});

// ---------------------------------------------------------------------------
// Residual branches: list entries that are not objects, optional elements
// written empty, and the GS-04 century window.
// ---------------------------------------------------------------------------

describe("build837 - a list entry that is not an object is refused", () => {
  const forged = <T>(value: unknown): T => value as T;
  const PATIENT = {
    patient: { entityIdentifierCode: "QC", entityTypeQualifier: "1", name: "PATIENT" },
    claims: [P_CLAIM],
  };
  // A hole in a sparse array, or a `null` from a JSON spec, passed the
  // structural check and then threw an untyped TypeError while emitting.
  const cases: readonly (readonly [string, Build837Input, RegExp])[] = [
    [
      "a billing provider",
      { ...P_SPEC, billingProviders: forged([, P_BILLING]) },
      /spec\.billingProviders\[0\] must be an object/u,
    ],
    [
      "a subscriber",
      { ...P_SPEC, billingProviders: [{ ...P_BILLING, subscribers: forged([null]) }] },
      /spec\.billingProviders\[0\]\.subscribers\[0\] must be an object/u,
    ],
    [
      "a claim",
      pSpecWithSubscriber({ ...P_SUBSCRIBER, claims: forged([, P_CLAIM]) }),
      /claim at billing\[0\]\.subscriber\[0\]\.claim\[0\] must be an object/u,
    ],
    [
      "a dependent patient",
      pSpecWithSubscriber({ ...P_SUBSCRIBER, claims: [], patients: forged([, PATIENT]) }),
      /subscribers\[0\]\.patients\[0\] must be an object/u,
    ],
    [
      "a dependent patient's claim",
      pSpecWithSubscriber({
        ...P_SUBSCRIBER,
        claims: [],
        patients: [{ ...PATIENT, claims: forged([, P_CLAIM]) }],
      }),
      /claim at billing\[0\]\.subscriber\[0\]\.patient\[0\]\.claim\[0\] must be an object/u,
    ],
    [
      "a service line",
      pSpecWithClaim({ ...P_CLAIM, serviceLines: forged([, P_LINE]) }),
      /serviceLines\[0\] must be an object/u,
    ],
  ];

  for (const [name, spec, message] of cases) {
    it(`refuses ${name} with X12_837_BUILD_INVALID_SPEC`, () => {
      let caught: unknown;
      try {
        build837P(spec);
      } catch (err) {
        caught = err;
      }
      expect(caught).toBeInstanceOf(Claim837BuildError);
      expect((caught as Claim837BuildError).code).toBe(
        CLAIM_837_BUILD_ERROR_CODES.X12_837_BUILD_INVALID_SPEC,
      );
      expect((caught as Error).message).toMatch(message);
    });
  }
});

describe("build837 - optional elements are written empty, never invented", () => {
  const text = (spec: Build837Input, build = build837P): string => serializeX12(build(spec));

  it("writes SBR without SBR-09, and a dependent patient HL with no PAT, when neither is given", () => {
    const out = text(
      pSpecWithSubscriber({
        ...P_SUBSCRIBER,
        info: { payerResponsibilityCode: "P", individualRelationshipCode: "18" },
        claims: [],
        patients: [
          {
            patient: { entityIdentifierCode: "QC", entityTypeQualifier: "1", name: "PATIENT" },
            claims: [P_CLAIM],
          },
        ],
      }),
    );
    expect(out).toContain("~SBR*P*18~");
    expect(out).toMatch(/~HL\*3\*2\*23\*0~NM1\*QC\*1\*PATIENT~/u);
    expect(out).not.toContain("~PAT*");
  });

  it("writes a Loop 2320 SBR alone when it carries no relationship, filing code or names", () => {
    const out = text(
      pSpecWithClaim({ ...P_CLAIM, otherSubscribers: [{ payerResponsibilityCode: "S" }] }),
    );
    expect(out).toContain("~SBR*S~LX*1~");
  });

  it("writes SV1 without a unit of measure or diagnosis pointers, and a drug with no CTP", () => {
    const out = text(
      pSpecWithClaim({
        ...P_CLAIM,
        serviceLines: [
          {
            variant: "P",
            procedureQualifier: "HC",
            procedureCode: "99213",
            charge: dec("150.00"),
            units: dec("1"),
            drug: { qualifier: "N4", code: "00000000000" },
          },
        ],
      }),
    );
    expect(out).toContain("~SV1*HC:99213*150.00**1~");
    expect(out).toContain("~LIN**N4*00000000000~");
    expect(out).not.toContain("~CTP*");
  });

  it("writes CTP with a unit of measure and no quantity", () => {
    const out = text(
      pSpecWithClaim({
        ...P_CLAIM,
        serviceLines: [
          { ...P_LINE, drug: { qualifier: "N4", code: "00000000000", unitOfMeasure: "UN" } },
        ],
      }),
    );
    expect(out).toContain("~CTP*****UN~");
  });

  it("writes CTP with a quantity and no unit of measure", () => {
    const out = text(
      pSpecWithClaim({
        ...P_CLAIM,
        serviceLines: [
          { ...P_LINE, drug: { qualifier: "N4", code: "00000000000", quantity: dec("2") } },
        ],
      }),
    );
    expect(out).toContain("~CTP****2~");
  });

  it("writes SV2 without a unit of measure on an institutional line", () => {
    const out = text(
      pSpecWithClaim({
        ...P_CLAIM,
        serviceLines: [
          { variant: "I", revenueCode: "0450", charge: dec("150.00"), units: dec("1") },
        ],
      }),
      build837I,
    );
    expect(out).toContain("~SV2*0450**150.00**1~");
  });

  it("writes a TOO with no surfaces on a dental line", () => {
    const out = text(
      pSpecWithClaim({
        ...P_CLAIM,
        serviceLines: [
          {
            variant: "D",
            procedureQualifier: "AD",
            procedureCode: "D2391",
            charge: dec("150.00"),
            units: dec("1"),
            toothInformation: [{ qualifier: "JP", toothCode: "8" }],
          },
        ],
      }),
      build837D,
    );
    expect(out).toContain("~TOO*JP*8~");
  });

  it("writes an SVD with no procedure or paid units, and no DTP*573 without a date", () => {
    const out = text(
      pSpecWithClaim({
        ...P_CLAIM,
        serviceLines: [
          { ...P_LINE, adjudications: [{ otherPayerId: "PAYER02", amountPaid: dec("100.00") }] },
        ],
      }),
    );
    expect(out).toContain("~SVD*PAYER02*100.00~");
    expect(out).not.toContain("~DTP*573*");
  });

  it("refuses a hole in an adjustment list rather than skipping it", () => {
    // The hole used to be skipped in silence, so the CAS went out without an
    // adjustment the caller's list had a slot for.
    const adjustments = [
      { groupCode: "CO", reasonCode: "45", amount: dec("50.00") },
      undefined,
      { groupCode: "CO", reasonCode: "253", amount: dec("2.00") },
    ] as unknown as readonly Build837AdjustmentInput[];
    expect(() =>
      text(
        pSpecWithClaim({
          ...P_CLAIM,
          serviceLines: [
            {
              ...P_LINE,
              adjudications: [{ otherPayerId: "PAYER02", amountPaid: dec("98.00"), adjustments }],
            },
          ],
        }),
      ),
    ).toThrow(/build837: adjudication\.adjustments\[1\] is an empty list slot/);
  });

  it("writes an N4 with only a postal code, and a PER with only its function code", () => {
    const out = text({
      ...P_SPEC,
      billingProviders: [
        {
          ...P_BILLING,
          provider: {
            ...P_BILLING.provider,
            address: { lines: ["123 BILLING WAY"], postalCode: "44113" },
            contacts: [{ contactFunctionCode: "IC" }],
          },
        },
      ],
    });
    expect(out).toContain("~N3*123 BILLING WAY~N4***44113~");
    expect(out).toContain("~PER*IC~");
  });

  it("writes an N4 with only a city", () => {
    const out = text({
      ...P_SPEC,
      billingProviders: [
        {
          ...P_BILLING,
          provider: { ...P_BILLING.provider, address: { lines: ["1 WAY"], city: "CLEVELAND" } },
        },
      ],
    });
    expect(out).toContain("~N3*1 WAY~N4*CLEVELAND~");
  });

  it("writes an HI quantity in component 6", () => {
    const out = text(
      pSpecWithClaim({
        ...P_CLAIM,
        otherHi: [{ qualifier: "BE", code: "A1", monetaryAmount: dec("500"), quantity: dec("1") }],
      }),
    );
    expect(out).toContain("HI*BE:A1:::500:1~");
  });

  it("expands GS-04 through the century window and passes other shapes through", () => {
    const gs04 = (interchangeDate: string): string | undefined =>
      build837P({ ...P_SPEC, envelope: { ...ENVELOPE, interchangeDate } }).groups[0]?.gs
        .elements[4];
    expect(gs04("990601")).toBe("19990601");
    expect(gs04("260601")).toBe("20260601");
    expect(gs04("2606")).toBe("2606");
    expect(gs04("AB0601")).toBe("AB0601");
  });
});
