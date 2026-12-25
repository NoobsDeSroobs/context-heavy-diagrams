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

## Notes
- Structure: "My computer" (a plain grouping) holds the local actors (whoever uses the tools: a person, an AI agent, a terminal or script), Context-Heavy Diagrams (a security boundary: app, command line, MCP server) and the local folders, where the app data folder and the diagram folder are security boundaries. A line between the actors and Context-Heavy Diagrams is the network block; the AI provider is outside the computer.
- Conventions: a security boundary is a red container tagged `boundary: trust`; an element that is the guarded way across one has a solid red border and the same tag; a logical grouping is a plain container; a grouping that cuts across boundaries is a tag with a highlight. Every look has a legend entry, the arrow included. Containers are always drawn dashed and entities solid, whatever `lineStyle` says.
- A line is for a barrier that no element stands for. Nothing connects to a line and it cannot be tagged, and `chd diff` does not report a line that moved, so what data passes through is an element: the preload scripts are "Sandbox bridge", on the sandbox's edge.
- Git's remotes are not drawn: the app only reads old versions with `git show`, and pushing and fetching are git's.
- Notes are full: what an element is, what can be done with it (each tool's commands, tools and operations), what gates it and what limits it, with the ADR where there is one. Lists of commands, tools and operations go stale when the code changes, so they are part of the check before a pull request.
- No linked diagrams: the exported HTML page does not follow links.
- No icons from installed packs, unless CI is given a packs folder: `chd export` leaves them out without `--icon-packs`.
- `chd check --metamodel data-flow-diagram` needs an edge direction set named "Flows To", which `chd edit` cannot create.
- Not included: the threat matrix (the exports leave it out), and a test that compares the feature folders with the diagram.
- No LLM in CI in 0239–0242. Whether an LLM step joins the release pipeline is decided after them.
