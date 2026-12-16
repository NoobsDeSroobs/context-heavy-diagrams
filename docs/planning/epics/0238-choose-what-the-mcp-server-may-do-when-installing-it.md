# 0238: Choose what the MCP server may do when installing it

## Status
In Progress. Raised 2026-12-16 by the maintainer, while designing the export tool (0237). Built and tested on 2026-12-16; waiting for the maintainer to try the installs (Claude Desktop extension, the app's settings box, `chd mcp`).

## Goal
Whoever installs the MCP server chooses which levels of tool it offers: reading is always on, writing and deleting are each a switch, off until switched on. A tool above the chosen level is not available to the assistant.

## Why
What exists (2026-12-16):
- Every tool already has a level in [`toolLevels.mjs`](../../../extension/lib/toolLevels.mjs): read, write (creates files, or changes a diagram it has read the fingerprint of) or delete (replaces or deletes what exists), and the protocol hints follow it.
- The only switch today is `allow_update` in the extension's `user_config` (and `chd mcp --allow-update`), off by default: it lets `update_file` and `delete_file` work, and editing a diagram the assistant did not make in this session. Creating files and `edit_diagram` on its own diagrams are always on.
- A gateway or client can gate by level, but the person installing the server has no say of their own, and one tool cannot be gated per call, so a tool that may write is declared as writing.

## Questions for the design pass (decided 2026-12-16)
- Defaults: write off by default means a new install can no longer create a diagram until the person switches it on. That changes what people have today (a saved-preference-like change, listed in the changelog). Is it the default the maintainer wants, or is write on and delete off as now?
  **Decided: both off.** The changelog says so.
- What happens to a tool that is switched off: not registered (the assistant never sees it, and cannot explain why), or listed and answering with a plain refusal that names the switch?
  **Decided (revised the same day): every tool is offered, and the switches are checked inside the tool on the one operation that needs them (so `export_diagram` draws with write off and only refuses to save); a refusal names the setting, and the server's instructions name what is off. The switches are separate from the tool levels. `update_file` is a `write`; only `delete_file` is `delete`.**
- How `allow_update` maps: it becomes the delete switch, or stays beside the two new ones? Which switch governs editing an existing diagram with `edit_diagram`?
  **Decided: `allow_write` and `allow_delete` replace it; `--allow-update` stays for one MINOR and means both switches. The write switch covers editing existing diagrams (with the fingerprint), so the "made in this session" rule is gone.**
- Where it is set: `user_config` in the manifest for the Claude Desktop extension, flags or environment for `chd mcp` (as `CHD_ALLOW_UPDATE` is today), and the same words in both.
- The `export_diagram` tool (0237) is at the write level, so with write off its preview is blocked too. Accepted when 0237 was decided; say so in the switch's own text.
- Does the CLI need the same switches? It runs as the person; probably not.

## Tasks
- [x] Design pass with the maintainer on the questions above.
- [x] The switches in the manifest, `chd mcp` and the app's settings box, defined once in `src/shared/ai/mcpSwitches.ts`, with the levels from `toolLevels.mjs`.
- [x] Two gates on the switches: each tool at its start, and `guardedFs.mjs` under every write and delete, with a test that no tool changes the folder with both off and that `tools.mjs` uses no raw file function.
- [x] Tests: each level off, on, the default, a tool refused or missing, the alias `--allow-update`, the manifest held to the table.
- [x] The manifest's tool list and descriptions, `ai-integration.md`, `cli-reference.md`, `packaging.md`, the extension's long description, the changelog.
- [x] The maintainer tried the Claude Desktop install (works) and found the Other apps flow (folder picker, one button, then two alerts) poor.
- [x] Other apps: one dialog with the folder, the two switches (off) and Cancel / Copy MCP config, replacing the picker and the message boxes.
- [ ] The maintainer tries the new dialog and `chd mcp` with each flag.
- [x] ADR 0110 corrected to describe the two switches (no addendum, as the maintainer decided).

## Notes
- [ADR 0110](../../decisions/0110-claude-desktop-extension.md) is the extension's design; a change of its defaults may need an addendum (the maintainer decides; no ADR is written without a yes).
