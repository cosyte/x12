/**
 * `scripts/phi-scan.ts`: this repository's caller of the shared PHI scan engine in
 * `@cosyte/script-utils/phi-scan`, and the X12 field detector it adds.
 *
 * The engine's own mechanics (enumeration, the index union, symbolic links, gitlinks, unmerged
 * paths, the completeness refusals, `--allow-fixture` and its log) are tested where the engine
 * lives. What is tested here is what this repository decides: which X12 fields are read and under
 * which rule, the scope of each route, the exit codes, and that no report carries the text that
 * matched.
 *
 * Every violator payload below is assembled at run time (`seg`), because `test/` is a scan root:
 * a violator written as one literal run of segment text would red the gate over this file.
 */

import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
  readFileSync,
  symlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import type { AllowList, PhiDetectorInput, PhiFinding } from "@cosyte/script-utils/phi-scan";
import { afterAll, describe, expect, it, vi } from "vitest";

import { x12FieldDetector } from "../../scripts/phi-scan.js";

const REPO_ROOT = process.cwd();
const SCANNER_PATH = join(REPO_ROOT, "scripts", "phi-scan.ts");

/** Each case below that spawns the scanner starts node and git several times. */
vi.setConfig({ testTimeout: 30_000 });

const ISA =
  "ISA*00*          *00*          *ZZ*SUBMITTER      *ZZ*RECEIVER       *260601*1200*^*00501*000000001*0*P*:~";

/** One segment, assembled so this file holds no literal run of violator segment text. */
function seg(...elements: string[]): string {
  return `${elements.join("*")}~`;
}

function interchange(...bodySegments: string[]): string {
  return [
    ISA,
    seg("GS", "HC", "SUBMITTER", "RECEIVER", "20260601", "1200", "1", "X", "005010X222A2"),
    ...bodySegments,
  ].join("\n");
}

/** A TypeScript source holding the segments in a double-quoted string literal. */
function inlineSource(...bodySegments: string[]): string {
  return `export const raw = "${bodySegments.join("")}";\n`;
}

/** An allow-list with only the tokens a case names. */
function allowList(entries: Partial<Record<keyof AllowList, readonly string[]>> = {}): AllowList {
  const set = (k: keyof AllowList): Set<string> => new Set(entries[k] ?? []);
  return {
    names: set("names"),
    dobs: set("dobs"),
    ids: set("ids"),
    emailDomains: set("emailDomains"),
    addresses: set("addresses"),
    cities: set("cities"),
    zips: set("zips"),
    phones: set("phones"),
    emails: set("emails"),
    fileEmails: new Map(),
    personNames: set("personNames"),
    personNamePrefixes: set("personNamePrefixes"),
    dates: set("dates"),
  };
}

/** The names the fixtures below use for every party that is not the violator. */
const FILLER_NAMES = ["TEST", "PATIENT", "BILLER", "CLINIC"];

function detect(
  path: string,
  text: string,
  allow: AllowList = allowList({ names: FILLER_NAMES }),
): readonly PhiFinding[] {
  const input: PhiDetectorInput = { path, text, bytes: Buffer.from(text, "utf8"), allow };
  return x12FieldDetector.detect(input);
}

/** `place:rule` for each finding, sorted, so a case reads as the set it expects. */
function found(findings: readonly PhiFinding[]): string[] {
  return findings.map((f) => `${f.place}:${f.rule}`).sort();
}

const SSN_DIGITS = ["987", "65", "4321"].join("");

/** Every violator the detector owns, with the finding it must raise. */
const VIOLATORS: readonly { label: string; segment: string; expect: string }[] = [
  {
    label: "a person name",
    segment: seg("NM1", "IL", "1", "SMITH", "", "", "", "", "MI", "MEMBER001"),
    expect: "NM1:name",
  },
  {
    label: "a member id of no synthetic shape",
    segment: seg("NM1", "IL", "1", "TEST", "PATIENT", "", "", "", "MI", "W123456789"),
    expect: "NM1:identifier",
  },
  {
    label: "an SSN id (qualifier 34)",
    segment: seg("NM1", "IL", "1", "TEST", "PATIENT", "", "", "", "34", SSN_DIGITS),
    expect: "NM1:ssn",
  },
  {
    label: "an NPI of no synthetic shape",
    segment: seg("NM1", "82", "2", "CLINIC", "", "", "", "", "XX", "1992743851"),
    expect: "NM1:provider-id",
  },
  {
    label: "a contact name",
    segment: seg("PER", "IC", "JOHNSON", "TE", "5555550101"),
    expect: "PER:name",
  },
  {
    label: "a phone with no 555",
    segment: seg("PER", "IC", "BILLER", "TE", "1234567890"),
    expect: "PER:phone",
  },
  {
    label: "a 555 phone outside the block set aside for fiction",
    segment: seg("PER", "IC", "BILLER", "TE", ["555", "123", "4567"].join("")),
    expect: "PER:phone",
  },
  {
    label: "a date of birth",
    segment: seg("DMG", "D8", "19771103", "M"),
    expect: "DMG:birth-date",
  },
  {
    label: "a date of birth with no qualifier",
    segment: seg("DMG", "", "19771103", "M"),
    expect: "DMG:birth-date",
  },
  {
    label: "a DTP service date before 2024",
    segment: seg("DTP", "472", "D8", "20190601"),
    expect: "DTP:date",
  },
  { label: "a DTM date before 2024", segment: seg("DTM", "405", "20180101"), expect: "DTM:date" },
  {
    label: "a BHT date before 2024",
    segment: seg("BHT", "0019", "00", "1", "20170101", "1200", "CH"),
    expect: "BHT:date",
  },
  {
    label: "an undashed SSN after REF SY",
    segment: seg("REF", "SY", SSN_DIGITS),
    expect: "REF:ssn",
  },
];

describe("the X12 field detector", () => {
  for (const v of VIOLATORS) {
    it(`flags ${v.label} in an interchange file`, () => {
      expect(found(detect("test/fixtures/v.edi", interchange(v.segment)))).toEqual([v.expect]);
    });

    it(`flags ${v.label} in a string literal of a TypeScript source`, () => {
      expect(found(detect("test/v.test.ts", inlineSource(v.segment)))).toEqual([v.expect]);
    });
  }

  it("returns nothing for a fixture whose every value is synthetic", () => {
    const clean = interchange(
      seg("NM1", "IL", "1", "TEST", "PATIENT", "", "", "", "MI", "MEMBER001"),
      seg("PER", "IC", "TEST", "TE", "5555550101"),
      seg("DTP", "472", "D8", "20260601"),
    );
    expect(
      detect("test/fixtures/clean.edi", clean, allowList({ names: ["TEST", "PATIENT"] })),
    ).toEqual([]);
  });

  it("clears what the allow-list declares, each tag for its own field", () => {
    const allow = allowList({
      names: ["SMITH"],
      ids: ["W123456789", SSN_DIGITS],
      dobs: ["19771103"],
      dates: ["20190601"],
    });
    const declared = interchange(
      seg("NM1", "IL", "1", "SMITH", "", "", "", "", "MI", "W123456789"),
      seg("DMG", "D8", "19771103", "M"),
      seg("DTP", "472", "D8", "20190601"),
      seg("REF", "SY", SSN_DIGITS),
    );
    expect(detect("test/fixtures/declared.edi", declared, allow)).toEqual([]);
  });

  it("flags a dashed SSN even when its digits are declared as an ID", () => {
    const dashed = ["987", "65", "4321"].join("-");
    const allow = allowList({ names: FILLER_NAMES, ids: [SSN_DIGITS, dashed] });
    for (const [path, text] of [
      ["test/fixtures/ea.edi", interchange(seg("REF", "EA", dashed))],
      ["test/ea.test.ts", inlineSource(seg("REF", "EA", dashed))],
      ["test/notes.txt", `reference ${dashed}\n`],
    ] as const) {
      expect(found(detect(path, text, allow)), path).toEqual(["(ssn):ssn"]);
    }
  });

  it("does not clear a person name because the same token is declared as an id", () => {
    const allow = allowList({ names: FILLER_NAMES, ids: ["SMITH"] });
    const text = interchange(seg("NM1", "IL", "1", "SMITH", "", "", "", "", "MI", "MEMBER001"));
    expect(found(detect("test/fixtures/v.edi", text, allow))).toEqual(["NM1:name"]);
  });

  it("reads past an apostrophe in a surname to the member id after it", () => {
    const text = inlineSource(seg("NM1", "IL", "1", "O'BRIEN", "", "", "", "", "MI", "W77"));
    expect(found(detect("test/v.test.ts", text))).toEqual(["NM1:identifier", "NM1:name"]);
  });

  it("checks a name element that mixes scripts", () => {
    const text = inlineSource(seg("NM1", "IL", "1", "MUÑOZ", "", "", "", "", "MI", "MEMBER001"));
    expect(found(detect("test/v.test.ts", text))).toEqual(["NM1:name"]);
  });

  it("splits an interchange with the delimiters its ISA declares", () => {
    const pipe = ISA.replaceAll("*", "|");
    const text = `${pipe}NM1|IL|1|SMITH||||||MI|MEMBER001~`;
    expect(found(detect("test/fixtures/pipe.edi", text))).toEqual(["NM1:name"]);
  });

  it("does not read an interchange file twice (whole-file and embedded)", () => {
    const text = interchange(seg("NM1", "IL", "1", "SMITH", "", "", "", "", "MI", "MEMBER001"));
    expect(detect("test/fixtures/v.edi", text)).toHaveLength(1);
  });

  it("returns only a place and a rule, never the value that matched", () => {
    const text = interchange(...VIOLATORS.map((v) => v.segment));
    const findings = detect("test/fixtures/all.edi", text);
    expect(findings).toHaveLength(VIOLATORS.length);
    for (const f of findings) {
      expect(Object.keys(f).sort()).toEqual(["place", "rule"]);
      expect(x12FieldDetector.places).toContain(f.place);
    }
  });
});

// ---------------------------------------------------------------------------
// The command: scope, exit codes, and the report
// ---------------------------------------------------------------------------

const repos: string[] = [];

afterAll(() => {
  for (const r of repos) rmSync(r, { recursive: true, force: true });
});

function git(cwd: string, args: string[]): void {
  const r = spawnSync("git", ["-c", "user.email=t@example.com", "-c", "user.name=t", ...args], {
    cwd,
    encoding: "utf8",
  });
  if (r.status !== 0) throw new Error(`git ${args.join(" ")} failed: ${r.stderr}`);
}

/** A throwaway repository with this allow-list, both scan roots, and a clean corpus committed. */
function makeRepo(): string {
  const root = realpathSync(mkdtempSync(join(tmpdir(), "x12-phi-scan-")));
  repos.push(root);
  mkdirSync(join(root, "scripts"));
  mkdirSync(join(root, "src"));
  mkdirSync(join(root, "test", "fixtures"), { recursive: true });
  copyFileSync(
    join(REPO_ROOT, "scripts", "phi-allow-list.txt"),
    join(root, "scripts", "phi-allow-list.txt"),
  );
  writeFileSync(join(root, "src", "ordinary.ts"), "export const answer = 42;\n");
  writeFileSync(
    join(root, "test", "fixtures", "ordinary.edi"),
    interchange(seg("NM1", "IL", "1", "TEST", "PATIENT", "", "", "", "MI", "MEMBER001")),
  );
  git(root, ["init", "-q", "."]);
  git(root, ["add", "scripts", "src", "test"]);
  git(root, ["commit", "-q", "-m", "corpus"]);
  return root;
}

function commitFile(root: string, rel: string, content: string): void {
  writeFileSync(join(root, rel), content);
  git(root, ["add", rel]);
  git(root, ["commit", "-q", "-m", rel]);
}

function scan(root: string, args: string[] = []): { code: number; stdout: string; stderr: string } {
  const r = spawnSync(process.execPath, [SCANNER_PATH, ...args], { cwd: root, encoding: "utf8" });
  return { code: r.status ?? -1, stdout: r.stdout, stderr: r.stderr };
}

const PLANTED = ["SMITH", "W123456789", "19771103", SSN_DIGITS] as const;
const PLANTED_FIXTURE = interchange(
  seg("NM1", "IL", "1", "SMITH", "", "", "", "", "MI", "W123456789"),
  seg("DMG", "D8", "19771103", "M"),
  seg("REF", "SY", SSN_DIGITS),
);

describe("phi-scan, the command", () => {
  it("exits 0 and prints the clean line over a clean corpus", () => {
    const r = scan(makeRepo());
    expect(r.code, r.stderr).toBe(0);
    expect(r.stdout).toContain("OK: no hits");
  });

  it("exits 1 on a violator, naming the file, the segment, and the rule, and no planted value", () => {
    const root = makeRepo();
    commitFile(root, "test/fixtures/leak.edi", PLANTED_FIXTURE);
    const r = scan(root);
    expect(r.code, r.stderr).toBe(1);
    expect(r.stderr).toContain("[phi-scan] HIT: test/fixtures/leak.edi");
    expect(r.stderr).toContain(
      "segment=NM1 (person name not declared synthetic in the allow-list, detector x12-fields)",
    );
    expect(r.stderr).toContain(
      "segment=DMG (date of birth not declared synthetic in the allow-list, detector x12-fields)",
    );
    for (const token of PLANTED) {
      expect(r.stderr).not.toContain(token);
      expect(r.stdout).not.toContain(token);
    }
  });

  it("reads the src/ root as well as test/", () => {
    const root = makeRepo();
    commitFile(root, "src/leak.ts", inlineSource(seg("DMG", "D8", "19771103", "M")));
    expect(scan(root).code).toBe(1);
  });

  it("holds the dashed SSN and email floor from the shared engine", () => {
    const root = makeRepo();
    commitFile(root, "test/notes.txt", `ref ${["123", "45", "6789"].join("-")}\n`);
    const r = scan(root);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("segment=(ssn) line 1 (dashed SSN pattern)");
  });

  it("reads a tracked file outside test/ and src/ too, from the bytes git carries", () => {
    const root = makeRepo();
    commitFile(root, "elsewhere.edi", PLANTED_FIXTURE);
    expect(scan(root).code).toBe(1);
  });

  it("scans a path named on the command line, as phi-scan:examples does", () => {
    const root = makeRepo();
    mkdirSync(join(root, "examples"));
    commitFile(root, "examples/leak.ts", inlineSource(seg("DMG", "D8", "19771103", "M")));
    expect(scan(root, ["examples/leak.ts"]).code).toBe(1);
  });

  it("--staged blocks a commit on a staged violator under test/, and not on one outside the roots", () => {
    const root = makeRepo();
    writeFileSync(join(root, "test", "fixtures", "staged.edi"), PLANTED_FIXTURE);
    writeFileSync(join(root, "outside.edi"), PLANTED_FIXTURE);
    git(root, ["add", "outside.edi"]);
    expect(scan(root, ["--staged"]).code).toBe(0);
    git(root, ["add", "test/fixtures/staged.edi"]);
    expect(scan(root, ["--staged"]).code).toBe(1);
  });

  it("exits 1 on a dashed SSN whose digits this repository's allow-list declares as an ID", () => {
    const root = makeRepo();
    commitFile(
      root,
      "test/fixtures/ea.edi",
      interchange(seg("REF", "EA", ["987", "65", "4321"].join("-"))),
    );
    const r = scan(root);
    expect(r.code, r.stderr).toBe(1);
    expect(r.stderr).toContain("test/fixtures/ea.edi");
  });

  it("refuses (exit 2) an --allow-fixture the override log does not record", () => {
    const root = makeRepo();
    commitFile(root, "test/fixtures/leak.edi", PLANTED_FIXTURE);
    expect(scan(root, ["--allow-fixture", "test/fixtures/leak.edi"]).code).toBe(2);
  });

  it("refuses (exit 2) a scan root that is gone, rather than reading it as clean", () => {
    const root = makeRepo();
    rmSync(join(root, "src"), { recursive: true });
    expect(scan(root).code).toBe(2);
  });
});

describe("phi-scan: a start that names no script file still scans", { timeout: 60_000 }, () => {
  // The script asks `process.argv[1]` whether it is the command. In each start below that names no
  // file, so the answer has to be yes: a no exits 0 with nothing scanned, which reads as clean.
  const startRoots: string[] = [];

  afterAll(() => {
    for (const root of startRoots) rmSync(root, { recursive: true, force: true });
  });

  /** Start tsx with `args` in a repository that holds this scanner, its engine and one violator. */
  function startOverViolator(
    args: readonly string[],
    input = "",
  ): { code: number | null; stdout: string; stderr: string } {
    const root = mkdtempSync(join(realpathSync(tmpdir()), "phi-scan-start-"));
    startRoots.push(root);
    // A folder with the script's name, which `scripts/phi-scan` then names in place of the script.
    for (const folder of ["scripts/phi-scan", "src", "test/fixtures", "docs-content"]) {
      mkdirSync(join(root, folder), { recursive: true });
    }
    for (const name of ["package.json", "scripts/phi-scan.ts", "scripts/phi-allow-list.txt"]) {
      copyFileSync(join(process.cwd(), name), join(root, name));
    }
    symlinkSync(join(process.cwd(), "node_modules"), join(root, "node_modules"), "junction");
    const files = {
      ".gitignore": "node_modules\n",
      "README.md": "# Placeholder\n",
      "docs-content/page.md": "# Placeholder\n",
      "src/ordinary.ts": "export const answer = 42;\n",
      "test/fixtures/ordinary.txt": "placeholder\n",
      "test/importer.ts": 'import "../scripts/phi-scan.ts";\n',
      "test/violator.ts": `export const id = "${["123", "45", "6789"].join("-")}";\n`,
    };
    for (const [name, text] of Object.entries(files)) writeFileSync(join(root, name), text);
    const identity = ["-c", "user.name=t", "-c", "user.email=t@example.com"];
    for (const step of [
      ["init", "-q"],
      ["add", "."],
      [...identity, "-c", "commit.gpgsign=false", "commit", "-qm", "base"],
    ]) {
      const done = spawnSync("git", step, { cwd: root, encoding: "utf8" });
      expect(done.status, done.stderr).toBe(0);
    }
    const tsx = join(process.cwd(), "node_modules", "tsx", "dist", "cli.mjs");
    const run = spawnSync(process.execPath, [tsx, ...args], {
      cwd: root,
      encoding: "utf8",
      input,
      timeout: 30_000,
    });
    return { code: run.status, stdout: run.stdout, stderr: run.stderr };
  }

  function expectReport(run: { code: number | null; stdout: string; stderr: string }): void {
    expect(run.code, `${run.stdout}${run.stderr}`).toBe(1);
    expect(run.stderr).toContain("HIT: test/violator.ts");
  }

  // Skipped on Deno, which will not start a folder's name.
  it.skipIf("Deno" in globalThis)(
    "by its name without the extension, beside a folder of that name",
    () => {
      expectReport(startOverViolator(["scripts/phi-scan"]));
    },
  );

  // Skipped on Bun and Deno, where tsx given no argument never reads its standard input.
  it.skipIf("Deno" in globalThis || process.versions["bun"] !== undefined)(
    "from standard input, with no argument",
    () => {
      const source = readFileSync(join(process.cwd(), "scripts", "phi-scan.ts"), "utf8");
      expectReport(startOverViolator([], source));
    },
  );

  // Skipped on Deno, which does not load the module: it ignores `--import` beside `-e`, and it has no
  // `import()` in the inline script it runs for tsx.
  it.skipIf("Deno" in globalThis)("by --import, ahead of an inline script", () => {
    expectReport(startOverViolator(["--import", "./scripts/phi-scan.ts", "-e", "0"]));
  });

  it.skipIf("Deno" in globalThis)("by an import() in an inline script", () => {
    expectReport(startOverViolator(["-e", 'import("./scripts/phi-scan.ts")']));
  });

  it("but scans nothing when another script file imports it", () => {
    const run = startOverViolator(["test/importer.ts"]);
    expect(run.code, run.stderr).toBe(0);
    // Node may warn here about tsx itself, so only the scanner's own output is looked for.
    expect(run.stdout + run.stderr).not.toContain("[phi-scan]");
  });
});
