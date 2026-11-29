/**
 * Every entry that takes raw input reads a plain `Uint8Array` the way it reads a `Buffer` of the
 * same bytes, and two definition-time errors carry a stable `code`.
 */

import { Buffer } from "node:buffer";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  LoopSpecDefinitionError,
  X12ProfileError,
  defineLoopSpec,
  defineX12Profile,
  parse270Inquiries,
  parse276StatusInquiries,
  parse997,
  parse999,
  parseX12,
} from "../src/index.js";

import { buildInterchange } from "./_helpers/envelope.js";

/** A committed fixture under `test/fixtures/`, as text. */
function readFixture(relPath: string): string {
  return readFileSync(join(import.meta.dirname, "fixtures", relPath), "utf8");
}

/** The same bytes as a plain `Uint8Array`, a view into a larger buffer so the offset matters. */
function plainBytes(text: string): Uint8Array {
  const bytes = Buffer.from(text, "latin1");
  const backing = new Uint8Array(bytes.length + 8);
  backing.set(bytes, 4);
  return backing.subarray(4, 4 + bytes.length);
}

describe("raw input as a Uint8Array", () => {
  it("parseX12 reads a Uint8Array as it reads a Buffer of the same bytes", () => {
    const raw = buildInterchange();
    const fromBytes = parseX12(plainBytes(raw));
    expect(fromBytes).toEqual(parseX12(Buffer.from(raw, "latin1")));
    expect(fromBytes.isa.raw).toBe(raw.slice(0, 106));
  });

  it("parse999 and parse997 read a Uint8Array", () => {
    const ack999 = readFixture("ack/999-accept.edi");
    expect(parse999(plainBytes(ack999))).toEqual(parse999(ack999));
    const ack997 = readFixture("ack/997-accept.edi");
    expect(parse997(plainBytes(ack997))).toEqual(parse997(ack997));
  });

  it("parse270Inquiries and parse276StatusInquiries read a Uint8Array", () => {
    const inquiry = readFixture("eligibility/270-canonical.edi");
    expect(parse270Inquiries(plainBytes(inquiry))).toEqual(parse270Inquiries(inquiry));
    const status = readFixture("status/276-canonical.edi");
    expect(parse276StatusInquiries(plainBytes(status))).toEqual(parse276StatusInquiries(status));
  });
});

describe("a code on the definition-time errors", () => {
  it("X12ProfileError carries X12_PROFILE_INVALID", () => {
    let caught: unknown;
    try {
      defineX12Profile({ name: "" });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(X12ProfileError);
    expect((caught as X12ProfileError).code).toBe("X12_PROFILE_INVALID");
  });

  it("LoopSpecDefinitionError carries X12_LOOP_SPEC_INVALID", () => {
    let caught: unknown;
    try {
      defineLoopSpec({ id: "2300", trigger: "clm", segments: [] });
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(LoopSpecDefinitionError);
    expect((caught as LoopSpecDefinitionError).code).toBe("X12_LOOP_SPEC_INVALID");
  });
});
