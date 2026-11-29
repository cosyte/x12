/**
 * Typed model for an X12 005010X221A1 835 Healthcare Claim Payment/Advice
 * (ERA). The shape is the public contract of `get835()` - adding fields is
 * backward-compatible; renaming fields is breaking. All monetary fields
 * are {@link "../../decimal.js".X12Decimal} (NEVER `number` - float
 * arithmetic destroys cents on a real-world remit).
 *
 * Spec source: WPC TR3 `005010X221A1` - Healthcare Claim Payment/Advice
 * (835). Segment-level references in JSDoc are 1-indexed against that TR3.
 */

import type { X12Decimal } from "../../decimal.js";
import type { X12ParseWarning } from "../../parser/warnings.js";

/**
 * The top-level result returned by {@link "./get-835.js".get835}. Carries
 * the payment header (BPR), the trace (TRN), payer + payee identification
 * (Loop 1000A/1000B), every claim payment loop (Loop 2100 → Loop 2110),
 * provider-level adjustments (PLB), and every warning surfaced during the
 * walk - including the safety-critical {@link
 * "../../parser/warnings.js".X12_WARNING_CODES.X12_835_REMIT_BALANCE_MISMATCH}.
 *
 * @example
 * ```ts
 * import { parseX12, get835 } from "@cosyte/x12";
 * const ix = parseX12(raw);
 * const tx = ix.groups[0]?.transactions.find((t) => t.st.elements[1] === "835");
 * if (tx !== undefined) {
 *   const remit = get835(ix.delimiters, tx);
 *   remit.payment.totalActualPayment.toString();
 *   for (const claim of remit.claims) {
 *     claim.totalChargeAmount.toString();
 *     claim.totalPaymentAmount.toString();
 *   }
 * }
 * ```
 */
export interface X12Remittance {
  readonly payment: X12RemitPaymentHeader;
  readonly traces: readonly X12RemitTrace[];
  readonly payer: X12RemitParty | undefined;
  readonly payee: X12RemitParty | undefined;
  readonly claims: readonly X12RemitClaim[];
  readonly providerAdjustments: readonly X12RemitProviderAdjustment[];
  readonly warnings: readonly X12ParseWarning[];
}

/**
 * Decoded BPR - Financial Information / payment header. The PAYMENT
 * MOVEMENT primitive: actual payment amount, credit/debit flag, method
 * (`ACH`/`CHK`/`NON`/`BOP`/`FWT`), payment date. **`totalActualPayment`
 * is the sum the bank actually moved**, and `BPR-02 === Σ(claim CLP-04) -
 * Σ(PLB amounts)` is the top-level balance invariant, with each PLB amount
 * in its raw EDI sign (a positive amount is a take-back).
 *
 * @example
 * ```ts
 * import type { X12RemitPaymentHeader } from "@cosyte/x12";
 * declare const p: X12RemitPaymentHeader;
 * p.totalActualPayment?.toString(); // "945.00", or undefined if none decoded
 * p.method;                         // "ACH"
 * p.paymentDate;                    // "20260601" (CCYYMMDD, verbatim)
 * ```
 */
export interface X12RemitPaymentHeader {
  readonly transactionHandlingCode: string;
  /**
   * BPR-02, the amount the bank actually moved. `undefined` where this library decoded no value
   * from that element - it was absent or empty, or it held bytes that do
   * not decode as a decimal (which also emits `X12_UNPARSEABLE_DECIMAL` at
   * its `elementIndex`). Through `0.0.12` both cases read
   * `X12Decimal.ZERO`, indistinguishable from an amount of zero the sender
   * did state, and the balance invariants summed that fabricated zero.
   */
  readonly totalActualPayment: X12Decimal | undefined;
  /**
   * BPR-03 credit/debit flag. Spec-defined values: `"C"` (credit - money
   * to provider, the normal case) or `"D"` (debit - refund / chargeback,
   * uncommon). The field is typed as `string` to preserve verbatim any
   * non-spec value from a quirky payer; consumers branching on it should
   * compare against the literals.
   */
  readonly creditDebitFlag: string;
  readonly method: string;
  readonly paymentFormatCode: string | undefined;
  readonly paymentDate: string;
}

/**
 * Decoded TRN - Reassociation Trace Number. Pairs the 835 to the
 * originating payer's payment artifact (ACH trace, check number) so a
 * cash-poster can reconcile. `referenceId` is the trace number a bank
 * statement / ACH addenda will carry; `originatingCompanyId` is the
 * payer's CMS-assigned (or proprietary) routing identifier.
 *
 * @example
 * ```ts
 * import type { X12RemitTrace } from "@cosyte/x12";
 * declare const t: X12RemitTrace;
 * t.traceTypeCode;             // "1" - Current Transaction Trace Numbers
 * t.referenceId;               // e.g. "12345" (verbatim)
 * t.originatingCompanyId;      // e.g. "1512345678"
 * ```
 */
export interface X12RemitTrace {
  readonly traceTypeCode: string;
  readonly referenceId: string;
  readonly originatingCompanyId: string | undefined;
  readonly originatingCompanySupplementalCode: string | undefined;
}

/**
 * Decoded Loop 1000A (Payer Identification) or Loop 1000B (Payee
 * Identification) party. The shape is uniform across both loops so a
 * consumer can iterate by role. PHI surface here: payer/payee names +
 * addresses + contact info are PII (payee may be an individual provider)
 * but NOT PHI in the §164.514 sense - patient identity lives on the
 * per-claim level.
 *
 * @example
 * ```ts
 * import type { X12RemitParty } from "@cosyte/x12";
 * declare const payer: X12RemitParty;
 * payer.name;     // "PAYER NAME", synthetic
 * payer.idCode;   // "12345", synthetic (NAIC / NPI / payer ID, verbatim)
 * ```
 */
export interface X12RemitParty {
  readonly entityIdentifierCode: string;
  readonly name: string;
  readonly idQualifier: string | undefined;
  readonly idCode: string | undefined;
  readonly address: X12RemitAddress | undefined;
  readonly additionalIdentifiers: readonly X12RemitReference[];
  readonly contacts: readonly X12RemitContact[];
}

/**
 * Decoded N3 + N4 address block attached to a party. `lines` is the N3
 * address lines (1-2 entries); `city`/`state`/`postalCode` come from N4.
 * All fields verbatim - no normalization (no proper-casing, no
 * postal-code canonicalization).
 *
 * @example
 * ```ts
 * import type { X12RemitAddress } from "@cosyte/x12";
 * declare const a: X12RemitAddress;
 * a.lines[0];     // "123 PAYER WAY"
 * a.city;         // "ANYTOWN", synthetic
 * a.state;        // "OH"
 * a.postalCode;   // "44113", synthetic
 * ```
 */
export interface X12RemitAddress {
  readonly lines: readonly string[];
  readonly city: string | undefined;
  readonly state: string | undefined;
  readonly postalCode: string | undefined;
  readonly countryCode: string | undefined;
}

/**
 * Decoded REF segment - additional identifier (Tax ID, payer ID,
 * supplemental). `qualifier` is the X12 reference-identification
 * qualifier (`"2U"` payer ID, `"TJ"` Tax ID, `"EV"` participant
 * receiver, `"D9"` claim number, …); `value` is the verbatim ID. Used on
 * payer / payee loops and on per-claim contexts.
 *
 * @example
 * ```ts
 * import type { X12RemitReference } from "@cosyte/x12";
 * declare const r: X12RemitReference;
 * r.qualifier; // "TJ"
 * r.value;     // "123456789", synthetic
 * ```
 */
export interface X12RemitReference {
  readonly qualifier: string;
  readonly value: string;
  readonly description: string | undefined;
}

/**
 * Decoded PER contact segment. `contactFunctionCode` = `"BL"`
 * (Technical), `"CX"` (Payers' Claim Office), etc.; each contact may
 * carry up to 3 communication channels (TE/EX/EM/FX).
 *
 * @example
 * ```ts
 * import type { X12RemitContact } from "@cosyte/x12";
 * declare const c: X12RemitContact;
 * c.contactFunctionCode;       // "BL"
 * c.name;                       // "JANE COORDINATOR", synthetic
 * c.communications[0]?.qualifier; // "TE"
 * c.communications[0]?.value;     // "5555550101", synthetic
 * ```
 */
export interface X12RemitContact {
  readonly contactFunctionCode: string;
  readonly name: string | undefined;
  readonly communications: readonly { readonly qualifier: string; readonly value: string }[];
}

/**
 * Decoded Loop 2100 - Claim Payment Information. The clinical-claim
 * unit: one provider-billed claim adjudicated by the payer. **Carries
 * the per-claim balance invariant** (`totalPaymentAmount +
 * patientResponsibilityAmount + Σ(claim-level adjustments) ===
 * totalChargeAmount`); a mismatch fires
 * `X12_835_REMIT_BALANCE_MISMATCH` and is NEVER silently rebalanced.
 *
 * PHI surface: `patientControlNumber` (provider's account number),
 * `payerClaimControlNumber`, the patient name on NM1*QC, and member ID
 * on NM1*IL all carry PHI; the parser surfaces them verbatim, never
 * echoes them in warnings, and never normalizes.
 *
 * @example
 * ```ts
 * import type { X12RemitClaim } from "@cosyte/x12";
 * declare const c: X12RemitClaim;
 * c.patientControlNumber;          // "PT-ACCT-001", synthetic
 * c.totalChargeAmount?.toString();  // "500.00", or undefined if none decoded
 * c.totalPaymentAmount?.toString(); // "450.00", or undefined if none decoded
 * c.claimStatusCode;               // "1"
 * c.claimStatusDescription;        // undefined: the CLP-02 list ships no description text
 * c.serviceLines.length;           // count of SVC loops
 * ```
 */
export interface X12RemitClaim {
  readonly patientControlNumber: string;
  readonly claimStatusCode: string;
  readonly claimStatusDescription: string | undefined;
  /**
   * CLP-03, the total submitted charge. `undefined` where this library decoded no value
   * from that element - it was absent or empty, or it held bytes that do
   * not decode as a decimal (which also emits `X12_UNPARSEABLE_DECIMAL` at
   * its `elementIndex`). Through `0.0.12` both cases read
   * `X12Decimal.ZERO`, indistinguishable from an amount of zero the sender
   * did state, and the balance invariants summed that fabricated zero.
   */
  readonly totalChargeAmount: X12Decimal | undefined;
  /**
   * CLP-04, the total amount paid on the claim. `undefined` where this library decoded no value
   * from that element - it was absent or empty, or it held bytes that do
   * not decode as a decimal (which also emits `X12_UNPARSEABLE_DECIMAL` at
   * its `elementIndex`). Through `0.0.12` both cases read
   * `X12Decimal.ZERO`, indistinguishable from an amount of zero the sender
   * did state, and the balance invariants summed that fabricated zero.
   */
  readonly totalPaymentAmount: X12Decimal | undefined;
  /**
   * CLP-05, the patient responsibility amount. `undefined` where this library decoded no value
   * from that element - it was absent or empty, or it held bytes that do
   * not decode as a decimal (which also emits `X12_UNPARSEABLE_DECIMAL` at
   * its `elementIndex`). Through `0.0.12` both cases read
   * `X12Decimal.ZERO`, indistinguishable from an amount of zero the sender
   * did state, and the balance invariants summed that fabricated zero.
   */
  readonly patientResponsibilityAmount: X12Decimal | undefined;
  readonly claimFilingIndicatorCode: string | undefined;
  readonly payerClaimControlNumber: string | undefined;
  readonly facilityTypeCode: string | undefined;
  readonly claimFrequencyCode: string | undefined;
  readonly adjustments: readonly X12RemitAdjustment[];
  readonly patient: X12RemitPerson | undefined;
  readonly subscriber: X12RemitPerson | undefined;
  readonly correctedPatient: X12RemitPerson | undefined;
  readonly serviceProvider: X12RemitProvider | undefined;
  readonly renderingProvider: X12RemitProvider | undefined;
  readonly servicePeriodStart: string | undefined;
  readonly servicePeriodEnd: string | undefined;
  readonly references: readonly X12RemitReference[];
  readonly amounts: readonly X12RemitAmount[];
  readonly remarks: readonly X12RemitRemark[];
  readonly serviceLines: readonly X12RemitServiceLine[];
}

/**
 * Decoded CAS adjustment. One CAS segment carries up to 6 adjustment
 * triples (reason code + amount + optional quantity) all under the same
 * `groupCode` (CAS-01). The walker flattens these so each
 * {@link X12RemitAdjustment} is ONE adjustment, not one segment.
 *
 * **`groupCode` is the safety primitive** - see
 * {@link "../../code-lists/cagc.js".CLAIM_ADJUSTMENT_GROUP_CODES}. `CO`
 * = provider write-off; `PR` = patient owes; `OA` / `PI` = other / payer
 * edit. `reasonCode` is the CARC value (verbatim); `reasonDescription`
 * is `undefined`, because the CARC list ships no description text (its
 * redistribution record is `"license-required"`). To show your own text,
 * call `lookupCarc(a.reasonCode, { descriptions })` with a table you hold.
 *
 * @example
 * ```ts
 * import type { X12RemitAdjustment } from "@cosyte/x12";
 * declare const a: X12RemitAdjustment;
 * a.groupCode;             // "PR" (the patient owes it)
 * a.reasonCode;            // "1"
 * a.reasonDescription;     // undefined (no description text ships for CARC)
 * a.amount?.toString();    // "50.00", or undefined if none decoded
 * ```
 */
export interface X12RemitAdjustment {
  readonly groupCode: string;
  readonly reasonCode: string;
  readonly reasonDescription: string | undefined;
  /**
   * The CAS adjustment amount for this triple. `undefined` where this library decoded no value
   * from that element - it was absent or empty, or it held bytes that do
   * not decode as a decimal (which also emits `X12_UNPARSEABLE_DECIMAL` at
   * its `elementIndex`). Through `0.0.12` both cases read
   * `X12Decimal.ZERO`, indistinguishable from an amount of zero the sender
   * did state, and the balance invariants summed that fabricated zero.
   */
  readonly amount: X12Decimal | undefined;
  readonly quantity: X12Decimal | undefined;
}

/**
 * Decoded NM1 person - patient, subscriber, or corrected patient. The
 * `idQualifier` distinguishes member ID (`MI`), Social Security
 * (`34` - rare, regulated), payer ID, etc. PHI surface: every field on
 * a person model carries PHI.
 *
 * @example
 * ```ts
 * import type { X12RemitPerson } from "@cosyte/x12";
 * declare const p: X12RemitPerson;
 * p.entityIdentifierCode; // "QC" patient / "IL" insured / "74" corrected patient
 * p.lastName;             // verbatim
 * p.idQualifier;          // "MI"
 * p.idCode;               // "MEMBER123", synthetic
 * ```
 */
export interface X12RemitPerson {
  readonly entityIdentifierCode: string;
  readonly lastName: string | undefined;
  readonly firstName: string | undefined;
  readonly middleName: string | undefined;
  readonly suffix: string | undefined;
  readonly idQualifier: string | undefined;
  readonly idCode: string | undefined;
}

/**
 * Decoded NM1 provider - service provider (`82`), rendering provider
 * (`82` in some contexts), crossover carrier (`TT`), other payer
 * (`PR` / `GB`), etc. Same shape as a person but the qualifier semantics
 * are organizational.
 *
 * @example
 * ```ts
 * import type { X12RemitProvider } from "@cosyte/x12";
 * declare const r: X12RemitProvider;
 * r.entityIdentifierCode; // "82" service provider
 * r.name;                 // "RENDERING PROVIDER INC", synthetic
 * r.idQualifier;          // "XX" (NPI)
 * r.idCode;               // "1234567890", synthetic
 * ```
 */
export interface X12RemitProvider {
  readonly entityIdentifierCode: string;
  readonly name: string | undefined;
  readonly idQualifier: string | undefined;
  readonly idCode: string | undefined;
}

/**
 * Decoded AMT segment - supplemental claim or service amount (allowed
 * charge, late filing penalty, capitation payment, etc.). `qualifier`
 * names which amount (`AU` coverage amount, `B6` allowed actual, …).
 * Surfaced verbatim; never folded into the balance invariant (which
 * checks only CLP / CAS / PLB / SVC fields).
 *
 * @example
 * ```ts
 * import type { X12RemitAmount } from "@cosyte/x12";
 * declare const a: X12RemitAmount;
 * a.qualifier; // "B6"
 * a.amount.toString(); // "450.00"
 * ```
 */
export interface X12RemitAmount {
  readonly qualifier: string;
  readonly amount: X12Decimal;
}

/**
 * Decoded remark segment (LQ at claim or service level). `system` is the
 * LQ-01 industry code system (`"HE"` healthcare remark codes /
 * RARC, `"RX"` reject-reason, etc.); `code` is the verbatim value;
 * `description` comes from the bundled RARC snapshot for `HE` codes,
 * `undefined` otherwise. Unknown HE codes also emit
 * `X12_UNKNOWN_RARC`.
 *
 * @example
 * ```ts
 * import type { X12RemitRemark } from "@cosyte/x12";
 * declare const r: X12RemitRemark;
 * r.system;        // "HE"
 * r.code;          // "N4"
 * r.description;   // "Missing/incomplete/invalid prior insurance carrier(s) EOB."
 * ```
 */
export interface X12RemitRemark {
  readonly system: string;
  readonly code: string;
  readonly description: string | undefined;
}

/**
 * Decoded Loop 2110 - Service Payment Information. One per service line
 * adjudicated. Line-level CAS adjustments enter two balance invariants:
 * this line's own `SVC-02 === SVC-03 + Σ(line CAS)`, and the parent claim's
 * `CLP-03 === CLP-04 + Σ(claim CAS + line CAS)`. A mismatch in either fires
 * `X12_835_REMIT_BALANCE_MISMATCH`.
 *
 * `productServiceIdQualifier` is the SVC-01-1 procedure-code system
 * (`HC` HCPCS/CPT, `AD` ADA dental, `N4` NDC, `WK` Advanced Billing
 * Concepts, `IV` HIPPS rate code, …); `productServiceId` is the verbatim
 * code. The qualifier governs interpretation - **misreading it picks
 * the wrong code system** and corrupts the clinical context.
 *
 * X221A1 is reported to default an absent SVC-05 to one (secondhand, via
 * X12's RFI #2163 - this library has not read the TR3). This reader does
 * **not** apply that default, because fabricating a count the sender did not
 * send is inventing data. Apply it yourself if you want it.
 *
 * **`undefined` on either quantity means "not decoded", not "absent".** The
 * element may have been missing, or present and unparseable as a decimal -
 * the two are not distinguished here and neither raises a warning. Read the
 * verbatim element off `tx.segments` if you need to tell them apart.
 *
 * @example
 * ```ts
 * import type { X12RemitServiceLine } from "@cosyte/x12";
 * declare const s: X12RemitServiceLine;
 * s.productServiceIdQualifier; // "HC"
 * s.productServiceId;          // "99213"
 * s.chargeAmount?.toString();  // "150.00", or undefined if none decoded
 * s.paymentAmount?.toString(); // "135.00", or undefined if none decoded
 * ```
 */
export interface X12RemitServiceLine {
  readonly productServiceIdQualifier: string;
  readonly productServiceId: string;
  readonly modifiers: readonly string[];
  /**
   * SVC-02, the line's submitted charge. `undefined` where this library decoded no value
   * from that element - it was absent or empty, or it held bytes that do
   * not decode as a decimal (which also emits `X12_UNPARSEABLE_DECIMAL` at
   * its `elementIndex`). Through `0.0.12` both cases read
   * `X12Decimal.ZERO`, indistinguishable from an amount of zero the sender
   * did state, and the balance invariants summed that fabricated zero.
   */
  readonly chargeAmount: X12Decimal | undefined;
  /**
   * SVC-03, the amount paid on the line. `undefined` where this library decoded no value
   * from that element - it was absent or empty, or it held bytes that do
   * not decode as a decimal (which also emits `X12_UNPARSEABLE_DECIMAL` at
   * its `elementIndex`). Through `0.0.12` both cases read
   * `X12Decimal.ZERO`, indistinguishable from an amount of zero the sender
   * did state, and the balance invariants summed that fabricated zero.
   */
  readonly paymentAmount: X12Decimal | undefined;
  /** SVC-04 - NUBC revenue code. Absent on a professional line. */
  readonly revenueCode: string | undefined;
  /** SVC-05 - Units of Service Paid Count: what the payer adjudicated. */
  readonly paidUnitsOfService: X12Decimal | undefined;
  /**
   * SVC-07 - Original Units of Service Count: the units as SUBMITTED. Sent
   * only when they differ from the paid count in SVC-05, so `undefined` here
   * does NOT mean zero submitted units - it means "same as paid".
   */
  readonly originalUnitsOfService: X12Decimal | undefined;
  readonly originalServiceId: string | undefined;
  readonly originalServiceIdQualifier: string | undefined;
  readonly serviceDateStart: string | undefined;
  readonly serviceDateEnd: string | undefined;
  readonly adjustments: readonly X12RemitAdjustment[];
  readonly references: readonly X12RemitReference[];
  readonly amounts: readonly X12RemitAmount[];
  readonly remarks: readonly X12RemitRemark[];
}

/**
 * Decoded PLB - Provider-Level Adjustment. Off-claim adjustments
 * (recoupments, interest, capitation, write-offs) that move money at
 * the provider level, not the claim level. Each PLB segment carries up
 * to 6 adjustment triples (reason + amount); the walker flattens these
 * so each {@link X12RemitProviderAdjustment} is one adjustment.
 *
 * **Sign convention:** a POSITIVE PLB amount REDUCES the provider's
 * payment (recoupment / take-back); a NEGATIVE PLB amount ADDS to the
 * payment (interest / advance payment). The 835 balance invariant
 * `BPR-02 === Σ(claim CLP-04) - Σ(PLB amounts)` subtracts the amounts as
 * the wire states them, so a positive PLB lowers BPR-02 and a negative one
 * raises it.
 *
 * `reasonCode` is the adjustment reason code, the first component of the
 * PLB composite (e.g. `WO`, withholding); `subCode` is its optional second
 * component, the reference identifier (e.g. `123456`, the claim the
 * withholding relates to). A composite sent as `WO:123456` reads as
 * `reasonCode: "WO"` and `subCode: "123456"`.
 *
 * @example
 * ```ts
 * import type { X12RemitProviderAdjustment } from "@cosyte/x12";
 * declare const p: X12RemitProviderAdjustment;
 * p.providerId;      // "1234567890" (NPI)
 * p.fiscalPeriodDate; // "20261231"
 * p.reasonCode;       // "WO" (withholding)
 * p.subCode;          // "123456" (related-claim reference)
 * p.amount?.toString();// "50.00", or undefined if none decoded
 * ```
 */
export interface X12RemitProviderAdjustment {
  readonly providerId: string;
  readonly fiscalPeriodDate: string;
  readonly reasonCode: string;
  readonly subCode: string | undefined;
  /**
   * The PLB adjustment amount, with its raw EDI sign. `undefined` where this library decoded no value
   * from that element - it was absent or empty, or it held bytes that do
   * not decode as a decimal (which also emits `X12_UNPARSEABLE_DECIMAL` at
   * its `elementIndex`). Through `0.0.12` both cases read
   * `X12Decimal.ZERO`, indistinguishable from an amount of zero the sender
   * did state, and the balance invariants summed that fabricated zero.
   */
  readonly amount: X12Decimal | undefined;
}
