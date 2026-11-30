/**
 * The comparison against the independent readers runs under the script names every Cosyte
 * library uses for a conformance run: `conformance` writes the report and `conformance:check`
 * holds the live run to it. The check reads the oracle pins from the `conformance` script, so a
 * second name for the same run would be one more place for the pins to drift.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const REPO_ROOT = join(import.meta.dirname, "..", "..");

const scripts = (
  JSON.parse(readFileSync(join(REPO_ROOT, "package.json"), "utf8")) as {
    scripts: Record<string, string>;
  }
).scripts;

describe("package.json script names", () => {
  it("runs the comparison as conformance, with its oracle pins", () => {
    expect(scripts["conformance"]).toMatch(/^tsx scripts\/differential\.ts --oracle /);
  });

  it("checks the committed report as conformance:check", () => {
    expect(scripts["conformance:check"]).toBe("tsx scripts/differential.ts --check");
  });

  it("keeps no second name for either", () => {
    expect(Object.keys(scripts).filter((name) => name.startsWith("differential"))).toEqual([]);
  });
});
