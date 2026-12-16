# 0238: Choose what the MCP server may do when installing it

## Status
Not Started. Raised 2026-12-16 by the maintainer, while designing the export tool (0237).

## Goal
Whoever installs the MCP server chooses which levels of tool it offers: reading is always on, writing and deleting are each a switch, off until switched on. A tool above the chosen level is not available to the assistant.

## Why
What exists (2026-12-16):
- Every tool already has a level in [`toolLevels.mjs`](../../../extension/lib/toolLevels.mjs): read, write (creates files, or changes a diagram it has read the fingerprint of) or delete (replaces or deletes what exists), and the protocol hints follow it.
- The only switch today is `allow_update` in the extension's `user_config` (and `chd mcp --allow-update`), off by default: it lets `update_file` and `delete_file` work, and editing a diagram the assistant did not make in this session. Creating files and `edit_diagram` on its own diagrams are always on.
- A gateway or client can gate by level, but the person installing the server has no say of their own, and one tool cannot be gated per call, so a tool that may write is declared as writing.

## Questions for the design pass
- Defaults: write off by default means a new install can no longer create a diagram until the person switches it on. That changes what people have today (a saved-preference-like change, listed in the changelog). Is it the default the maintainer wants, or is write on and delete off as now?
- What happens to a tool that is switched off: not registered (the assistant never sees it, and cannot explain why), or listed and answering with a plain refusal that names the switch?
- How `allow_update` maps: it becomes the delete switch, or stays beside the two new ones? Which switch governs editing an existing diagram with `edit_diagram`?
- Where it is set: `user_config` in the manifest for the Claude Desktop extension, flags or environment for `chd mcp` (as `CHD_ALLOW_UPDATE` is today), and the same words in both.
- The `export_diagram` tool (0237) is at the write level, so with write off its preview is blocked too. Accepted when 0237 was decided; say so in the switch's own text.
- Does the CLI need the same switches? It runs as the person; probably not.

## Tasks
- [ ] Design pass with the maintainer on the questions above.
- [ ] The switches in the manifest and the command line, read from one place, with the levels from `toolLevels.mjs`.
- [ ] Tests: each level off, on, the default, a tool refused or missing, the mapping of `allow_update`.
- [ ] The manifest's tool list and descriptions, `ai-integration.md`, the extension's long description, the changelog (what changed for people who installed it), the skill files.

## Notes
- [ADR 0110](../../decisions/0110-claude-desktop-extension.md) is the extension's design; a change of its defaults may need an addendum (the maintainer decides; no ADR is written without a yes).
