/**
 * Reader branches that only generated input used to reach. Each case here is a small synthetic
 * document that reaches its branch on every run, so coverage does not depend on which cases a
 * property's seed happens to draw.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  X12_WARNING_CODES,
  get270Inquiry,
  get271Eligibility,
  get835,
  get837Claims,
  parseX12,
} from "../src/index.js";
import type { X12_837Submission, X12Eligibility, X12Inquiry } from "../src/index.js";

const FIXTURE_DIR = join(__dirname, "fixtures", "eligibility");

/** A committed eligibility fixture with one segment replaced or followed by others. */
function edit(name: string, find: string, replace: string): string {
  const raw = readFileSync(join(FIXTURE_DIR, name), "utf8").trimEnd();
  if (!raw.includes(find)) throw new Error(`${name} has no ${find}`);
  return raw.replace(find, replace);
}

function inquiryOf(raw: string): X12Inquiry {
  const ix = parseX12(raw);
  const tx = ix.groups[0]?.transactions[0];
  const inquiry = tx === undefined ? undefined : get270Inquiry(ix.delimiters, tx);
  if (inquiry === undefined) throw new Error("no 270 inquiry");
  return inquiry;
}

function eligibilityOf(raw: string): X12Eligibility {
  const ix = parseX12(raw);
  const tx = ix.groups[0]?.transactions[0];
  const eligibility = tx === undefined ? undefined : get271Eligibility(ix.delimiters, tx);
  if (eligibility === undefined) throw new Error("no 271 eligibility");
  return eligibility;
}

const ISA =
  "ISA*00*          *00*          *ZZ*SUBMITTER      *ZZ*RECEIVER       " +
  "*260601*1200*^*00501*000000001*0*P*:~";

/** A synthetic 837P with one claim, whose body after `HI` is `trailing`. */
function claimsOf(trailing: readonly string[]): X12_837Submission {
  const body = [
    "HL*1**20*1~",
    "NM1*85*2*BILLING CLINIC INC*****XX*1234567890~",
    "HL*2*1*22*0~",
    "SBR*P*18*GROUP123******MB~",
    "NM1*IL*1*TEST*PATIENT*A***MI*MEMBER001~",
    "NM1*PR*2*PAYER ONE*****PI*PAYER01~",
    "CLM*PT-ACCT-900*150***11:B:1*Y*A*Y*Y~",
    "HI*ABK:J20.9~",
    ...trailing,
  ];
  const raw = [
    ISA,
    "GS*HC*SUBMITTER*RECEIVER*20260601*1200*1*X*005010X222A2~",
    "ST*837*0001*005010X222A2~",
    "BHT*0019*00*0123*20260601*1200*CH~",
    "NM1*41*2*SUBMITTER ONE*****46*SUB001~",
    "NM1*40*2*RECEIVER ONE*****46*REC001~",
    ...body,
    `SE*${String(body.length + 5)}*0001~`,
    "GE*1*1~",
    "IEA*1*000000001~",
  ].join("\n");
  const ix = parseX12(raw);
  const tx = ix.groups[0]?.transactions[0];
  const claims = tx === undefined ? undefined : get837Claims(ix.delimiters, tx);
  if (claims === undefined) throw new Error("no 837 submission");
  return claims;
}

describe("get270Inquiry: the rare branches", () => {
  it("detaches a receiver level that names no parent", () => {
    const inquiry = inquiryOf(edit("270-canonical.edi", "HL*2*1*21*1", "HL*2**21*1"));
    expect(inquiry.warnings.map((w) => w.code)).toContain(X12_WARNING_CODES.X12_270_LEVEL_DETACHED);
    expect(inquiry.informationSources[0]?.receivers).toEqual([]);
  });

  it("skips an empty repetition in EQ-01", () => {
    const inquiry = inquiryOf(edit("270-canonical.edi", "EQ*30^35*", "EQ*30^^35*"));
    const request = inquiry.informationSources[0]?.receivers[0]?.subscribers[0]?.inquiries[0];
    expect(request?.serviceTypeCodes.map((s) => s.code)).toEqual(["30", "35"]);
  });
});

describe("get271Eligibility: the rare branches", () => {
  it("keeps the subscriber's first name loop when a second NM1 follows it", () => {
    const eligibility = eligibilityOf(
      edit(
        "271-canonical.edi",
        "NM1*IL*1*DOE*JANE*A***MI*MBR0001",
        "NM1*IL*1*DOE*JANE*A***MI*MBR0001~NM1*IL*1*TEST*JOHN****MI*MBR0002",
      ),
    );
    const subscriber = eligibility.subscribers[0];
    expect(subscriber?.name?.lastName).toBe("DOE");
    expect(subscriber?.name?.firstName).toBe("JANE");
  });
  it("keeps the dependent's first name loop when a second NM1 follows it", () => {
    const eligibility = eligibilityOf(
      edit("271-dependent.edi", "NM1*QC*1*DOE*BABY*C", "NM1*QC*1*DOE*BABY*C~NM1*QC*1*DELTA*JOHN"),
    );
    const dependent = eligibility.subscribers[0]?.dependents[0];
    expect(dependent?.name?.lastName).toBe("DOE");
    expect(dependent?.name?.firstName).toBe("BABY");
  });
});

describe("get837Claims: the rare adjudication branches", () => {
  it("ignores a PAT inside the claim loop", () => {
    const plain = claimsOf([]);
    const withPat = claimsOf(["PAT*19~"]);
    expect(withPat.claims[0]?.subscriber).toEqual(plain.claims[0]?.subscriber);
    expect(withPat.claims[0]?.patient).toEqual(plain.claims[0]?.patient);
  });

  it("opens no adjudication for an SVD that comes before any service line", () => {
    const sub = claimsOf(["SVD*PAYER02*100*HC:99213**1~"]);
    expect(sub.claims).toHaveLength(1);
    expect(sub.claims[0]?.serviceLines).toEqual([]);
  });

  it("records only DTP 573 as the adjudication date", () => {
    const sub = claimsOf([
      "LX*1~",
      "SV1*HC:99213*150*UN*1***1~",
      "SVD*PAYER02*100*HC:99213**1~",
      "DTP*472*D8*20260604~",
    ]);
    const line = sub.claims[0]?.serviceLines[0];
    expect(line?.adjudications[0]?.dateAdjudicated).toBeUndefined();
    expect(line?.dates).toEqual([]);
  });
});

function remitOf(find: string, replace: string): ReturnType<typeof get835> {
  const path = join(__dirname, "fixtures", "remit", "835-carc-rarc-mix.edi");
  const raw = readFileSync(path, "utf8");
  if (!raw.includes(find)) throw new Error(`835-carc-rarc-mix.edi has no ${find}`);
  const ix = parseX12(raw.replace(find, replace));
  const tx = ix.groups[0]?.transactions[0];
  if (tx === undefined) throw new Error("no 835 transaction");
  return get835(ix.delimiters, tx);
}

describe("get835: the rare party branches", () => {
  it("reads a payer N4 that no N3 came before", () => {
    const remit = remitOf("N3*9 REMARK BLVD~", "");
    expect(remit?.payer?.address?.lines).toEqual([]);
    expect(remit?.payer?.address?.city).toBe("ANYTOWN");
  });

  it("reads a payee N4 that no N3 came before", () => {
    const remit = remitOf("N3*4 RENDERING WAY~", "");
    expect(remit?.payee?.address?.lines).toEqual([]);
    expect(remit?.payee?.address?.city).toBe("ANYTOWN");
  });

  it("sets no service period from a claim DTM other than 232 or 233", () => {
    const remit = remitOf(
      "NM1*82*2*RENDERING CLINIC*****XX*3333333333~",
      "NM1*82*2*RENDERING CLINIC*****XX*3333333333~DTM*050*20260619~",
    );
    expect(remit?.claims[0]?.servicePeriodStart).toBeUndefined();
    expect(remit?.claims[0]?.servicePeriodEnd).toBeUndefined();
  });

  it("keeps the payer's city, state and postal code when a second N4 leaves them out", () => {
    const raw = readFileSync(
      join(__dirname, "fixtures", "remit", "835-carc-rarc-mix.edi"),
      "utf8",
    ).replace("N4*ANYTOWN*OH*44120", "N4*ANYTOWN*OH*44120~N4****US");
    const ix = parseX12(raw);
    const tx = ix.groups[0]?.transactions[0];
    if (tx === undefined) throw new Error("no 835 transaction");
    const remit = get835(ix.delimiters, tx);
    expect(remit?.payer?.address?.city).toBe("ANYTOWN");
    expect(remit?.payer?.address?.state).toBe("OH");
    expect(remit?.payer?.address?.postalCode).toBe("44120");
    expect(remit?.payer?.address?.countryCode).toBe("US");
  });
});
