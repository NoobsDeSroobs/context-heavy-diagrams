# Undo store: assumptions to review

Working note for [epic 0247](epics/0247-rethink-undo-and-redo.md). Made while building it unattended; delete once reviewed.

## Visible changes worth a look first

1. **Diagnostics, missing files:** *Remove* takes the reference away at once, as one step. The "Staged for removal on save" list is gone, Undo replaces it.
2. **Reselect** is Edit > Reselect, Ctrl/Cmd+Shift+D. Duplicate no longer answers to the shifted key. Used twice, it goes back and forth between the last two selections.
3. **Reload** keeps its confirmation popup, reworded: unsaved diagram changes can be brought back with Undo, unsaved note edits cannot. Undoing a reload brings the changed-on-disk ribbon back, and the next save asks before writing over the outside change.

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

## Locked versions and the History panel

Built on the second unattended round. Agreed beforehand: a window to the history where a version can be locked, kept in working memory and lost when the diagram or app is closed.

- **Where:** a docked panel, Edit > History…, with no keyboard shortcut. It lists the steps newest first, not only the locked ones, and clicking a step goes there by undoing or redoing.
- **Restore is a new step.** Nothing in the history is lost, and Undo returns to where you were.
- **What a version holds** is what undo covers. Note text, linked diagrams and images are not copied.
- **A new note** made after the locked version: restoring takes the link away and leaves the file, as undoing the link does.
- **A reload** keeps locked versions. Opening another diagram in the window, also by following a link, drops them without asking.
- **Names** are "Version 1", "Version 2" and can be edited. There is no limit on how many.
- **Remove** asks a second time only when the version is no longer among the steps, so that it would be gone for good.
- **Step wording** ("Moved “Billing”") is worked out from the two versions, not named by each action, so some will read as "Changed …".
- Not a beta feature: it is on for everyone.

## Not built

- **Note text** stays out of the diagram's history, since D7 is undecided.
- Showing what undo changed (R5, deferred).
- Marking saved versions in the list (R11, left for later).