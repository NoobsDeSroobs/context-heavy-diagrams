# 0229: Say what a tool can change

## Status
Not Started. Logged 2026-12-04 from the maintainer's request: every MCP tool should show whether it only reads, can write, or can delete, and the command line maybe too. Needs a design pass with the maintainer before any build.

## Goal
A person who sees the tool list of the extension (or the help of `chd`) can tell at a glance which tools are safe to allow without asking, which can change a file, and which can destroy something. The label is true, comes from one place, and is checked by a test so it cannot drift from what a tool does.

## What there is today
- The MCP server marks each tool with the protocol's hints in `extension/createServer.mjs`: `readOnlyHint: true` on the readers, and `destructiveHint` on the writers. `edit_diagram` and `create_file` say `destructiveHint: false`; `update_file` says `true`.
- The protocol has no "delete" level of its own: a tool is read-only, or not, and a non-read-only tool may be destructive (it deletes or overwrites). So "read, write, delete" has to be built from those two hints, or said in the title or description as well.
- `edit_diagram` is marked non-destructive, but it can `remove` elements and change an existing diagram, guarded by the fingerprint ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)); `update_file` replaces a whole file. No tool deletes a file today ([0223](later/0223-deleting-notes-and-files.md) would add one).
- The command line has no label. Each command says in prose what it does (`chd check` "only reads the diagram", `chd export` "never overwrites a diagram"); `chd edit` and `chd mcp` write; there is no uniform tag in `chd` usage or in [the CLI reference](../../cli-reference.md).

## Ideas
- **Three levels, one table.** Each tool and command is `read`, `write` or `delete`, kept in one list in the shared code that the MCP server and the command-line help both read. A test fails if a tool is registered without a level.
- **Map to the protocol honestly.** `read` = `readOnlyHint: true`; `write` = `readOnlyHint: false, destructiveHint: false`; `delete` = `destructiveHint: true`. Decide which `edit_diagram` is: its `remove` and its changes to an existing file make a case for `delete`, but that would make the main tool look dangerous and a client may ask the person to confirm every call. The alternative is a per-operation split that the protocol cannot show.
- **Say it in words too,** since clients differ in what they show: a short prefix in the title or the first words of the description ("Read-only.", "Writes.", "Can delete."). The descriptions of several readers already say "Read-only".
- **Command line:** the level in `chd --help` and at the top of each command's usage, and a column in the CLI reference; `chd export` and `chd edit` also say what they write and what they will not overwrite.
- **Where else the level shows:** the skill files and `AGENTS.md`, which list the tools.

## Open questions
- What is `edit_diagram`: write or delete? And is `create_file` write when it never overwrites?
- Does the level describe the tool or the call? `edit_diagram` with only `move` operations is a smaller change than one with `remove`.
- Does the extension read-only mode (`allowUpdate` off) change a tool's level, as it removes `update_file`?
- Do clients show the hints at all, and how: look at Claude Desktop's list of the extension's tools and at the MCP inspector before choosing the wording.
- Whether this is an ADR (the maintainer decides): it is a rule about what an assistant is told it may do, but it may be only a convention in the tool list.

## Tasks
- [ ] See what a client shows for each hint (Claude Desktop, the MCP inspector) and which wording reads best.
- [ ] Decide the levels with the maintainer, `edit_diagram` first.
- [ ] One table of tools and commands with their level in the shared code; the MCP server takes its annotations and its description prefix from it; a test that every registered tool has a level and that a `read` tool writes nothing.
- [ ] The level in `chd` help and in the CLI reference.
- [ ] The skill files, `AGENTS.md`, the extension's manifest if it lists tools, and the changelog.
