# 0241: A diff as an HTML page, used on pull requests

## Status
In Progress

## Goal
`chd diff` can write what changed as one self-contained HTML page, and CI publishes it for a pull request that changes the app diagram. The feature and its first use arrive in the same pull request.

## Tasks
- [x] Design the page: the compare window's view, changed elements marked in its statuses, and its change list, including changes to the legend, highlights, required tags and the like
- [x] `chd diff --format html -o <file>`, for two files and for `--rev`, reusing the comparison (`src/shared/compare/report.ts`) and the HTML export's renderer
- [x] The same in the MCP server ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)): `diff_diagrams` with `save`, as `export_diagram` saves (maintainer, 2026-12-25)
- [x] Tests, `docs/cli-reference.md`, `docs/architecture/ai-integration.md`, the skill, the example in `examples/README.md`, `CHANGELOG.md`
- [x] CI: compare `docs/architecture/CHD-data-flow.chd` with the pull request's base and upload the page as a second artefact; skipped when the diagram has not changed or the base has none
- [x] In the same pull request, make a real change to the data-flow diagram (the diff page), so the first page has something to show
- [x] Move `actions/checkout` and `actions/setup-node` to v7 in `ci.yml`, `installer.yml` and `release.yml` (there pinned by commit hash)
- [ ] On the pull request: the diff page is uploaded and opens, and the Node 20 warning is gone

## Notes
- Depends on 0240.
- `chd diff --exit-code` exits 1 for a change and 3 for a version it could not read; CI must tell them apart.
- Notes and labels in a pull request are untrusted input to the page.
- Not included: an export from the app's compare window, and reverting (a page cannot write).
- **The page looks like the compare window** (maintainer, 2026-12-25, after mockups; the mockup script was throwaway, its output is in the git-ignored `.local/mockups/0241/`): the later version plus the removed elements, with the outlines, badges, line colours, restyle glow and dimming of `compare.css`, dark by default. No Before side (maintainer, 2026-12-25): no concrete need, and `chd export` of the earlier version gives that picture.
- A changed note shows its changed lines, as the compare window does, not the whole note: git has the rest.
- **The rule behind it** is [ADR 0201](../../decisions/0201-the-app-is-the-reference-for-every-view-of-a-diagram.md). Accepted differences named so far: no switchable legend in a PNG, no notes or tags in a draw.io file.
