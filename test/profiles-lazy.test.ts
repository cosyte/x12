/**
 * The built-in profiles are built on first read, not at import: `x12Profiles.availity` and
 * `x12Profiles.bcbsCommon` are own enumerable accessors on the frozen `x12Profiles` object, and every
 * read answers the same frozen profile. Keys, spread, JSON and destructuring see what they saw
 * when the profiles were plain values.
 */

import { describe, expect, it } from "vitest";

import { defineX12Profile, x12Profiles } from "../src/index.js";
import { AVAILITY_SPEC } from "../src/profiles/availity.js";
import { BCBS_COMMON_SPEC } from "../src/profiles/bcbsCommon.js";

describe("the built-in profiles are built on first read", () => {
  it("answers the same frozen profile on every read", () => {
    for (const key of ["availity", "bcbsCommon"] as const) {
      const first = x12Profiles[key];
      expect(x12Profiles[key]).toBe(first);
      expect(Object.isFrozen(first)).toBe(true);
      expect(first.name).toBe(key);
      const d = Object.getOwnPropertyDescriptor(x12Profiles, key);
      expect(d).toHaveProperty("enumerable", true);
      expect(d).toHaveProperty("get");
      expect(d).not.toHaveProperty("value");
    }
    expect(Object.isFrozen(x12Profiles)).toBe(true);
  });

  it("keeps keys, spread, JSON and destructuring as they were", () => {
    expect(Object.keys(x12Profiles)).toEqual(["availity", "bcbsCommon"]);
    const { availity, bcbsCommon } = x12Profiles;
    expect({ ...x12Profiles }).toEqual({ availity, bcbsCommon });
    expect({ ...x12Profiles }.availity).toBe(availity);
    expect(JSON.stringify(x12Profiles)).toBe(JSON.stringify({ availity, bcbsCommon }));
  });

  it("builds each from its spec, as defineX12Profile would describe it", () => {
    expect(x12Profiles.availity.describe()).toEqual(defineX12Profile(AVAILITY_SPEC).describe());
    expect(x12Profiles.bcbsCommon.describe()).toEqual(
      defineX12Profile(BCBS_COMMON_SPEC).describe(),
    );
  });
});
