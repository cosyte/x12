# AGENTS.md

`@cosyte/x12` is our ASC X12 EDI parser and utility library for Node.js and TypeScript, published on
npm under MIT with zero runtime dependencies. It reads the 005010 healthcare transaction sets
leniently and emits them through a builder per transaction that refuses what it cannot write
exactly.

## Build and test

Use Node.js 22.22.2 or later (the floor of the shared build tools in `@cosyte/process`) and the
pnpm that `packageManager` in `package.json` pins (10.34.5): pnpm 12 refuses the frozen install,
and tests run a bare `pnpm`. The published package itself runs on Node.js 22 or later.

```sh
pnpm install --frozen-lockfile
pnpm build
pnpm test
```

## The gate

Run these from the repository root, after `git add` (the dash and internal-reference gates read
tracked files only). They are CI's checks in CI's order: the `verify` job first, then the jobs
beside it in `.github/workflows/ci.yml`, then the two gate workflows. CI runs `verify` on Node.js
22, 24, and 26 on Linux, Windows, and macOS, and the suite again under Bun and Deno.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm lint
pnpm format:check
pnpm phi-scan
pnpm test
pnpm test:coverage
pnpm build
pnpm attw
actionlint
pnpm quality:check --base origin/main
pnpm mutate changed --base origin/main && pnpm quality:mutation --base origin/main
pnpm test:perf
pnpm test:perf:sets
pnpm publish --dry-run --no-git-checks --ignore-scripts
npm pack --dry-run --ignore-scripts
pnpm differential:check
pnpm typecheck:examples
pnpm lint:examples
pnpm examples
pnpm phi-scan:examples
pnpm check:cold-import
pnpm check:readme
pnpm check:claude-card
pnpm check:catalog
pnpm check:process
pnpm check:docs-content
pnpm check:docs-reference
pnpm check:version-bump
pnpm check:no-emdash
pnpm check:no-internal-refs
```

- `actionlint` is not installed by `pnpm install`; CI installs a pinned release of it.
- `differential:check` fetches its two pinned Python readers through `uv`, so it needs the network.
- `check:cold-import` holds the built entry points to their import budgets. CI reads it on a
  hosted runner; on a developer machine its reading is context, not a verdict.
- `check:docs-reference` fails when `docs-content/api/` differs from what the TSDoc in `src/`
  generates: run `pnpm docs:reference` and commit the pages it writes.
- `check:version-bump` runs the `version` script on a synthetic patch in a temporary copy, then the
  reference check there.

## Rules

- Synthetic data only. Real patient data never enters this repository: not in a fixture, a test, a
  log, an issue, or a commit. `pnpm phi-scan` runs on every commit.
- A change to anything in the npm tarball carries a changeset (`pnpm changeset`);
  `.changeset/README.md` says when and how.
- No em or en dashes anywhere, commit messages included.
- Explanation of how something works (the testing techniques, the benchmarks, the scaling gate)
  belongs in `docs-content/`, mainly `testing-and-quality.md` and `performance.md`, not here.

## Contributing

`CLAUDE.md` holds the rules that bind changes here and the failure behind each. Contributions follow
the organization's [contributing guide](https://github.com/cosyte/.github/blob/main/CONTRIBUTING.md).
