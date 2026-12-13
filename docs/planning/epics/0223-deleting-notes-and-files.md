# 0223: Deleting notes and files

## Status
In Progress (design settled 2026-12-05). Logged 2026-11-30, from an assistant's feedback on the MCP server and the maintainer's wish that a deleted element takes its note with it.

## Goal
1. **A note leaves with its element.** Deleting an entity or a container in the app deletes its note file, so no orphan is left behind.
2. **An assistant can delete a note nothing refers to any more** without a shell and without the person doing it by hand, as an act of its own and not a side effect of editing.

Today no tool deletes a file: `remove_note` only removes the reference from the element, the `remove` operation leaves the note file, and deleting an element in the app does the same. The case that came up: three entities each had two identical note files, and cleaning that up needed `git rm` or a manual delete.

## Design
- **A diagram sits in a git repository, or something like it.** A deleted file can be brought back, so a hard delete is acceptable and no trash is needed. The guards below still hold: a delete should be deliberate, not careless.
- **A note belongs to one element.** Its file name is derived at save from the label and the id (`notePaths.ts`), so two elements never share a note file after a save. A copy never carries the path: copy and cut put the note's text on the clipboard, and a paste, Ctrl+D and Alt+drag make an unsaved note of its own for each copy (the table paste's way), identical within and across diagrams. A file a remaining element still refers to is never deleted, and a save neither moves nor deletes a file another diagram in the folder still names.
- **In the app, at save.** The save planner already unlinks old note files after a move; the notes of elements removed since the last save go in the same step. Done at save, so Ctrl+Z still brings the element and its note back. Only notes the app knows belonged to an element removed in this session, never old orphans. A cut that pastes must not lose the note.
- **From an assistant, two steps.** `edit_diagram` stays `write` ("deletes no file", [ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md) and the levels of 0229): its `remove` (and `remove_note`) answer with the note files they left unreferenced and say that `delete_file` must be called to remove them. A tool's level is of the tool, so deleting inside `edit_diagram` would make every edit `delete` level.
- **`delete_file(path, base_fingerprint)`**, level `delete`: conditional on the fingerprint of the version the assistant last read. It refuses a path outside the diagram's folder ([ADR 0115](../../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)), a type other than `.md` or `.txt`, and a file any diagram in the folder still refers to (diagrams outside the folder cannot be seen, and the description says so). The one implementation sits in the shared code behind the command line and the MCP server ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).
- **Finding old orphans:** a read-only list of note files no diagram refers to. Decide once the rest exists whether it is needed.

## What was found
- **The duplicates** most likely come from an assistant recreating an element (a `remove` and a new `add_entity`, so a new id and a new derived note name) while the first element's note stayed. A rename does not do it: `set_note` refuses an element that already has a note, and the editor moves the file at save. Not checked against the original case.
- **Copy, cut and duplicate shared the note** (found by the maintainer's try in the app, below): the copy kept the original's path, so a save moved the file, or deleted it with the cut element. Now the text travels in the clipboard payload (`notes`, by element id; an older build's payload has none and its paste has no note) and every copy writes a note of its own at its next save. Undoing a paste leaves its unsaved note text listed in Diagnostics, as for any note typed into an element that was then removed.
- **Undo after the save:** the removed element comes back with a note path and no file. The main process hands back the text it deleted, and the next save writes it again.
- **A container** takes only its own note; what was inside moves up and keeps its notes.
- **A save moves a note that two diagrams share (found by the maintainer's try in the app, 2026-12-13; not caused by this epic, the move code is older).** `examples/review/shop-after.chd` points its Payments at `shop-before/notes/Payments-pay.md`. Copying Payments from shop-before into shop-after pasted a second entity (`Payments-copy`) whose path paste relabelled to `shop-after/notes/Payments-pay.md`, the name the original wants too. At save the planner *moves* each note to its derived name and the executor unlinks every old name afterwards: the original's note was copied there, the copy's move then copied it on to `Payments-copy-52498d.md`, and unlinking its old name removed the file the original had just been given. Result: shop-before's note gone, the original left with a path to nothing, and the text only in the copy's file. Any save of shop-after would also have moved shop-before's file, paste or no paste. Fixed in this epic: no copy shares a path now, and the save keeps an old name another diagram in the folder still names.

## Tasks
- [x] Find where two identical note files came from
- [x] The app: a deleted entity or container takes its note at save, never one another element points at, undo after the save writes it back; tests (pure rules, the save executor on a real folder, the canvas)
- [x] `delete_file` in the extension (on only with `--allow-update`, level `delete`), tests; the level table, manifest and parity test say so. No command-line twin: a shell deletes files, as it writes them
- [x] `remove` and `remove_note` name the note they leave (`leftBehind`, a notice), also on the command line
- [x] Skill, levels document, changelog
- [x] Copy, cut, Ctrl+D and Alt+drag give the copy a note of its own; a save keeps a file another diagram still names; tests
- [x] Tried by the maintainer in the app (2026-12-13): delete an element with a note and save, undo after the save and save again, copy and cut Payments between the review diagrams, Ctrl+D, Alt+drag, undo of a paste, and `delete_file` and `remove` from an assistant. Not tried: Linux

## Left out
- A list of unreferenced notes in a folder. The answer to a `remove` names the note it left; old orphans can be found with a shell until someone needs better.
