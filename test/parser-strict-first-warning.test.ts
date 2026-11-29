/**
 * Strict mode throws at the first warning as the parser raises it, not after the whole input has
 * been decoded, and the error's `code` is typed to carry either a fatal or a warning code.
 *
 * The timing is observed through the one per-transaction-set call the envelope walk makes into
 * another module: a strict parse that throws at a warning on the ISA has walked no `ST`, so it has
 * recorded no transaction set's start.
 */

import { describe, expect, expectTypeOf, it, vi } from "vitest";

import {
  X12_WARNING_CODES,
  X12ParseError,
  parseX12,
  type X12FatalCode,
  type X12WarningCode,
} from "../src/index.js";

import type * as TransactionStart from "../src/parser/transaction-start.js";

import { buildInterchange } from "./_helpers/envelope.js";

const recorded = vi.hoisted(() => ({ count: 0 }));

vi.mock("../src/parser/transaction-start.js", async (importOriginal) => {
  const original = await importOriginal<typeof TransactionStart>();
  return {
    ...original,
    recordTransactionStart: (...args: Parameters<typeof original.recordTransactionStart>): void => {
      recorded.count += 1;
      original.recordTransactionStart(...args);
    },
  };
});

describe("parseX12 strict mode stops at the first warning", () => {
  it("throws a warning raised on the ISA before it walks any transaction set", () => {
    const raw = buildInterchange({ version: "00401" });
    recorded.count = 0;
    let thrown: unknown;
    try {
      parseX12(raw, { strict: true });
    } catch (err) {
      thrown = err;
    }
    expect(thrown).toBeInstanceOf(X12ParseError);
    expect(thrown instanceof X12ParseError ? thrown.code : undefined).toBe(
      X12_WARNING_CODES.X12_PRE_005010,
    );
    expect(recorded.count).toBe(0);
  });

  it("walks every transaction set of the same input in lenient mode", () => {
    const raw = buildInterchange({ version: "00401" });
    recorded.count = 0;
    const ix = parseX12(raw);
    expect(ix.warnings[0]?.code).toBe(X12_WARNING_CODES.X12_PRE_005010);
    expect(recorded.count).toBeGreaterThan(0);
  });

  it("throws the same warning lenient mode reports first", () => {
    const raw = buildInterchange({ version: "00401" });
    const first = parseX12(raw).warnings[0];
    expect(() => parseX12(raw, { strict: true })).toThrow(
      expect.objectContaining({ code: first?.code, position: first?.position }),
    );
  });
});

describe("X12ParseError.code", () => {
  it("is typed to carry a fatal code or a warning code, with no cast", () => {
    expectTypeOf<X12ParseError["code"]>().toEqualTypeOf<X12FatalCode | X12WarningCode>();
    const fromWarning: X12ParseError["code"] = X12_WARNING_CODES.X12_PRE_005010;
    expect(fromWarning).toBe("X12_PRE_005010");
  });
});
