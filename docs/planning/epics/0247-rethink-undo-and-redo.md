# 0247: Rethink undo and redo

## Status

In Progress: the store is merged and the History panel with pins is built. Comparing two steps waits for the decision on note text (D7).

## Goal

Going back is dependable, and a version worth keeping stays reachable however many changes follow it.

## Tasks

- [x] Discuss the maintainer's ideas and settle the design of the store
- [x] Undo and redo mark the diagram as changed
- [x] List what undo covers, item by item, and how it affects each: [working list](../0247-undo-list.md)
- [x] One store for everything saved, which records the history itself
- [ ] Review what was assumed while building it: [assumptions](../0247-assumptions.md)
- [x] Try it in the app on Windows and Linux
- [x] The number of steps as a preference: 100 by default, 10 to 1000
- [x] A new ADR in place of 0018: [0202](../../decisions/0202-one-store-records-the-undo-history-for-what-the-diagram-says.md)
- [ ] Decide whether note text enters the history (D7). The maintainer does not like it left out and wants to be able to justify that before accepting it (2026-12-31)
- [x] A History panel (Edit > History) that goes to any step, and pins one so that it is not dropped as too old
- [ ] After D7: comparing two history steps. Proposed: View > Changes > Compare history steps…, pick two rows, the earlier one is the base, shown in the compare window without revert
- [x] Last: check which properties are covered by undo and which are not: [the table](../0247-coverage.md)

## Notes

- One plain store outside React holds everything that is saved. A step is whatever one action changed; call sites only mark where a gesture starts and ends, and a field being edited is held as one.
- A pin only stops a step from ageing out: a change made from an earlier step still removes the steps ahead, pinned or not (decided 2026-12-31). Pins are in memory only.
- What is written without being an edit (loading, what a save writes back, switching edge direction set) is written quietly, and what a save rewrites is applied to the whole history.
