# 0247: Rethink undo and redo

## Status

In Progress (design)

## Goal

Going back is dependable, and a version worth keeping stays reachable however much is changed afterwards.

## Tasks

- [ ] Discuss the maintainer's ideas and settle the design before any code
- [ ] Undo and redo mark the diagram as changed
- [ ] Decide what undo covers, and how a change gets into the history
- [ ] A version view: lock in a version so that it is always available, whatever is changed later

## To discuss

- Does undo cover everything that is saved in the file, or elements and connections only, as today?
- How a change gets into the history: each place remembering to say so (today), or one way in for every change.
- Where a locked version lives (in the diagram file, beside it, or in the app's data) and so whether it outlives the session and travels with the file.
- What it gives that git does not. The compare window already reads old versions from git ([ADR 0132](../../decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md)).
- What opening one does: replace the diagram as one undo step, show it beside, or compare the two.
- Whether notes and other files of the diagram come with a version.

## Notes

How it works today, read from the code on 2026-12-29:

- Up to 50 snapshots of the elements and connections, in memory, one history per window, cleared when another diagram is opened ([ADR 0018](../../decisions/0018-undo-redo-explicit-snapshots.md)). Unchanged elements are shared between snapshots, not copied.
- Every place that changes something takes the snapshot itself: about 70 calls in 17 files. Nothing enforces it, and it has caused bugs ([known issues](../../known-issues.md), "Adding an element made Undo stop working").

What is wrong or missing (read from the code, not tried in the app):

- **Undo and redo do not mark the diagram as changed.** After a save, undo leaves it marked as saved: closing does not ask, and no recovery copy is written ([ADR 0040](../../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md)).
- **Not undoable at all:** the legend, highlights, visibility sets, stories, required tags, edge direction sets, the security catalogues, and the diagram's own settings.
- **Half undone:** undoing the deletion of a visibility set brings back which elements were in it, but not the set, so nothing shows.
- **Out of step:** changing required tags rewrites elements without a snapshot, so a later undo can bring back elements that do not follow the template.
- Removing something from the security matrix, or switching an edge direction set, rewrites every stored snapshot so that undo does not bring back the old state.
