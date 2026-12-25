# 0239: A diagram of the app

## Status
Not Started

## Goal
One diagram of Context-Heavy Diagrams itself, kept true by whoever changes the code. It is what CI publishes (0240) and compares (0241, 0242).

## Tasks
- [ ] Draft `docs/architecture/app.chd`: the processes, the shared code, the CLI, the MCP server and the files on disk, with features as the smallest unit, not source files
- [ ] Build it with the `chd` tools, and change it later by editing, never by rewriting, so ids survive and a diff stays meaningful
- [ ] The maintainer checks that it is true
- [ ] Link it from `docs/architecture/overview.md`
- [ ] A line in `CLAUDE.md` and one in the pull request checklist: when preparing a pull request, check that the diagram is still true and update it in the same pull request

## Notes
- One diagram, no linked diagrams: the exported HTML page does not follow links.
- No icons from installed packs, unless CI is given a packs folder: `chd export` leaves them out without `--icon-packs`.
- Not included: a test that compares the feature folders with the diagram. Add it if the diagram drifts.
- No LLM in CI in 0239–0242. Whether an LLM step joins the release pipeline is decided after them.
