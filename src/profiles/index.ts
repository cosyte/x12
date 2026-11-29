/**
 * Public barrel for the `@cosyte/x12` profile subsystem. Assembles
 * the `x12Profiles` namespace object and re-exports the public profile API:
 * `defineX12Profile`, `setDefaultProfile`, `getDefaultProfile`,
 * `partitionWarnings`, the `X12ProfileError` class, and the supporting types.
 *
 * Contract (mirrors hl7): individual built-ins are NOT top-level named
 * exports - consumers reach them via `x12Profiles.availity`, `x12Profiles.bcbsCommon`
 * ("availity" is too generic for a top-level export).
 *
 * **Shipped built-ins are intentionally few.** Per the locked hard rule, a
 * built-in profile may only ship quirks grounded in a real Tier-2 fixture
 * demonstrating the deviation. Profiles for `changeHealthcare`, `medicareFFS`,
 * `waystar`, and `trizetto` are not shipped: the current corpus has no fixture
 * exhibiting a parser-relevant deviation unique to them (the Medicare fixtures
 * are canonical `:` baselines, not deviations). They land as corpus accrues;
 * see KNOWN-LIMITATIONS.md.
 */

export { defineProfile, defineX12Profile } from "./define.js";
export { setDefaultProfile, getDefaultProfile } from "./default.js";
export { partitionWarnings } from "./apply.js";
export type { X12WarningPartition } from "./apply.js";
export { X12ProfileError } from "./errors.js";
export type {
  X12ClassifiedQuirk,
  X12Profile,
  X12ProfileConformance,
  X12ProfileConformancePartition,
  X12ProfileDescription,
  X12ProfileEffect,
  X12ProfileQuirk,
  X12ProfileInput,
} from "./types.js";

import { availity } from "./availity.js";
import { bcbsCommon } from "./bcbsCommon.js";
import type { X12Profile } from "./types.js";

/**
 * Namespace object exposing the shipped built-in profiles. Each is authored
 * via the public `defineX12Profile()` API and grounded in a real Tier-2 fixture.
 *
 * @example
 * ```ts
 * import { parseX12, x12Profiles } from "@cosyte/x12";
 * const ix = parseX12(raw, { profile: x12Profiles.availity });
 * ix.profile?.name; // "availity"
 * ```
 */
export const x12Profiles: {
  readonly availity: X12Profile;
  readonly bcbsCommon: X12Profile;
} = Object.freeze({
  // Each is built the first time it is read and the same profile answers every read after it:
  // an own enumerable accessor, so `Object.keys`, spread, `JSON.stringify` and destructuring see
  // the profiles they saw when they were built at import.
  get availity(): X12Profile {
    return availity();
  },
  get bcbsCommon(): X12Profile {
    return bcbsCommon();
  },
});

/**
 * The former name of {@link x12Profiles}, the same object.
 *
 * @deprecated Use `x12Profiles`. This name is removed in the next minor release.
 */
export const profiles: typeof x12Profiles = x12Profiles;
