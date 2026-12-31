# 0202: One store records the undo history, for what the diagram says

## Status
Accepted (2026-12-31)
Supersedes: [0018](0018-undo-redo-explicit-snapshots.md)
Superseded by: none

## Context
Each place that changed the diagram asked for its own undo step ([0018](0018-undo-redo-explicit-snapshots.md)). Places forgot, and much of what is saved in the file could not be undone.

## Decision
1. Everything a person edits in a diagram is held in one store, outside the UI framework.
2. The store records the history itself: a step is what one action changed. Code only says when a gesture that lasts over time starts and ends, and which writes are not edits.
3. What the diagram says can be undone. How you look at it cannot, even when the file remembers it.
4. Undo changes only the open diagram. It writes and deletes no file.

## Alternatives considered
- **Keep asking at each change:** easy to forget.
- **Record from the UI framework's effects or state updates:** they can run twice.
- **Make viewing actions steps too:** hiding something after an undo would throw away Redo.

## Consequences
- **Better:** what a change writes to the store can be undone with no extra work.
- **Worse:** the mistake now goes the other way. A write that is not an edit, such as loading or what a save writes back, must be marked as such. If it is not, it becomes a phantom step that also throws away Redo. Nothing checks this.
- **Worse:** anything saved outside the store cannot be undone, so the file format and the store have to grow together.
