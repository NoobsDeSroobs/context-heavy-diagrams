# 0239: A diagram of the app

## Status
In Progress

## Goal
Diagrams of Context-Heavy Diagrams itself, kept true by whoever changes the code. They are what CI publishes (0240) and compares (0241, 0242).

## Tasks
- [ ] A data-flow diagram, `docs/architecture/data-flow.chd`: who reads and writes a diagram, through which parts, past which boundaries (drafted; the maintainer is reviewing it)
- [ ] A capability map, `docs/architecture/capabilities.chd`, after the data flow: what the tool does and where each thing is available (app, CLI, MCP)
- [ ] Build both with the `chd` tools, and change them later by editing, never by rewriting, so ids survive and a diff stays meaningful
- [ ] The maintainer checks that they are true
- [ ] Link them from `docs/architecture/overview.md`
- [ ] A line in `CLAUDE.md` and one in the pull request checklist: when preparing a pull request, check that the diagrams are still true and update them in the same pull request

## Where it stands (2026-12-25)
- The data-flow diagram is finished to the maintainer's satisfaction. They moved it into `docs/architecture/` under a slightly different name, but it was not in the checkout when this was written: find it, check that each element is stored inside the boundary it is drawn in ([known issue](../../known-issues.md#dragging-inside-nested-containers-moves-the-element-to-the-outermost-one)), and commit it with its notes. The draft is `app-diagram-draft/data-flow.chd` in the maintainer's MCP test folder.
- Next: sketch the capability map, then the maintainer decides whether it stays here or becomes its own epic (leaning: its own, as 0240–0242 need only the data-flow diagram).
- Then: the link from the overview and the two checklist lines, and this epic into `completed-epics.md`.
- The same branch carries the lock toggle, the Ctrl+click gestures, the move to 0.21.0 and epic 0243, so the pull request description names them. `npm test` passed after the last code change and the maintainer tried both changes in the app.

## Notes
- Structure: "My computer" (a plain grouping) holds the local actors (whoever uses the tools: a person, an AI agent, a terminal or script), Context-Heavy Diagrams (a security boundary: app, command line, MCP server) and the local folders, where the app data folder and the diagram folder are security boundaries. The AI provider is outside the computer.
- Conventions: a security boundary is a red container tagged `boundary: trust`; an element that is the guarded way across one has a solid red border and the same tag; a logical grouping is a plain container; a grouping that cuts across boundaries is a tag with a highlight. Every look has a legend entry, the arrow included. Containers are always drawn dashed and entities solid, whatever `lineStyle` says.
- "No network" holds on every side of the app, so it is not a line on one of them: the app's own boundary is thick and orange, with its own legend entry. What data passes through is an element: the preload scripts are "Sandbox bridge", on the sandbox's edge.
- Git's remotes are not drawn: the app only reads old versions with `git show`, and pushing and fetching are git's.
- Notes are full: what an element is, what can be done with it (each tool's commands, tools and operations), what gates it and what limits it, with the ADR where there is one. Lists of commands, tools and operations go stale when the code changes, so they are part of the check before a pull request.
- No linked diagrams: the exported HTML page does not follow links.
- No icons from installed packs, unless CI is given a packs folder: `chd export` leaves them out without `--icon-packs`.
- `chd check --metamodel data-flow-diagram` needs an edge direction set named "Flows To", which `chd edit` cannot create.
- Not included: the threat matrix (the exports leave it out), and a test that compares the feature folders with the diagram.
- No LLM in CI in 0239–0242. Whether an LLM step joins the release pipeline is decided after them.
