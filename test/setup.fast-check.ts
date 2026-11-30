/**
 * The fast-check seed for the suite.
 *
 * A pull request and the nightly runs draw a fresh seed each run, so every run explores other
 * cases, and a failure prints the seed and path that replay it. Coverage does not lean on the
 * seed: every branch a property happens to reach is also reached by a test that always reaches
 * it (`test/reader-rare-branches.test.ts` holds the ones only properties used to reach).
 *
 * Two runs pin a seed:
 *
 * - `X12_FUZZ_SEED`, a whole number, replays a run. The nightly jobs set it to their run id and
 *   print it first, so `X12_FUZZ_SEED=<run id> pnpm fuzz` replays a night. A value that is set but
 *   is not a whole number is ignored, and the run draws a fresh seed.
 * - The mutation run (`vitest.mutation.config.ts` sets `X12_MUTATION_RUN`) pins one, because its
 *   score is compared exactly and a fresh seed would move it between runs.
 */
import fc from "fast-check";

/** The seed the mutation run uses. */
const MUTATION_SEED = 0x12c0de;

const seedRaw = process.env["X12_FUZZ_SEED"];
const seedOverride = Number(seedRaw);
// `Number("")` and `Number(" ")` are a finite 0 and `Number("12.5")` is not whole, so a blank or
// fractional value is ignored rather than read as a seed.
const useSeedOverride =
  seedRaw !== undefined && seedRaw.trim() !== "" && Number.isInteger(seedOverride);

if (useSeedOverride) {
  fc.configureGlobal({ seed: seedOverride });
} else if (process.env["X12_MUTATION_RUN"] === "1") {
  fc.configureGlobal({ seed: MUTATION_SEED });
}
