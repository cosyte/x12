/**
 * The renamed exports and the former names kept beside them for one minor release.
 *
 * A name a sibling package shares carries the library's name (`X12_FATAL_CODES`,
 * `defineX12Profile`, `x12Profiles`), and a builder's input type ends in `Input`. Each former name
 * stays exported, deprecated, as the same value or the same type, so code that names it keeps
 * compiling until the next minor release removes it.
 */

import { describe, expect, expectTypeOf, it } from "vitest";

import * as arbitraries from "../src/arbitraries/index.js";
import * as root from "../src/index.js";
import * as parse from "../src/parse.js";

import type {
  Build835Input,
  Build835Spec,
  Build837Input,
  Build837Spec,
  BuildTA1Input,
  BuildTA1Spec,
  InterchangeInput,
  InterchangeSpec,
  X12ProfileInput,
  X12ProfileSpec,
} from "../src/index.js";

describe("the renamed runtime exports", () => {
  it("export the prefixed registries from both entry points that carried them", () => {
    for (const entry of [root, parse]) {
      expect(entry.X12_FATAL_CODES.X12_EMPTY_INPUT).toBe("X12_EMPTY_INPUT");
      expect(entry.X12_WARNING_CODES.X12_PRE_005010).toBe("X12_PRE_005010");
    }
  });

  it("keep each former runtime name as the same value", () => {
    const pairs: readonly (readonly [string, unknown, unknown])[] = [
      ["FATAL_CODES", root.FATAL_CODES, root.X12_FATAL_CODES],
      ["WARNING_CODES", root.WARNING_CODES, root.X12_WARNING_CODES],
      ["parse FATAL_CODES", parse.FATAL_CODES, parse.X12_FATAL_CODES],
      ["parse WARNING_CODES", parse.WARNING_CODES, parse.X12_WARNING_CODES],
      ["defineProfile", root.defineProfile, root.defineX12Profile],
      ["profiles", root.profiles, root.x12Profiles],
      ["derive999Spec", root.derive999Spec, root.derive999Input],
      ["deriveTA1Spec", root.deriveTA1Spec, root.deriveTA1Input],
      ["interchangeSpec", arbitraries.interchangeSpec, arbitraries.interchangeInput],
    ];
    for (const [name, former, current] of pairs) {
      expect(current, name).toBeDefined();
      expect(former, name).toBe(current);
    }
  });

  it("keep the parse entry free of every builder-side former name", () => {
    const names = Object.keys(parse);
    for (const name of ["defineProfile", "profiles", "derive999Spec", "deriveTA1Spec"]) {
      expect(names).not.toContain(name);
    }
  });
});

describe("the former builder input type names", () => {
  it("are the same types as the names ending in Input", () => {
    expectTypeOf<Build835Spec>().toEqualTypeOf<Build835Input>();
    expectTypeOf<Build837Spec>().toEqualTypeOf<Build837Input>();
    expectTypeOf<BuildTA1Spec>().toEqualTypeOf<BuildTA1Input>();
    expectTypeOf<InterchangeSpec>().toEqualTypeOf<InterchangeInput>();
    expectTypeOf<X12ProfileSpec>().toEqualTypeOf<X12ProfileInput>();
    expect(true).toBe(true);
  });
});
