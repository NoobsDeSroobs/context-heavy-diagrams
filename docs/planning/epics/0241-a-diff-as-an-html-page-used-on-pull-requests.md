# 0241: A diff as an HTML page, used on pull requests

## Status
In Progress

## Goal
`chd diff` can write what changed as one self-contained HTML page, and CI publishes it for a pull request that changes the app diagram. The feature and its first use arrive in the same pull request.

## Tasks
- [ ] Design the page: before and after with a toggle, changed elements marked in the statuses of the compare window (the exported drawing tags every element with `data-id`), and the change list, including changes to the legend, highlights, required tags and the like
- [ ] `chd diff --format html -o <file>`, for two files and for `--rev`, reusing the comparison (`src/shared/compare/report.ts`) and the HTML export's renderer and note cleaning
- [ ] The same from `diff_diagrams` in the MCP server ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)); decide how it saves a file
- [ ] Tests, `docs/cli-reference.md`, `docs/architecture/ai-integration.md`, the skill and `AGENTS.md`, an example named in `examples/README.md`, `CHANGELOG.md`
- [ ] CI: compare `docs/architecture/CHD-data-flow.chd` with the pull request's base (the checkout is shallow, so fetch it) and upload the page as a second artefact; skip it when the diagram has not changed or the base has none
- [ ] In the same pull request, make a real change to the data-flow diagram (the diff page as a new output), so the first page has something to show
- [ ] Move `actions/checkout` and `actions/setup-node` off v4, which targets Node 20: GitHub forces them onto Node 24 and warns on every run. They are used in `ci.yml`, `installer.yml` and `release.yml` (there pinned by commit hash). See first whether Dependabot's grouped actions pull request has already done it

## Notes
- Depends on 0240.
- `chd diff --exit-code` exits 1 for a change and 3 for a version it could not read; CI must tell them apart.
- Notes and labels in a pull request are untrusted input to the page.
- Not included: an export from the app's compare window.
- **The page looks like the compare window** (maintainer, 2026-12-25, after mockups; the mockup script was throwaway, its output is in the git-ignored `.local/mockups/0241/`): the later version plus the removed elements, with the outlines, badges, line colours, restyle glow and dimming of `compare.css`, dark by default. The toggle's other side is the earlier version, marked the same way.
- A changed note shows its changed lines, as the compare window does, not the whole note: git has the rest.
- **The rule behind it:** the app and every export are identical as far as practically possible. Accepted differences named so far: no switchable legend in a PNG, no notes or tags in a draw.io file.
