# 0247: Rethink undo and redo

## Status

In Progress: the store is merged; pins, note text in the history, comparing with a step, showing what undo did and marking the saved version are built. [Tested by hand](../0247-to-test.md) on Windows; the Linux check is open.

## Goal

Going back is dependable, and a version worth keeping stays reachable however many changes follow it.

## Tasks

- [x] Discuss the maintainer's ideas and settle the design of the store
- [x] Undo and redo mark the diagram as changed
- [x] List what undo covers, item by item, and how it affects each: [working list](../0247-undo-list.md)
- [x] One store for everything saved, which records the history itself
- [x] Review what was assumed while building it (2026-12-31)
- [x] Review what was assumed since (2026-12-31)
- [ ] Ask the maintainer to reword the revert in [ADR 0132](../../decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md): it still says the whole element goes back
- [x] Undo and redo show what they did, as under [Showing a step](#showing-a-step)
- [x] Mark the saved version in the History panel (only the last save; earlier marks said nothing when saving often, and pins are for checkpoints)
- [x] Try it in the app on Windows and Linux
- [x] The number of steps as a preference: 100 by default, 10 to 1000
- [x] A new ADR in place of 0018: [0202](../../decisions/0202-one-store-records-the-undo-history-for-what-the-diagram-says.md)
- [x] Decide whether note text enters the history (D7): it does (2026-12-31)
- [x] Note text in the history, as under [Note text](#note-text)
- [x] A History panel (Edit > History) that goes to any step, and pins one so that it is not dropped as too old
- [x] Comparing with a history step, as under [Comparing steps](#comparing-steps)
- [x] Last: check which properties are covered by undo and which are not: [the table](../0247-coverage.md)

## Notes

- One plain store outside React holds everything that is saved. A step is whatever one action changed; call sites only mark where a gesture starts and ends, and a field being edited is held as one.
- A pin only stops a step from ageing out: a change made from an earlier step still removes the steps ahead, pinned or not (decided 2026-12-31). Pins are in memory only.
- What is written without being an edit (loading, what a save writes back, switching edge direction set) is written quietly, and what a save rewrites is applied to the whole history.

## Showing a step

Agreed 2026-12-31: undo and redo flash every element and connection they changed or brought back, whatever changed. What is gone cannot flash, and a large step lights up much of the diagram, which is expected.

## Note text

Agreed and built 2026-12-31.

- One step per editing session: closing, previewing, saving or clicking out of the note. The step is recorded at the first keystroke and typing goes on in it; text that ends where it started is no step (agreed 2026-12-31).
- Undo and redo of it are shown as any step is.
- Undo restores the text only, never what is remembered about the file, so that Save still catches a change made outside.
- Reloading a note changed outside is a step. Undoing it makes Save ask before writing over the file, as for the diagram.
- Ctrl+Z inside the editor stays the editor's own.
- Crash recovery needs nothing new: unsaved note text is in the snapshot already.

## Comparing steps

Agreed and built 2026-12-31.

- View > Changes > Compare with a history step…, opening a view of its own. The History panel gets no selection mode.
- One step is picked, and the diagram as it is now is compared against it: the step is always the base. So a revert makes something like the step and cannot undo a later change that is not shown. To compare two older steps, go to the later one in the History panel first. (This replaces picking two steps, the first shape of it.)
- The view first gets only an id and a name for each step. The picked id goes back to the store, which answers with that version in full, the versions between it and now, and what was done to note text on the way. The rows read as in the History panel, pins included.
- Shown in the compare window, with the same revert as the other compares (agreed 2026-12-31): a changed element gets back what the comparison lists as changed, as a step of its own; where it is, its size and its font stay, as the list does not show them (2026-12-31, for every revert in the compare window). A removed one comes back, with its connections, as it was just before removal, since the removal is what is being undone and not what was done before it; the comparison draws it there. Note text is not restored.
- Note changes show as in the other compares: the element is marked, nothing is drawn on the canvas.
- The snapshots hold no note text. A note step carries the text before and after it, which compare reads, also when the step is dropped as too old beside a pinned one.
