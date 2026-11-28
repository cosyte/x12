# Changesets

This folder is managed by [Changesets](https://github.com/changesets/changesets). Changesets drives
the **version bump**, the **publish**, and the **release section in `CHANGELOG.md`**: a release
writes its own version heading there from the changesets it consumed. So **the changeset summary
is the changelog entry**. Write it there and do not hand-edit `CHANGELOG.md`, whose sections above
`## Released before this file was generated` are generated output. The first sentence of a summary
also becomes the release headline, so write it for a consumer, with no internal identifier.

A change to anything in the npm tarball gets a changeset: `src/`, `README.md`, or a `package.json`
field npm shows. A change to `docs-content/`, tests, CI, or `scripts/` gets none, and an empty
changeset is never written. Create one with:

```bash
pnpm changeset
```

The package is on the `0.1.x` line, and **every changeset is a `patch`**: since 2026-11-07 every
release is a patch, and a minor or a major is decided by the maintainers, never by a changeset
alone. A breaking or narrowing change ships as a patch whose changeset states the change and has a
paragraph that opens `What a caller must change:` and says what to edit. A patch that adds
something a consumer can call says so in its summary too, because the version number does not say
which kind of change it is.

The standards every Cosyte repository follows are in `plans/standards.md` in the umbrella repository.
