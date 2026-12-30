# Undo store: assumptions to review

Working note for [epic 0247](epics/0247-rethink-undo-and-redo.md). Made while building it unattended; delete once reviewed.

## Steps

- A step is what one action changed in what the file holds. Selection, measurements, which edge direction set is shown (D1) and what the security matrix hides are not changes.
- A gesture (drag, resize, a text field being edited) is one step, however long.
