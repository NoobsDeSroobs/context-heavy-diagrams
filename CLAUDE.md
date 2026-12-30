# CLAUDE.md

Conventions for AI assistants (and people) working in this repository. They apply to every change. See also [CONTRIBUTING.md](CONTRIBUTING.md): this is a personal project, the maintainer decides what goes in, and contributions are given under the terms stated there.

## Project summary

Offline, local, cross-platform (Linux + Windows) desktop diagramming tool. Electron + React + TypeScript, React Flow (`@xyflow/react`) as the canvas engine, plain files on disk for persistence (no DB, no server). See [docs/project-brief.md](docs/project-brief.md) for the original requirements and [PROGRESS.md](PROGRESS.md) for current status.

Before sending a change, `npm run typecheck`, `npm run lint` and `npm test` must pass.

## Persistence rule

Everything that needs to survive is written to disk in this repo, in git-friendly plain text. Do not rely on an assistant's private memory for project knowledge.

- `docs/project-brief.md` — original project brief. Source of truth for requirements.
- `docs/decisions/` — the ADRs: the decisions that are a principle, a foundational philosophy, a hard choice or the direction of the whole application, with what was decided, what else was considered and why. What counts, and what does not, is in [docs/decisions/README.md](docs/decisions/README.md). Numbers are permanent: a missing one is a removed ADR.
- `docs/architecture/` — living high-level documentation: purpose, design principles, stack, component overview. Updated as the system evolves, unlike the frozen brief.
- `docs/file-format.md` — standalone spec of the `.chd` diagram file format, deliberately written so a third party could build a compatible importer/exporter without reading this codebase or its decision history (less lock-in). Update it whenever a `schema.ts` under `src/shared/` changes — it must stay current, not just accurate at the moment it was written.
- `docs/planning/` — epics (`docs/planning/epics/NNNN-title.md`; `…/epics/later/` if parked far out; once an epic is done and confirmed it becomes an entry in [`docs/planning/completed-epics.md`](docs/planning/completed-epics.md) and its file is deleted — [ADR 0120](docs/decisions/0120-completed-epics-collapse-into-an-index.md)) with task checklists inside them; standalone fixes and small improvements go in [`docs/planning/fixes.md`](docs/planning/fixes.md). See [docs/planning/README.md](docs/planning/README.md).
- `docs/known-issues.md` — a single-file, symptom-first log of real bugs/hard problems found during development, each marked Solved/Worked around/Open with root cause and resolution. Not a duplicate of ADRs or epics' own Notes — a lookup table for "does this look familiar?" across the whole project. Add an entry whenever a bug takes real investigation to track down, not for routine fixes.
- `CHANGELOG.md` — what changed for users, one entry per minor or major release (see Releases below).
- `PROGRESS.md` — short pointer: current epic/task, last updated. Not a duplicate backlog — the full backlog lives in `docs/planning/`. Keep it frugal: it is a work document for the current stretch, so delete items when they finish instead of logging them (the epic and `git log` hold the history).
- `THIRD-PARTY-NOTICES.md` — generated; after adding or updating a dependency run `npm run notices`.

Keep these updated as the work happens, not retroactively.

## Decision records

An ADR holds a principle, a foundational philosophy, a choice that was hard to make, or a decision that sets the direction of the application as a whole. Fields, gestures, preferences and how a feature behaves are not ADRs: they live in the file-format spec, the epic, the changelog and the comments next to the code. Whether something earns an ADR is the maintainer's call. An ADR states the decision, what it supersedes or is superseded by, and the reasoning; it carries no test results and no verified or not-verified lists (that is work status, kept in the epic and `PROGRESS.md`). An ADR never refers to temporary working documentation in any way: no epics, no `PROGRESS.md`, no planning notes, no links, no numbers, no mention of a "parked" or "later" epic. Those are deleted or rewritten as the work moves on, and the ADR would be wrong the moment they are. It states the trigger and the scope directly ("not covered in the first version"). ADR-to-ADR links are fine, and an epic or planning note may link to an ADR. Do not run Prettier over `docs/**/*.md`: it reformats every table and buries a small edit in a huge diff; format code only.

## Code layout

Code is grouped by feature inside `src/main`, `src/renderer/src` and `src/shared` ([ADR 0125](docs/decisions/0125-code-packaged-by-feature-inside-the-process-folders.md)); a feature uses the same folder name in each tree.

- `src/shared/` is pure: no Node, no DOM, no `electron`. The renderer never imports `main/`. Both are lint rules.
- A feature's persisted types live in `src/shared/<feature>/schema.ts`; `src/shared/diagram/` composes them into `DiagramFile`. Changing one means updating `docs/file-format.md`.
- App-frame files stay at the tree root, generic widgets go in `renderer/src/ui/`.
- Never two files in one folder whose names differ only by case (`Foo.tsx` and `foo.ts`): TypeScript on Windows cannot tell them apart.
- Tests sit beside the code: `*.test.mjs` run on `node --test` (pure code with no aliases), `*.test.ts` / `*.test.tsx` on Vitest; `npm test` runs both.

## Cross-platform rule

This tool must work on **Linux and Windows** equally — Linux is a first-class target, not a nice-to-have. The maintainer's main machine is Windows, so Linux-breaking code is easy to write and hard to notice. When writing or reviewing code:

- Never hardcode path separators or assume `\`. Use `path.join`/`path.resolve`; when a path is *stored* in a file, normalize to `/` (see `resolveLinkPath` in `src/main/links/linkPaths.ts` and the `.split('\\').join('/')` calls in `src/main/links/links.ts`).
- No Windows-only APIs, shell built-ins, executable names, or `%APPDATA%`/registry assumptions — use Electron's `app.getPath(...)` for per-OS locations.
- Files are read/written as UTF-8; don't depend on CRLF vs LF.
- Keyboard shortcuts, fonts, and window-chrome behaviour differ per OS — consider both.
- Packaging targets both (`electron-builder.yml`); changes to build config, entitlements, or icons must not assume one OS.

Flag anything that can only be verified on one OS so someone can test it there.

## Security rules

- **The app stays offline.** Nothing may make a network request; a test fails if a network API appears in `src/`, `extension/` or the CLI ([ADR 0113](docs/decisions/0113-enforced-offline-behaviour.md)).
- **Paths stored inside a `.chd` file are untrusted.** Resolve them against the diagram's folder and keep them inside it ([ADR 0115](docs/decisions/0115-paths-stored-in-diagrams-are-untrusted.md)).
- The renderer is sandboxed with a narrow bridge to the main process ([ADR 0112](docs/decisions/0112-electron-hardening-sandbox-and-navigation.md)); don't widen it without a design pass.

## Releases

- **Version numbers** follow semantic versioning: PATCH for fixes, MINOR for a new feature people will notice or an additive file-format change, MAJOR for an incompatible change to the file format, the command line or saved preferences. Before 1.0.0 such an incompatible change is a MINOR bump, listed in the changelog (under File format or Changed); 1.0.0 is a deliberate decision to call those interfaces stable, after which the MAJOR rule applies. `package.json` and `package-lock.json` always hold the next release, not the last one: bump them (and open a changelog heading for that version) as soon as a release is tagged, then keep merging features, breaking ones included, until the maintainer decides the next release is due. Do not bump per epic. As a rule of thumb, keep reading what the previous MINOR version wrote for at least one MINOR version (after 1.0.0, one MAJOR version), and say in the changelog when a change breaks that. The one exception is when the epic itself is the release: the version bump goes on its branch.
- **`CHANGELOG.md`** gets an entry for every MINOR or MAJOR release: short, written for the people who use the tool (added, changed, file format), linking to the ADRs for the reasons. A PATCH release needs an entry only if people must know something.
- **Tags:** each release gets an annotated `vMAJOR.MINOR.PATCH` tag on master, on the commit that brings the release in. Pull requests are squash-merged, so never tag a commit on a feature branch. Pushing the tag makes CI build and publish the Windows installer ([ADR 0139](docs/decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md)), so the version bump and the changelog entry must already be on master.

## Beta features

A beta feature is shipped off by default and opt-in through Preferences, so the maintainer can gather testing before deciding. Each is in the registry in `src/shared/` with a `reviewBy` date; a test fails once that date has passed. Only the maintainer promotes a beta to core, postpones it (a new date) or deletes it, and he decides all three. Every time an epic is finished, before the next one is picked, go over the betas that are left and put each decision to him. A beta that adds a kind, a field or an operation is labelled beta in the CLI, the MCP server, the skill files and `docs/file-format.md`. A beta that is off hides only the way in, never the data.

## Documentation conventions

Split between in-code and high-level docs:

- **In-code**: technical/functional detail needed to understand a specific piece of code lives next to that code — a one-line comment above a tricky line, or a short block above/below a function definition. Keep it lean: skip comments where the code is already self-explanatory. Never restate what the code obviously does.
- **Comments cite ADRs, never epics.** Epics are work documents that get collapsed into an index and deleted, so a citation in code goes dead. A comment states the rule or the reason; who asked for something, or when, belongs in the ADR, not above the code. If a comment needs more than a few lines of rationale, the rationale belongs in an ADR and the comment links to it.
- **Examples**: a change that adds a feature people will see adds or extends a diagram under `examples/` that shows it, and `examples/README.md` names it ([ADR 0151](docs/decisions/0151-every-visible-feature-has-an-example-diagram.md)). The features sheet or any other example may carry it. Strive for every feature, but accept the slice that costs too much or is too minor to matter; a new feature always gets its example.
- **High-level**: purpose, design principles, how to build/run, functional overview, component overview — these live in `docs/architecture/` (and `docs/` more broadly), as markdown with images/diagrams where useful, organized into a logical tree as it grows. Not duplicated into code comments.
- **Diagrams of the app**: [`docs/architecture/CHD-data-flow.chd`](docs/architecture/CHD-data-flow.chd) (data flow) and [`docs/architecture/capabilities.chd`](docs/architecture/capabilities.chd) (capability map). When preparing a pull request, check that both are still true, notes and their lists of commands, tools and operations included, and update them in the same pull request. Change them by editing (the app, `chd edit` or `edit_diagram`), never by rewriting, so ids survive and the diff stays meaningful. On the capability map, something stored in a diagram counts as available in the MCP server when the server can write it, by an operation or by writing the file; an action counts only with a tool or operation of its own.

## Standing design rule: AI write paths

Any feature (existing or new) that lets an AI assistant write a `.chd` diagram — the bundled skill, `AGENTS.md` / copy-paste instructions, the `chd` CLI, the Claude Desktop (MCPB) extension, an in-app AI action — must include the stale-edit check: a write to an existing file is conditional on it being unchanged since the version the edit was based on (SHA-256 of the raw bytes), and a create fails if the file exists. See [docs/decisions/0109-stale-edit-check-for-every-ai-write-path.md](docs/decisions/0109-stale-edit-check-for-every-ai-write-path.md). Raise it in the design of any new writer rather than adding it afterwards. The protection runs one way: it shields the person's work from the assistant; shielding the assistant's work from the person is not required (we trust the person, not the assistant).

An assistant does what a person does and differs only in how: no operation or tool lets it choose an id or the name of a file the application makes (notes, linked diagrams, connection points), and a reference to a file that already exists is the only path it gives. A diagram itself may be named. See [docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md). Raise it in the design of any new operation.
