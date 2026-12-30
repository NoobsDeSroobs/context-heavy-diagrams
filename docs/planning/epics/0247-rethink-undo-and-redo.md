# 0247: Rethink undo and redo

## Status

In Progress (design)

## Goal

Going back is dependable, and a version worth keeping stays reachable however much is changed afterwards.

## Tasks

- [ ] Discuss the maintainer's ideas and settle the design before any code
- [x] Undo and redo mark the diagram as changed
- [ ] List what undo covers, item by item, and how it affects each (the maintainer leans towards most things): [working list](../0247-undo-list.md)
- [ ] Decide what undo covers, and how a change gets into the history
- [ ] A version view: lock in a version so that it is always available, whatever is changed later
- [x] Last: check which properties are covered by undo and which are not: [the table](../0247-coverage.md)

## To discuss

- Does undo cover everything that is saved in the file, or elements and connections only, as today?
- How a change gets into the history: each place remembering to say so (today), or one way in for every change.
- A locked version is a possible feature only: a point locked in a new undo history window, kept in working memory and lost when the diagram or app is closed (2026-12-30).

## Notes

Proposed shape of the build (2026-12-30, not agreed):

- One store holds everything that is saved, and records the history itself when it is written to. Call sites only mark where a gesture starts and ends. It is a plain store, outside React's state updaters, so the double run that sank automatic recording in [ADR 0018](../../decisions/0018-undo-redo-explicit-snapshots.md) does not apply. Replacing that ADR needs a new one.
- Pull requests, in order: the store with today's behaviour; the whole diagram in it, and the history rewrites gone; when a step is made (no change, merging on the same element, arrow keys); selection restored, and Reselect; reload and linking a diagram as steps; notes, once decided.

How it works today, read from the code on 2026-12-29:

- Up to 50 snapshots of the elements and connections, in memory, one history per window, cleared when another diagram is opened ([ADR 0018](../../decisions/0018-undo-redo-explicit-snapshots.md)). Unchanged elements are shared between snapshots, not copied.
- Every place that changes something takes the snapshot itself: about 70 calls in 17 files. Nothing enforces it, and it has caused bugs ([known issues](../../known-issues.md), "Adding an element made Undo stop working").

What is wrong or missing (read from the code, not tried in the app):

- Fixed: undo and redo did not mark the diagram as changed, so after a save an undo was lost on closing without a question.
- **Not undoable at all:** the legend, highlights, visibility sets, stories, required tags, edge direction sets, the security catalogues, and the diagram's own settings.
- **Half undone:** undoing the deletion of a visibility set brings back which elements were in it, but not the set, so nothing shows.
- **Out of step:** changing required tags rewrites elements without a snapshot, so a later undo can bring back elements that do not follow the template.
- Removing something from the security matrix, or switching an edge direction set, rewrites every stored snapshot so that undo does not bring back the old state.
