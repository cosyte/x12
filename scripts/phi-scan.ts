#!/usr/bin/env tsx
/**
 * `pnpm phi-scan`: the PHI commit gate for `@cosyte/x12`, run on every commit (`--staged`, from
 * the hook `pnpm install` sets up) and over the whole corpus in CI.
 *
 * The scan is the shared engine in `@cosyte/script-utils/phi-scan`. It enumerates the files, reads
 * the bytes git carries beside the working tree, refuses what it cannot read or account for, holds
 * the cross-cutting floor (dashed SSNs and email addresses), and prints each finding as a place and
 * a rule, never the text that matched. This repository adds its X12 field detector
 * (`x12FieldDetector`, below) and its own scope:
 *
 * - `all` mode walks `test/` and `src/`. Markdown is documentation, not fixture data, and the
 *   sweep does not read it.
 * - `--staged` reads every staged file under `test/` or `src/`.
 * - Paths named on the command line are scanned as given (`pnpm phi-scan:examples` names the
 *   example files this way).
 *
 * `scripts/phi-allow-list.txt` declares the synthetic tokens a fixture uses (`NAME`, `DOB`, `ID`,
 * `EMAILDOMAIN`, and the engine's other tags). `--allow-fixture <path>` withdraws one file and must
 * be logged in `phi-scan-overrides.md`; the engine then refuses the run, since a scan that did not
 * open a file has no clean verdict about it.
 *
 * Exit codes: 0 clean, 1 hits found, 2 the scan was refused or could not run.
 */

import { realpathSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { isFictionalPhone, runPhiScan } from "@cosyte/script-utils/phi-scan";
import type { AllowList, PhiDetector, PhiFinding, PhiRule } from "@cosyte/script-utils/phi-scan";

// ---------------------------------------------------------------------------
// The X12 field detector
// ---------------------------------------------------------------------------

/*
 * The X12 field detector for the shared PHI scan engine.
 *
 * The engine owns enumeration, the completeness refusals, the `--staged` and `--allow-fixture`
 * routes, the report, and the cross-cutting floor (dashed SSNs and email addresses, over the raw
 * bytes and, for a TypeScript source, over its escape-decoded literals too). What it does not know
 * is X12, so this plug-in reads the fields an X12 document carries a person in:
 *
 * - `NM1`: a person's name tokens (NM1-03 to NM1-05) not declared `NAME`, an SSN id (qualifier
 *   `34`), a member id (qualifier `MI`) of no synthetic shape and not declared `ID`, and a
 *   10-digit NPI (qualifier `XX`) of no synthetic shape and not declared `ID`.
 * - `PER`: a contact name (PER-02) not declared `NAME`, and a communication number (PER-04, 06,
 *   08) of ten or more digits outside the block 555-0100 to 555-0199 set aside for fiction.
 * - `DMG`: a date of birth (DMG-02) not declared `DOB`.
 * - `DTP`, `DTM`, `BHT`, `GS`: a service or transaction date before 2024, the floor every
 *   synthetic fixture here keeps, unless the allow-list declares it (`DATE:<CCYYMMDD>`).
 * - `REF`: an undashed nine-digit SSN after the `SY` qualifier, not declared `ID`.
 * - `(ssn)`: a dashed SSN shape anywhere in the file, with no allow-list clearing.
 *
 * A file that is an interchange (it starts with `ISA` and holds the whole 106-byte header) is split
 * with the delimiters its ISA declares. Any other file (a TypeScript test holding segment text in
 * a string literal) is searched for the segment ids above followed by `*`, and each run ends at the
 * first `"`, backtick, `~`, backslash, or line break. That embedded pass is a tripwire over source
 * text and not a parser: it assumes `*` as the element separator, it does not see a segment split
 * across two literals, and a template placeholder's contents are removed before it reads.
 *
 * A finding names the segment and the rule, never the text that matched: the engine accepts no
 * other field.
 */

/** Segments whose dates are service or transaction dates. DMG is a date of birth, read apart. */
const DATE_SEGMENTS = new Set<string>(["DTP", "DTM", "BHT", "GS"]);

/** Synthetic fixtures carry service dates in 2024 or later; a real feed would carry past ones. */
const SERVICE_DATE_CUTOFF_YEAR = 2024;

/** Every place a finding may name: the segment ids this detector reads. */
const PLACES = ["NM1", "PER", "DMG", "REF", "DTP", "DTM", "BHT", "GS", "(ssn)"] as const;

/** The segment ids the embedded pass looks for in a file that is not an interchange. */
const EMBEDDED_SEGMENT_RE = /(?:^|[^0-9A-Za-z])(NM1|PER|DMG|DTP|DTM|BHT|GS)\*/g;

/**
 * Where an embedded run ends. `'` is deliberately absent: stopping there would cut an
 * `O'Brien`-shaped surname, and the member id or phone after it, out of the run.
 */
const EMBEDDED_RUN_STOP = /["`~\\\n\r]/;

/**
 * In an embedded run the element boundaries are guessed, so a "name" or "id" may be the prose
 * around a segment quoted in a comment. These shapes keep the embedded pass to elements that look
 * like one. A whole-file interchange does not use them.
 */
const EMBEDDED_NAME_SHAPED = /^\p{L}[\p{L}\p{M}' .-]*$/u;
const EMBEDDED_ID_SHAPED = /^[0-9A-Za-z][0-9A-Za-z._-]*$/;

function looksLikeX12(text: string): boolean {
  const t = text.replace(/^\uFEFF/, "");
  return t.startsWith("ISA") && t.length >= 106;
}

/** Split an interchange into segments of elements, with the delimiters its ISA declares. */
function splitSegments(text: string): string[][] {
  const t = text.replace(/^\uFEFF/, "");
  const elementSep = t.charAt(3);
  const segmentTerm = t.charAt(105);
  return t
    .split(segmentTerm)
    .map((s) => s.replace(/[\r\n]+/g, "").trim())
    .filter((s) => s.length > 0)
    .map((s) => s.split(elementSep));
}

/** Word tokens (two or more characters, with a letter) inside a name element. */
function nameTokens(value: string): string[] {
  return value
    .split(/[\s,.'-]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && /[A-Za-z]/.test(t));
}

function isSyntheticMemberId(id: string, allow: AllowList): boolean {
  const v = id.toUpperCase();
  if (allow.ids.has(v)) return true;
  if (/^(AV-)?MEMBER[-_]?[0-9A-Z]*$/.test(v)) return true;
  if (/^(MEM|MBR|OTHER|ORPHAN|GROUP|SUB)[-_]?[0-9A-Z]*$/.test(v)) return true;
  return /^[0-9]+$/.test(v);
}

function isSyntheticNpi(npi: string, allow: AllowList): boolean {
  if (allow.ids.has(npi.toUpperCase())) return true;
  if (new Set(npi.split("")).size <= 4) return true;
  return npi.startsWith("123456789");
}

/** Collects findings for one view of one file. */
class Findings {
  readonly list: PhiFinding[] = [];

  add(place: (typeof PLACES)[number], rule: PhiRule): void {
    this.list.push({ place, rule });
  }
}

function checkNm1(elems: string[], allow: AllowList, out: Findings, embedded: boolean): void {
  const nameOk = (el: string): boolean => !embedded || EMBEDDED_NAME_SHAPED.test(el);
  const idOk = (el: string): boolean => !embedded || EMBEDDED_ID_SHAPED.test(el);
  const entityType = elems[2] ?? "";
  const qualifier = elems[8] ?? "";
  const idValue = elems[9] ?? "";

  if (qualifier === "34" && idValue.length > 0 && idOk(idValue)) out.add("NM1", "ssn");

  if (entityType === "1") {
    for (const el of [elems[3], elems[4], elems[5]]) {
      if (el === undefined || el.length === 0 || !nameOk(el)) continue;
      for (const tok of nameTokens(el)) {
        if (!allow.names.has(tok.toUpperCase())) out.add("NM1", "name");
      }
    }
    if (
      qualifier === "MI" &&
      idValue.length > 0 &&
      idOk(idValue) &&
      !isSyntheticMemberId(idValue, allow)
    ) {
      out.add("NM1", "identifier");
    }
  }

  if (qualifier === "XX" && /^[0-9]{10}$/.test(idValue) && !isSyntheticNpi(idValue, allow)) {
    out.add("NM1", "provider-id");
  }
}

function checkPer(elems: string[], allow: AllowList, out: Findings, embedded: boolean): void {
  const name = elems[2];
  if (name !== undefined && (!embedded || EMBEDDED_NAME_SHAPED.test(name))) {
    for (const tok of nameTokens(name)) {
      if (!allow.names.has(tok.toUpperCase())) out.add("PER", "name");
    }
  }
  for (const idx of [4, 6, 8]) {
    const comm = elems[idx];
    if (comm === undefined) continue;
    const digits = comm.replace(/[^0-9]/g, "");
    if (digits.length >= 10 && !isFictionalPhone(digits)) out.add("PER", "phone");
  }
}

function checkDmg(elems: string[], allow: AllowList, out: Findings): void {
  const m = /\d{8}/.exec(elems[2] ?? "");
  if (m === null) return;
  const dob = m[0];
  const month = Number(dob.slice(4, 6));
  const day = Number(dob.slice(6, 8));
  if (month < 1 || month > 12 || day < 1 || day > 31) return;
  if (!allow.dobs.has(dob)) out.add("DMG", "birth-date");
}

function checkServiceDates(id: string, elems: string[], allow: AllowList, out: Findings): void {
  if (!DATE_SEGMENTS.has(id)) return;
  for (const el of elems.slice(1)) {
    for (const m of el.matchAll(/\d{8,}/g)) {
      const d = m[0].slice(0, 8);
      const year = Number(d.slice(0, 4));
      const month = Number(d.slice(4, 6));
      const day = Number(d.slice(6, 8));
      if (month < 1 || month > 12 || day < 1 || day > 31) continue;
      if (year < SERVICE_DATE_CUTOFF_YEAR && !allow.dates.has(d)) {
        out.add(id as (typeof PLACES)[number], "date");
      }
    }
  }
}

function checkSegment(elems: string[], allow: AllowList, out: Findings, embedded: boolean): void {
  const id = elems[0] ?? "";
  if (id === "NM1") checkNm1(elems, allow, out, embedded);
  else if (id === "PER") checkPer(elems, allow, out, embedded);
  else if (id === "DMG") checkDmg(elems, allow, out);
  checkServiceDates(id, elems, allow, out);
}

/**
 * A dashed SSN shape anywhere in the text, whatever the allow-list declares. The engine's own floor
 * clears a dashed value whose digits are declared `ID`; this repository's scanner never cleared a
 * dashed SSN, and a declared nine-digit id written with dashes in another slot (`REF*EA`) is still
 * an SSN's shape, so this keeps that.
 */
function checkDashedSsn(text: string, out: Findings): void {
  for (const _match of text.matchAll(/\b\d{3}-\d{2}-\d{4}\b/g)) out.add("(ssn)", "ssn");
}

/** `REF*SY*<nine digits>` anywhere in the text: an SSN that must be declared `ID`. */
function checkRefSsn(text: string, allow: AllowList, out: Findings): void {
  for (const m of text.matchAll(/REF.SY.([0-9]{9})\b/g)) {
    const v = m[1];
    if (v !== undefined && !allow.ids.has(v.toUpperCase())) out.add("REF", "ssn");
  }
}

function scanEmbedded(content: string, allow: AllowList, out: Findings): void {
  const text = content.replace(/\$\{[^{}]*\}/g, "");
  for (const m of text.matchAll(EMBEDDED_SEGMENT_RE)) {
    const id = m[1];
    if (id === undefined) continue;
    const start = m.index + m[0].length - 1;
    let end = start;
    while (end < text.length && !EMBEDDED_RUN_STOP.test(text.charAt(end))) end += 1;
    checkSegment((id + text.slice(start, end)).split("*"), allow, out, true);
  }
}

/** The X12 field detector, as the engine takes it in `detectors`. */
export const x12FieldDetector: PhiDetector = {
  name: "x12-fields",
  places: PLACES,
  detect({ text, allow }) {
    const out = new Findings();
    if (looksLikeX12(text)) {
      for (const elems of splitSegments(text)) checkSegment(elems, allow, out, false);
    } else {
      scanEmbedded(text, allow, out);
    }
    checkRefSsn(text, allow, out);
    checkDashedSsn(text, out);
    return out.list;
  },
};

// ---------------------------------------------------------------------------
// The scan
// ---------------------------------------------------------------------------

/** Whether a staged path is one a commit is blocked on. */
function isStagedReadable(relPath: string): boolean {
  return relPath.startsWith("test/") || relPath.startsWith("src/");
}

/**
 * Whether this script is the command, rather than a module that a test or another script imports.
 * The answer is no only when `process.argv[1]` is a file other than this one, as it is in a test
 * runner's worker. A start that names no file, such as standard input or `node --import`, runs it:
 * a scan nobody asked for is seen, and one that did not run would exit 0, which reads as clean.
 */
function invokedAsCommand(): boolean {
  const entry = process.argv[1];
  if (entry === undefined) return true;
  try {
    if (!statSync(entry).isFile()) return true;
    return realpathSync(entry) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return true;
  }
}

if (invokedAsCommand()) {
  process.exit(
    runPhiScan({
      exitCodes: { clean: 0, hits: 1, refuse: 2 },
      scanRoots: ["test", "src"],
      isStagedReadable,
      detectors: [x12FieldDetector],
    }),
  );
}
