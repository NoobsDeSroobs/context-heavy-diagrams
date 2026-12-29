# 0247: Rethink undo and redo

## Status

Not Started

## Goal

Going back is dependable, and a version worth keeping stays reachable however much is changed afterwards.

## Tasks

- [ ] Discuss the maintainer's ideas and settle the design before any code
- [ ] Review today's mechanism, which may be cruder than it needs to be, and decide what to rework
- [ ] A version view: lock in a version so that it is always available, whatever is changed later

## To discuss

- Where a locked version lives (in the diagram file, beside it, or in the app's data) and so whether it outlives the session and travels with the file.
- What it gives that git does not. The compare window already reads old versions from git ([ADR 0132](../../decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md)).
- What opening one does: replace the diagram as one undo step, show it beside, or compare the two.
- Whether notes and other files of the diagram come with a version.

## Notes

How it works today, read from the code on 2026-12-29:

- Up to 50 snapshots of the elements and connections, in memory, one history per window, cleared when another diagram is opened ([ADR 0018](../../decisions/0018-undo-redo-explicit-snapshots.md)).
- Every place that changes something must take the snapshot itself, in more than 20 files. Nothing enforces it, and it has caused bugs ([known issues](../../known-issues.md), "Adding an element made Undo stop working").
- What is kept outside elements and connections, such as highlights, the legend and note drafts, is not undone ([ADR 0040](../../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md)).
- Removing something from the security matrix, or switching an edge direction set, rewrites every stored snapshot so that undo does not bring back the old state.
