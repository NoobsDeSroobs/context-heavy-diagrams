# To test by hand, before the pull request

Working note for [epic 0247](epics/0247-rethink-undo-and-redo.md), covering what is on `epic/0247-locked-versions`. Delete once done.

Run the app with `npm run dev`. Start from a copy of a diagram that has a few elements, two of them with notes.

## History panel and pins

- [ ] Edit > History… lists the steps newest first, and clicking a row goes there, back and forward.
- [ ] The words of each row say what you did.
- [ ] The counter at the top right reads like `3 / 100`, greyed, and follows the Undo steps preference.
- [ ] Pin a step: the counter drops by one. Unpin it: it counts again.
- [ ] With Undo steps at 10, make more than 10 changes: the pinned step stays, the others age out.
- [ ] Go back to an earlier step and change something: the steps ahead go, pinned ones too.
- [ ] The panel and the pin look right in the light and the dark theme.

## Comparing history steps

- [ ] View > Changes > Compare history steps… is greyed out until something has been changed.
- [ ] The rows read like the History panel, newest first, with pins and the present step marked. Checked in the light and the dark theme.
- [ ] Ticking a third row unticks the one ticked first. Compare needs two.
- [ ] The compare window marks what changed, the earlier step as the base, whichever was ticked first.
- [ ] A note typed in between is listed on its element, with a few lines of what changed. There are no revert buttons.
- [ ] The compare window opens with the whole diagram in view, a big one too, also through Review changes and a git revision.

## Note text in the history

- [ ] Type in a docked note: one row, "Edited the note of …", however much you type.
- [ ] Click out to the canvas and type again: a second row.
- [ ] The same ends a row: Preview, closing the note, Ctrl+S.
- [ ] Type something and erase it again: no row stays.
- [ ] Ctrl+Z while the cursor is in the note undoes typing as before, not a diagram step.
- [ ] Ctrl+Z on the canvas brings the old text back, and the element flashes. Ctrl+Shift+Z redoes it, with a flash.
- [ ] With the element scrolled far off screen, undo moves the view to it. With it on screen, the view stays.
- [ ] Close the note, undo, open it again: the old text, marked Unsaved. Save, and check the file.
- [ ] The same in an undocked note window.
- [ ] Move an element, edit a note, rename another element: undo goes back through them in that order.
- [ ] With the note undocked and History open, click a row straight after typing: it goes there at the first click.
- [ ] A new note on an element without one: type, undo (empty), redo, save.
- [ ] Undo and redo the Bold and Bullet buttons' changes.
- [ ] Hide the element with a visibility set, then undo its note edit: the notice says so.

## Showing what undo did

- [ ] Remove an element's link, undo and redo: it flashes each time.
- [ ] Change a tag on an element and on a connection, undo: both flash, the connection with a glow.
- [ ] Move or recolour something, undo: no flash.
- [ ] With a highlight on an element, change its border colour, undo: it flashes. Same for a connection's line colour while it is selected.
- [ ] With the change far off screen, undo moves the view to it.
- [ ] Undo a legend or story change: a line by the toolbar names it and goes by itself.

## Saved versions

- [ ] Opening a diagram marks "Start of history" saved; a new, unsaved diagram marks nothing.
- [ ] After each save the present row is marked, and earlier saved rows are faded.
- [ ] Save in the middle of nudging an element, nudge on: two rows, the first one marked.

## Changed outside the app

- [ ] Edit an open note's file in another editor, come back, Reload: a row "Reloaded the note of …".
- [ ] Undo it: the old text, and the changed-on-disk ribbon returns. Save asks before writing over the file.
- [ ] Redo it: their text, and nothing to save.
- [ ] Type in a note, change its file outside, Reload: the question says Undo brings your text back, and it does.
- [ ] Reload with both the diagram and a note changed outside: two steps, and undoing both gives back what you had.

## Save As

- [ ] Edit a note, close it, save, Save As to another folder, undo, save: see whether it asks before writing over the note. It may.

## Crash recovery

- [ ] Change something, wait 5 seconds, end the process from the task manager, open again: the recovery is offered and holds the change, unsaved note text included.
- [ ] No files ending `.tmp` are left among the recovery files.

## Only checkable on Linux

- [ ] The History panel, a note undo with its flash, and crash recovery, once on Linux.
