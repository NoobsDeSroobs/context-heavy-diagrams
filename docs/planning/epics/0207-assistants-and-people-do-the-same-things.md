# 0207: Assistants and people do the same things

## Status
**Update 2026-11-30:** [ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md) states the principle for ids and note file names, and those are done. Some tools still let the caller choose a name or a path (`add_new_linked_diagram` still takes an optional `name`), so this audit is what makes the ADR true of the whole tool.

In Progress (2026-12-01): the audit is done and written below; the decisions are the maintainer's. Logged 2026-11-25, left over from the note file names epic (0206 in the completed index).

## Goal
A person and an assistant can do the same things and differ only in how: one element at a time or in bulk, and the format they write. Only the application writes and changes files. Neither chooses the name of a file, except a diagram itself, and a reference to a file that already exists is the only path either gives. Note file names and element ids are done; this audits the rest.

## Audit (2026-12-01)
Every operation of the shared edit core and every MCP tool was read for a `name`, a `path` or a file it writes. Names that live inside the diagram (tags, legend labels, visibility sets, stories, handles) are what a person types too, and are left out.

| Where | What the caller can choose | A person in the app | Proposal |
| --- | --- | --- | --- |
| `add_new_linked_diagram` `name` | the file name of the new diagram | none: the file is named after the element's label (a rename changes the label) | drop `name`; the file comes from the label, as the editor makes it, and a clash takes the next free number |
| `add_connection_point` `pointId` | the id of a connection point | none: the app makes `cp-N` | drop `pointId`; the answer still gives the id. The cost: a point made in a call cannot be used by an edge in the same call, so also allow a handle (`as`) on this operation, usable in `fromHandle` and `toHandle` |
| `link_to_existing_diagram` `path` | any path inside the folder, also one that does not exist (the answer warns outside the linked folder) | picks a file that exists | refuse a path that does not exist, so "existing" is true; a new diagram is `add_new_linked_diagram` |
| `create_file` | the path of any new `.chd`, `.md`, `.txt`, `.svg` or `.chdmeta` | a diagram is saved under a name the person picks; notes, icons and supporting documents are not made by naming a file | stays: a diagram names itself, and supporting documents are the point of ADR 0110. No operation points a note at a file made this way, so it cannot stand in for a note |
| `update_file` | the path of an existing file, with its fingerprint | edits the text of a note or a diagram | stays: it changes what is there; the stale-edit check holds |
| `edit_diagram` / `chd edit` `file` | the diagram, created if it is new | the diagram itself | stays: the one file an assistant may name, by the goal above |
| `set_note` | no name since 0206 | | done |
| `chd export --out` and `chd` outputs | where an export goes | Save as | stays: an export is a copy, not a part of the diagram |

## Tasks
- [x] Audit every assistant operation and tool that takes a `name` or a `path`, or writes a file, against what a person can do in the app (above).
- [x] Decide each one: the tool derives it, or it stays and the reason is written down. Decided 2026-12-01 as in the table: `name`, `pointId` and a missing link target go; the rest stays. Built, with tests, the operations help and the changelog.
- [x] The principle: an extension of ADR 0138 (no new ADR) and a line in the standing design rules of `CLAUDE.md` next to the stale-edit check.
- [x] Tests, the tool descriptions, the skill and the changelog for each change.

## Notes
- Done under 0206: a note's file name is made by the application from the label and the end of the element's id, and the tool makes every id (an operation names what it makes with a handle that lives for one call, [ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).
- An accepted outlier: a file made by hand outside the application.
