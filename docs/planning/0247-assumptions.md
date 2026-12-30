# Undo store: assumptions to review

Working note for [epic 0247](epics/0247-rethink-undo-and-redo.md). Made while building it unattended; delete once reviewed.

## Visible changes worth a look first

1. **Diagnostics, missing files:** *Remove* takes the reference away at once, as one step. The "Staged for removal on save" list is gone, Undo replaces it.
2. **Reselect** is Edit > Reselect, Ctrl/Cmd+Shift+D. Duplicate no longer answers to the shifted key. Used twice, it goes back and forth between the last two selections.
3. **Reload** keeps its confirmation, reworded. Undoing it makes the next save ask before writing over the outside change.

## Steps

- A step is what one action changed in what the file holds. Selection, measurements, which edge direction set is shown (my reading of D1) and what the security matrix hides are not changes.
- A gesture (drag, resize) is one step. A text, number or search field is one step from entering it to leaving it or pressing Enter; a slider and a colour picker on letting go.
- Releasing the mouse button ends any gesture, so that one never left open cannot swallow later changes.
- Steps merge (5 seconds, sliding, no maximum, broken by another selection) only for: position, size, rotation, style values, and dragged points whose number stays the same. Text, tags, adding, removing, settings and a behaviour's dragged label never merge.
- Undo takes back only the parts of the diagram the step changed. Elements and connections go together, with the selection they had.
- Not steps of their own: repairs while opening a file, the automatic highlight group resync, bend points carried along with a move, what a save writes back.

## Choices I made where nothing was agreed

- What a save writes back into an element (a renamed note's path, references moved by Save As) also applies to earlier steps. Without it, undoing a saved rename left the element pointing at a file that was gone (true before this work too).
- Undoing a reload before saving leaves the notes of elements added outside the app on disk.
- Reading back an unchanged file is no step.
- Linking a diagram: if the save is cancelled, the link stays as an unsaved change.

## Agreed but not built

- **Saying that an undone change was in a hidden set** (R6, D2).
- **Notes:** left as they were, since D7 is undecided. So undo does not unlink a newly created note, although the list says it should.
- Showing what undo changed (R5, deferred) and locked versions (parked).

## Still to do

- A new ADR to replace ADR 0018, if approved.
- Epic, undo list, `PROGRESS.md`, changelog, and the check of the two architecture diagrams before a pull request.
