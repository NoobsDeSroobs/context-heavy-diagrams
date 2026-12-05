# 0223: Deleting notes and files

## Status
In Progress (design settled 2026-12-05). Logged 2026-11-30, from an assistant's feedback on the MCP server and the maintainer's wish that a deleted element takes its note with it.

## Goal
1. **A note leaves with its element.** Deleting an entity or a container in the app deletes its note file, so no orphan is left behind.
2. **An assistant can delete a note nothing refers to any more** without a shell and without the person doing it by hand, as an act of its own and not a side effect of editing.

Today no tool deletes a file: `remove_note` only removes the reference from the element, the `remove` operation leaves the note file, and deleting an element in the app does the same. The case that came up: three entities each had two identical note files, and cleaning that up needed `git rm` or a manual delete.

## Design
- **A diagram sits in a git repository, or something like it.** A deleted file can be brought back, so a hard delete is acceptable and no trash is needed. The guards below still hold: a delete should be deliberate, not careless.
- **A note belongs to one element.** Its file name is derived at save from the label and the id (`notePaths.ts`), so two elements never share a note file after a save; a pasted copy gets its own file by the save planner's `copy`. A cheap guard stays anyway: a file a remaining element still refers to is never deleted.
- **In the app, at save.** The save planner already unlinks old note files after a move; the notes of elements removed since the last save go in the same step. Done at save, so Ctrl+Z still brings the element and its note back. Only notes the app knows belonged to an element removed in this session, never old orphans. A cut that pastes must not lose the note.
- **From an assistant, two steps.** `edit_diagram` stays `write` ("deletes no file", [ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md) and the levels of 0229): its `remove` (and `remove_note`) answer with the note files they left unreferenced and say that `delete_file` must be called to remove them. A tool's level is of the tool, so deleting inside `edit_diagram` would make every edit `delete` level.
- **`delete_file(path, base_fingerprint)`**, level `delete`: conditional on the fingerprint of the version the assistant last read. It refuses a path outside the diagram's folder ([ADR 0115](../../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)), a type other than `.md` or `.txt`, and a file any diagram in the folder still refers to (diagrams outside the folder cannot be seen, and the description says so). The one implementation sits in the shared code behind the command line and the MCP server ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).
- **Finding old orphans:** a read-only list of note files no diagram refers to. Decide once the rest exists whether it is needed.

## Open questions
- Why an entity ended up with two identical note files. A copy cannot do it. A guess, not checked: a label rename followed by `set_note` writes a new derived name and leaves the old file. Check that first; it may mean the rename itself should move or report the note.
- A container's note goes with the container, but what was inside it moves up a level and keeps its own notes ([ADR 0012](../../decisions/0012-containers-are-connectable-not-rotatable-deletion-promotes-children-and-the-hierarchy-is-kept-honest.md)); check that nothing else is taken with it.

## Tasks
- [ ] Find where two identical note files came from (rename then `set_note`, or something else) and decide whether it needs its own fix.
- [ ] The app: a deleted entity or container takes its note at save, with undo and cut and paste intact, and tests.
- [ ] `delete_file` once in the shared code behind the command line and the MCP server, with tests (stale fingerprint, a file still referenced, a path outside the folder, a type that may not be deleted); the level table, manifest and help say `delete`.
- [ ] `remove` and `remove_note` name the notes they leave and say to call `delete_file`.
- [ ] A list of unreferenced notes, if still wanted.
- [ ] Tool descriptions, the skill and the assistant guidance; changelog.
