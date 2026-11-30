# 0223: Deleting notes and files

## Status
Not Started. Logged 2026-11-30, from an assistant's feedback on the MCP server and the maintainer's wish that a deleted element takes its note with it. Parked; needs a design pass before any build.

## Goal
1. **A note leaves with its element.** Deleting an entity or a container deletes its note file as well, in the app and from an assistant's `remove`, so no orphan is left behind.
2. **An assistant can delete a file it has no more use for** (most of all a note file nothing refers to) without a shell and without the person doing it by hand.

Today no tool deletes a file: `remove_note` only removes the reference from the element, the `remove` operation leaves the note file, and deleting an element in the app does the same. The case that came up: three entities each had two identical note files, one per copy of the entity, and cleaning that up needed `git rm` or a manual delete.

## What there is today
- The tools can create (`create_file`, never over an existing file) and update (`update_file`, only with the fingerprint of the version the edit was based on), and only `.chd`, `.md`, `.txt`, `.svg` and `.chdmeta` files.
- `remove_note` detaches a note from an element and leaves the file; so does `remove`, and so does a delete in the app.
- A deletion is the one write that cannot be undone from inside the tool, unless the folder is under git.

## Ideas
- **Notes follow their element, in the app.** A note is deleted when the diagram is saved, not when the element is deleted, so Ctrl+Z still brings the element and its note back. Only the notes of elements removed in this session are deleted, never notes that were already orphans.
- **Cut and paste** must not lose a note: if cut is delete-then-recreate, paste brings the note's text back.
- **Notes follow their element, from an assistant.** `remove` answers with the note file it leaves, and the tool deletes it under the same guards as below.
- **A `delete_file` tool** that follows the standing rules of an AI write path ([ADR 0109](../../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)): conditional on the fingerprint of the version the assistant last read, so a file edited since is not removed.
- **Guards for every delete:** a path kept inside the diagram's folder ([ADR 0115](../../../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)), only the file types the tools may write, and only a file no other element or diagram refers to.
- **A way to find the candidates:** a list of note files in the folder that no diagram refers to (an orphan check), which is also useful to a person.
- **The system's trash** and not a hard delete, if that can be done the same on Linux and Windows without a shell; otherwise a hard delete, and the tool says so.

## Open questions
- Does the person confirm each delete, or is the stale-edit check enough? A deletion is the one tool that destroys something outright.
- A container's note goes with the container, but what was inside it moves up a level and keeps its own notes ([ADR 0012](../../../decisions/0012-containers-are-connectable-not-rotatable-deletion-promotes-children-and-the-hierarchy-is-kept-honest.md)); check that nothing else is taken with it.
- Whether the duplicate notes are the real problem: why copying an entity left two files, and whether copying should share the file or the assistants' tools should tell the copies apart. Look at that first; it may remove most of the need for the general tool. The delete of a note with its element would not have removed those two files, only the leftovers of deleted copies.
- Whether it belongs in the command line too, so a pipeline and an assistant behave alike ([ADR 0138](../../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).

## Tasks
- [ ] Look at why a copy of an entity leaves a second, identical note file, and whether that is as meant.
- [ ] Design the delete with the maintainer: when a note is deleted in the app (at save), the guards, trash or hard delete, orphans only or any file, and whether an ADR is needed (the maintainer decides).
- [ ] The app: a deleted entity or container takes its note with it at save, with undo and cut and paste intact, and tests.
- [ ] Build the delete once, in the shared code behind the command line and the MCP server, with tests (stale fingerprint, a file still referenced, a path outside the folder, a file type that may not be written), and let `remove` use it.
- [ ] Tool descriptions, the skill and the assistant guidance; changelog.
