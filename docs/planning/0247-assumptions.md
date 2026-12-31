# Undo store: assumptions to review

Working note for [epic 0247](epics/0247-rethink-undo-and-redo.md). Made while building it unattended; delete once reviewed.

## Visible changes worth a look first

1. **Diagnostics, missing files:** *Remove* takes the reference away at once, as one step. The "Staged for removal on save" list is gone, Undo replaces it.
2. **Reselect** is Edit > Reselect, Ctrl/Cmd+Shift+D. Duplicate no longer answers to the shifted key. Used twice, it goes back and forth between the last two selections.
3. **Reload** keeps its confirmation popup, reworded: unsaved changes, note text included, can be brought back with Undo. Undoing a reload brings the changed-on-disk ribbon back, and the next save asks before writing over the outside change.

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
- A new note's link is a step, taken by the save that writes the note. Before that save, Undo does not touch the note. Undoing the step removes the link and keeps the file, also if the element is removed afterwards. A note with unsaved text keeps it, and the next save links it again.
- Undoing a saved rename gives the note its old file name back at the next save.
- Linking a diagram: if the save is cancelled, the link stays as an unsaved change.

## Hidden changes (R6)

- Undo and redo show a notice naming the hidden visibility sets; it goes when they are shown, or on Dismiss. It does not show the sets for you.
- What undo brings back into a hidden set is not selected, so that Delete cannot reach it.

## The History panel and pins

A copy set aside to restore later was built first and replaced by the pin (decided 2026-12-31).

- **Where:** a docked panel, Edit > History…, with no keyboard shortcut. It lists the steps newest first, and clicking one goes there by undoing or redoing.
- **A pin** only stops a step from being dropped as too old. Pinned steps do not count towards the limit.
- **A change made from an earlier step** removes the steps ahead, pinned or not.
- **Where steps in between were dropped** there is no mark, and Ctrl+Z goes from the step above straight to the pinned one. Each row keeps the words of the step that made it.
- **Pins last** as long as the history: a reload keeps them, opening another diagram drops them.
- **Step wording** ("Moved “Billing”") is worked out from the two versions, not named by each action, so some will read as "Changed …".
- Not a beta feature: it is on for everyone.

## Note text

- **Any other step ends the sitting**, so typing after a reload or an undo starts a new step.
- **The view moves** only when no part of the element is on screen, at the same zoom. An element hidden by a set is not gone to; the notice about hidden elements tells of it.
- **A reload step** is any text read from a file that differs from what the app had of it, also a note changed while it was closed and opened again. A reload of diagram and notes together is one step for each.
- **A note whose link has been undone** loses its unsaved copy when its text is undone or redone, so that a save does not link it again.
- **After Save As**, undoing an older edit of a closed note may make the next save ask before writing over the copied file (not tried).

## Comparing two history steps

- **A third tick** replaces the row ticked first, so nothing has to be unticked.
- **The menu item** is greyed out while there is nothing to undo or redo.
- **The picker shows the history as it was when opened.** A step that has since gone is answered with a message.
- **A note linked or unlinked between the two** is listed as that change only, not also as changed text.

## Not built

- Showing what undo changed (R5, deferred).
- Marking saved versions in the list (R11, left for later).
