# Add a fast CI gate for manifests, workflows and source syntax (#478)

## Summary
`main` held invalid JSON, invalid workflow YAML and Markdown fences inside
source files, and no early check caught it. A fast, independent CI gate now runs
`npm ci`, `actionlint`, a JSON parse of every file and a source-fence check, and
the repository files were repaired.

## Changes
- `package.json` / `package-lock.json`: removed duplicate `vitest`/`typescript`
  keys so both parse as valid JSON.
- `.github/workflows/smoke.yml`: removed stray Markdown fences and re-indented
  the script under `run:` so the YAML parses.
- `.github/workflows/ci.yml`: added an independent `fast-gate` job with a 10
  minute timeout.
- `scripts/validate-json.mjs` and `scripts/check-source-fences.mjs` (new): the
  two syntax checks.
- `README.md`: documents which checks are required before merge.

## Acceptance criteria
- [x] `npm ci`, `actionlint` and JSON parsing run in a job independent of tests.
- [x] Every JSON file and workflow file now parses locally (verified).
- [x] Required checks documented.

## Validation
The two Node scripts were run locally against the checkout and report success.

closes #478
