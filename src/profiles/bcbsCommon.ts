/**
 * Built-in `bcbsCommon` profile - the lowest-common-denominator BCBS
 * envelope quirk. Authored via the public `defineX12Profile()` API; use via
 * `parseX12(raw, { profile: x12Profiles.bcbsCommon })`.
 *
 * Each BCBS plan still ships its own companion guide - this is a documented
 * starting point, not a complete BCBS edit set. The one quirk here is
 * grounded in `test/fixtures/envelope/bcbs-subelement.edi` (see
 * `test/parser-envelope.test.ts`), which uses a backslash component separator
 * (ISA-16 = `\`) instead of the common `:`. The parser detects ISA-16 from
 * its fixed byte position and handles this losslessly; the profile documents
 * that BCBS senders may diverge from the `:` most consumers assume.
 */

import { defineBuiltInProfile } from "./define.js";
import type { X12Profile, X12ProfileInput } from "./types.js";

/** The spec bcbsCommon is defined from, for the test that holds it equal to `defineX12Profile` of it. @internal */
export const BCBS_COMMON_SPEC: X12ProfileInput = {
  name: "bcbsCommon",
  description:
    "Lowest-common-denominator BCBS envelope quirks - a documented starting point, not a complete plan-specific edit set",
  quirks: [
    {
      id: "backslash-component-separator",
      effect: "relaxes",
      summary:
        "ISA-16 component (sub-element) separator is a backslash `\\`, not the commonly-assumed `:`.",
      fixture: "envelope/bcbs-subelement.edi",
      sourceCategory: "BCBS plan companion guides - non-colon ISA-16 sub-element separator",
      // Recorded judgment, read against 45 CFR 162.915(a) to (d). ISA-16 is
      // the interchange element whose whole job is to DECLARE the component
      // separator, and the sender states its choice there, in band. Using `\`
      // rather than `:` changes no definition, data condition or use of any
      // element, adds nothing to the maximum defined data set, and uses no
      // code marked "not used", so none of the four prohibitions is engaged.
      conformance: "permitted",
    },
  ],
};

/** The profile {@link bcbsCommon} answers, once it has been built. */
let bcbsCommonBuilt: X12Profile | undefined;

/**
 * Built-in BCBS common-denominator profile. See file header for grounding;
 * use via `parseX12(raw, { profile: x12Profiles.bcbsCommon })`.
 *
 * @example
 * ```ts
 * import { parseX12, x12Profiles } from "@cosyte/x12";
 * const ix = parseX12(raw, { profile: x12Profiles.bcbsCommon });
 * ix.profile?.describe().relaxes.map((q) => q.id);
 * ```
 */
export function bcbsCommon(): X12Profile {
  // Built on the first read of `x12Profiles.bcbsCommon`, not at import, and kept only once the build
  // has returned, so every read after it answers the same frozen profile.
  bcbsCommonBuilt ??= defineBuiltInProfile(BCBS_COMMON_SPEC);
  return bcbsCommonBuilt;
}
