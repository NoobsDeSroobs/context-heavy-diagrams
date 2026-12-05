# 0229: Say what a tool can change

## Status
Built (2026-12-05), waiting for the maintainer to confirm. Logged 2026-12-04 from the maintainer's request: every MCP tool should show whether it only reads, can write, or can delete, and the command line too.

## Goal
A person, client or gateway that sees the tool list of the extension (or the help of `chd`) can tell which tools only read, which can write and which can destroy something. The label is true, comes from one place, and a test keeps it from drifting from what a tool does.

## Decided
- **Three levels:** `read` changes nothing; `write` creates files, or changes a diagram only with the fingerprint of the version the edit was based on, and deletes no file; `delete` is the protocol's "destructive", can replace or delete existing content.
- **`edit_diagram` is `write`.** Checked in `extension/lib/tools.mjs`: the only `rmSync` calls on the write path undo files the same call created. A removal inside a diagram changes the diagram, and a note the element pointed at stays on disk. `create_file` is `write` (it never overwrites). `update_file`, which exists only with `--allow-update`, is `delete`. No tool deletes a file ([0223](later/0223-deleting-notes-and-files.md) would add one, and would be a new level of use).
- **Said three ways in the MCP server:** the protocol's hints (`readOnlyHint`; `destructiveHint` on the writers; `openWorldHint: false`), the first words of each description, and `_meta` under `chd/level`. The manifest repeats the words.
- **The command line:** `chd --help` groups the commands by level, each command's help says it on its second line, and the CLI reference has a column. `export` and `mcp` are `write` (`export` creates or replaces its output file and never a diagram; `mcp` serves the writers, and with `--allow-update` can replace files).
- **The level is of the tool, not the call.** `edit_diagram` with only `move` is a smaller change than one with `remove`, which the protocol cannot show.

## Tasks
- [x] Decide the levels, `edit_diagram` first.
- [x] One table (`extension/lib/toolLevels.mjs`); the server registers every tool through it, so one without a level cannot exist; tests that the hints, descriptions, `_meta` and the manifest agree.
- [x] The level in `chd` help, the overview and the CLI reference, with a test.
- [x] Docs (`docs/architecture/ai-integration.md`) and the changelog.
- [ ] See what Claude Desktop and the MCP inspector show for each hint, and change the wording if it reads badly.
- [ ] A test that a `read` tool writes nothing (run each reader against a folder and compare it before and after).
