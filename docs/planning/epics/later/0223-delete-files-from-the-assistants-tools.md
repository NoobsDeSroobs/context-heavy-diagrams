# 0223: Delete files from the assistants' tools

## Status
Not Started. Logged 2026-11-30, from an assistant's feedback on the MCP server. Parked; needs a design pass before any build.

## Goal
An assistant can remove a file it has no more use for (most of all a note file nothing refers to) without a shell and without the person doing it by hand. Today no tool deletes a file: `remove_note` only removes the reference from the element, so the note file stays on disk. The case that came up: three entities each had two identical note files, one per copy of the entity, and cleaning that up needed `git rm` or a manual delete.

## What there is today
- The tools can create (`create_file`, never over an existing file) and update (`update_file`, only with the fingerprint of the version the edit was based on), and only `.chd`, `.md`, `.txt`, `.svg` and `.chdmeta` files.
- `remove_note` detaches a note from an element and leaves the file.
- A deletion is the one write that cannot be undone from inside the tool, unless the folder is under git.

## Ideas
- A `delete_file` tool that follows the standing rules of an AI write path ([ADR 0109](../../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)): the delete is conditional on the fingerprint of the version the assistant last read, so a file edited since is not removed.
- Limited to what the tools may write (the same file types) and to the chosen folder, with a path kept inside it ([ADR 0115](../../../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)).
- Only a file no diagram refers to, so a diagram never points at a note that is gone; or a report of what still refers to it, and a refusal.
- A way to find the candidates: a list of note files in the folder that no diagram refers to (an orphan check), which is also useful to a person.
- Moves to the system's trash and not a hard delete, if that can be done the same on Linux and Windows without a shell; otherwise a hard delete, and the tool says so.

## Open questions
- Does the person confirm each delete, or is the stale-edit check enough? A deletion is the one tool that destroys something outright.
- Whether the duplicate notes are the real problem: why copying an entity left two files, and whether copying should share the file or the assistants' tools should tell the copies apart. Look at that first; it may remove most of the need.
- Whether it belongs in the command line too, so a pipeline and an assistant behave alike ([ADR 0138](../../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).

## Tasks
- [ ] Look at why a copy of an entity leaves a second, identical note file, and whether that is as meant.
- [ ] Design the delete with the maintainer: the guards, the trash or hard delete, orphans only or any file, and whether an ADR is needed (the maintainer decides).
- [ ] Build it once, in the shared code behind the command line and the MCP server, with tests (stale fingerprint, a file still referenced, a path outside the folder, a file type that may not be written).
- [ ] Tool descriptions, the skill and the assistant guidance; changelog.
