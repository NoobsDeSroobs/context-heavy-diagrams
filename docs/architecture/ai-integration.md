# AI integration

How a person who has just installed the app gets Claude (or another assistant) working on their `.chd` diagrams, without hand-feeding it a spec, a skill or a server. There is no single mechanism: people use assistants in three different ways, and each way can only consume a different kind of delivery. The app's job is to deliver the format knowledge and a way to check an edit, in whichever shape the person's setup can use, from one menu.

All of it sits behind one switch: **AI features** (the `aiFeaturesEnabled` preference, default on, set at install time on Windows and changeable in Preferences — [ADR 0103](../decisions/0103-ai-menu-and-feature-preference.md)). The preference only shows or hides the **AI** menu; it gates the interface, not any capability.

## The three setups

| The person is using… | They do | The assistant gets | Notes |
|---|---|---|---|
| A **chat with no tools** (any assistant, any OS) | AI → **Copy AI instructions**, paste it into the chat, then paste or attach the `.chd` | A short, hand-kept primer: the structure and the traps that corrupt files | No validation, and the person moves the file by hand. Works everywhere, including Linux. |
| An **agent in a folder with a shell** (Claude Code, Cursor, Codex, …) | AI → **Set up a folder for AI agents…** and choose the folder | `AGENTS.md` (read by most agents) and `CLAUDE.md` (Claude Code) pointing at a copy of the **skill** (core rules, field reference, authoring and layout guides, a validator script); the **`chd` command line** ([ADR 0106](../decisions/0106-chd-command-line-tool.md)) for `spec`, `validate`, `hash`, and `edit` / `ask` to build a diagram without writing the JSON ([ADR 0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)) | The agent edits files with its own tools. Windows, macOS and Linux. |
| **Claude Desktop** (chat, no shell) | AI → **Install the MCP server for → Claude Desktop…**, then choose a folder in Claude Desktop ([ADR 0110](../decisions/0110-claude-desktop-extension.md)) | A local MCP server limited to that folder: `list_files` (which also names the folder it serves), `get_format_spec` (core rules by default, the references one topic at a time), `validate_diagram`, `validate_metamodel`, `check_diagram` (a diagram metamodel applied to a diagram), `diff_diagrams` (what changed, between two files or since a git commit), `read_file` (whole or by line range), `search_files` (text or a regular expression in the folder's files, run in the extension itself with no shell), `create_file` (diagrams, notes and metamodels), `edit_diagram`, `inspect_diagram` and `room_for_label` (building a diagram step by step, [ADR 0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)), and `update_file` only if the person turns it on | Windows and macOS only (Claude Desktop does not exist on Linux). Runs locally, no network of its own. |
| **Another app that uses MCP servers** (Claude Code, Cursor, …) | AI → **Install the MCP server for → Other apps: copy server settings…**, choose the folder and whether existing files may be changed, then paste the settings into the app ([ADR 0110](../decisions/0110-claude-desktop-extension.md)) | The same server, started by the app with `chd mcp <folder>` (`--allow-update` only if the person ticked it) | Windows, macOS and Linux, except from an AppImage, whose files move on every start. Runs locally, no network of its own. |

What the setups share is deliberately small: the format knowledge, a validator, and one safety rule.

## Where the knowledge comes from

One chain, from the spec outward. When the file format changes, every link has to follow:

| Piece | What it is | How it stays current |
|---|---|---|
| [`docs/file-format.md`](../file-format.md) | The authoritative, standalone spec | Edited with the `schema.ts` files under `src/shared/` (standing rule) |
| `resources/ai/skills/chd-diagrams/` | The skill: core rules (`SKILL.md`), `references/` (field reference, authoring guide, layout guide) and `scripts/validate_chd.mjs` | Edited by hand to mirror the spec. The single source of truth for everything below |
| `.claude/skills/chd-diagrams/` | A synced copy so this repository's own agents use the same skill | `npm run sync-ai`; a test fails if it drifts |
| `src/shared/ai/aiInstructions.ts` | The short copy-paste primer | Edited by hand; a test guards its key rules and its size |
| `chd spec`, `chd validate` | The command line reads the skill files and runs the validator | Nothing to do — it reads the skill |
| `chd edit`, `chd ask` | The operations of [ADR 0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md) run on a file in the current folder, with the stale-edit check (`--base`), and the two questions about layout. The skill tells an assistant to prefer them to writing the JSON | `src/cli/editCommand.ts`, built into `resources/cli/edit.mjs` |
| `chd diff` | What changed in a diagram between two files, or between the file and a git revision: security, links and notes, modified, restyled, removed, added, the same review as the app's compare window; `--match` pairs elements whose ids were replaced by a rewrite. The skill tells an assistant to run it after an edit and say what it changed. Read-only | `src/cli/diffCommand.ts`, built into `resources/cli/diff.mjs` |
| `chd check` | Applies a diagram metamodel (an architecture style's rules) to a diagram; the skill's `references/conformance.md` (also `chd spec conformance`) tells an assistant what a diagram needs and how to report findings ([ADR 0131](../decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md)) | Edited with the metamodel format ([metamodel-format.md](../metamodel-format.md)) |
| The MCP server (the Claude Desktop extension and `chd mcp`) | One bundle with the skill text and the validator baked in | Rebuilt by every app build (`npm run build:extension`), so it always matches the version that shipped it |

So a format change means: update `docs/file-format.md`, the skill's `SKILL.md` and `references/field-reference.md`, the primer if a trap changed, then `npm run sync-ai`. The rest follows from the build.

## One implementation, two front doors

The command line and the MCP server give the same answers ([ADR 0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)). Every check is written once in shared code, and each front door only reads its inputs and passes them in:

| Capability | `chd` | MCP tool | Shared code |
|---|---|---|---|
| Format rules | `chd spec [topic]` | `get_format_spec` | the skill files |
| Validate | `chd validate` (`-` reads a diagram from stdin) | `validate_diagram` (a file or text), and on every write | `resources/ai/skills/chd-diagrams/scripts/validate_chd.mjs` |
| Validate a metamodel | `chd validate file.chdmeta` | `validate_metamodel`, and on every write | `metamodelProblems` in `src/shared/conformance/report.ts` |
| Fingerprint | `chd hash` | returned by `read_file` | SHA-256 of the bytes |
| Conformance check | `chd check` | `check_diagram` | `src/shared/conformance/report.ts` |
| Review of changes | `chd diff` | `diff_diagrams` | `src/shared/compare/report.ts` |
| Build a diagram step by step (elements, edges, tags, required tags, highlights, legend, links, notes) | `chd edit`, `chd ask inspect`, `chd ask room` | `edit_diagram`, `inspect_diagram`, `room_for_label` | `src/shared/edit/`, `src/shared/tagging/`, `src/shared/layout/` |
| SVG, PNG, draw.io and HTML export | `chd export` | `export_diagram`: returns the drawing (a PNG as an image the assistant can look at), or with `save` writes it beside the diagram, replacing only an earlier export of its own | `src/cli/exportCommand.ts` (`renderExport`), `src/shared/export/` |
| Listing, reading and searching files | the shell (`ls`, `cat`, `grep`) | `list_files`, `read_file`, `search_files` | none: the server has no shell |

`src/cli/parity.test.mjs` runs the real command line and the server's tools over the same diagrams and compares what each returns, and fails if a `chd` command is in neither the table above nor the test's list of commands that are command-line only, or a server tool is behind no command and not on its list of server-only tools. For `chd edit` and `edit_diagram` it requires the same answer and the same bytes on disk. Two differences are intended: the server leaves the folder's own path out of its messages so it does not go to the provider, and it reads a metamodel only from its built-in ones or a `.chdmeta` file in the folder. A draft given as text goes by `(stdin)` on the command line (`-`) and `(inline)` or `new content` in the server ([ADR 0131](../decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md)). The git form of `chd diff` is in the server too, as a `revision` argument ([ADR 0142](../decisions/0142-the-extension-may-run-git-show-to-read-an-earlier-version.md)). A pass in an assistant session is advice and a guard against writing a broken file; a pipeline relies on `chd`, which exits with a status.

## Draft, then review

What an assistant writes is a draft. The skill tells it to run `chd diff` after an edit and say what changed, and the person reviews the same result in the app's compare window. The extension reads any file in its folder except a blacklist of executables, installers, archives, disk images, video and audio (what the assistant can make of a binary file depends on the client); layout is left to the assistant and the person, because there is no automatic layout: the answers of `edit_diagram` and `inspect_diagram` (and `chd edit`, `chd ask inspect`) list what is wrong with the layout as it is drawn, including edges across elements, crossing edges and labels on things, so an assistant can fix what it cannot see ([ADR 0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)). A sample prompt is in the [README](../../README.md#draft-with-an-assistant-then-review).

## Rules every path follows

- **Stale-edit check** ([ADR 0109](../decisions/0109-stale-edit-check-for-every-ai-write-path.md)). A write to an existing file is conditional on it being unchanged since the version the edit was based on, using the SHA-256 of the file's bytes; a create fails if the file exists. The extension enforces it; the skill, `AGENTS.md` and the primer instruct it; `chd hash` prints the fingerprint. Any new way of letting an assistant write a diagram must carry it.
- **Opt-in writes.** The extension cannot modify an existing file unless the person ticked "Allow Claude to modify existing files (can cause data loss)" when installing it. There are no backups or other safeguards beyond that and the check: the files are plain text for version control.
- **Confinement.** The extension touches one folder the person chose, reads any file in it but the blacklisted types ([ADR 0110](../decisions/0110-claude-desktop-extension.md)), and writes only `.chd`, `.md`, `.txt`, `.svg` and `.chdmeta` (a diagram metamodel, validated first, [ADR 0131](../decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md)); dot-files such as `.env` are never accessed, and nothing runnable can be written. The one program it starts is `git show`, read-only ([ADR 0142](../decisions/0142-the-extension-may-run-git-show-to-read-an-earlier-version.md)).
- **Nothing leaves the machine by itself, but what an assistant reads does.** The extension, the CLI and the folder files make no network connections. Whatever an assistant reads in order to help is sent to its provider as part of the conversation. The installer's AI checkbox, the extension's description, the install dialog and a coloured notice at the top of the AI menu ("Could cause data leaks…") all say so.

## Where things live

- Menu items: `src/renderer/src/useMenus.ts` (the AI menu); main-process handlers in `src/main/ai/ai.ts` and `src/main/ai/aiFolder.ts`.
- Bundled material: `resources/ai/` (skill, `AGENTS.md`/`CLAUDE.md` templates) and `resources/cli/chd.mjs`.
- The extension: source in `extension/`, built by `scripts/build-extension.mjs` into `resources/extension/` (see [packaging](packaging.md#the-claude-desktop-extension)).

## What a tool can change

Every MCP tool and every `chd` command has a level, so a person, a client or a gateway can allow the reading tools without asking and look closer at the others. `read` changes nothing. `write` creates files, or changes a diagram only with the fingerprint of the version the edit was based on ([ADR 0109](../decisions/0109-stale-edit-check-for-every-ai-write-path.md)); it deletes no file and never replaces a note file. `delete` can replace or delete existing content: it is the protocol's "destructive", and only `update_file` and `delete_file`, which exist only with `--allow-update`, have it. Removing an element inside a diagram is a change to that diagram, so `edit_diagram` is `write`; a note the element pointed at stays on disk, the answer names it (`leftBehind`) and says that deleting it is a step of its own. `delete_file` deletes one `.md` or `.txt` file that no diagram in the folder uses, with the fingerprint of the version read; the folder is assumed to be under version control, so there is no trash.

The levels are one table in `extension/lib/toolLevels.mjs`. The server registers each tool through it, so a tool without a level cannot exist, and it gives the level three ways: the protocol's hints (`readOnlyHint`, and `destructiveHint` on the writers, `openWorldHint: false` on all), the first words of the description ("Read-only.", "Writes; deletes no file.", "Destructive: replaces or deletes existing files."), and `_meta` under `chd/level`, for a gateway that wants the three levels. The extension's `manifest.json` repeats the words in each tool's description; a test fails if a tool, its hints, its description or the manifest disagree. The command line has the same in a table in `resources/cli/chd.mjs`: `chd --help` groups the commands by level, each command's help says it on its second line, and [the CLI reference](../cli-reference.md) has a column for it.
