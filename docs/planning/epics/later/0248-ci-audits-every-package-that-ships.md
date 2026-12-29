# 0248: CI audits every package that ships

## Status

Not Started

## Goal

A vulnerable package that is built into the app stops CI, and one that only builds the app does not.

## Tasks

- [ ] Audit what ships, taken from the list behind the third-party notices (`scripts/generate-notices.mjs`), not `npm audit --omit=dev`
- [ ] A test for the choice of packages

## Notes

- CI's `npm audit --omit=dev` skips every development package, also those built into the app (React, the MCP library and zod among them) and Electron itself.
- On 2026-12-29 `npm audit` reported build tools only: `tmp` and `zod` 3 under `@anthropic-ai/mcpb` (no fixed `zod` there), `minimatch` and `semver` under `electron-builder` (only `--force` offered, which goes back to `electron-builder` 25.1.0).
