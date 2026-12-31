# 0247: Rethink undo and redo

## Status

In Progress: the store is built, and waits for the maintainer's review.

## Goal

Going back is dependable, and a version worth keeping stays reachable however much is changed afterwards.

## Tasks

- [x] Discuss the maintainer's ideas and settle the design of the store
- [x] Undo and redo mark the diagram as changed
- [x] List what undo covers, item by item, and how it affects each: [working list](../0247-undo-list.md)
- [x] One store for everything saved, which records the history itself
- [ ] Review what was assumed while building it: [assumptions](../0247-assumptions.md)
- [x] Try it in the app on Windows and Linux
- [x] The number of steps as a preference: 100 by default, 10 to 1000
- [x] A new ADR in place of 0018: [0202](../../decisions/0202-one-store-records-the-undo-history-for-what-the-diagram-says.md)
- [ ] Decide whether note text enters the history (D7)
- [ ] A version view: lock in a version so that it is always available, whatever is changed later (parked)
- [x] Last: check which properties are covered by undo and which are not: [the table](../0247-coverage.md)

## To discuss

- A locked version is a possible feature only: a point locked in a new undo history window, kept in working memory and lost when the diagram or app is closed (2026-12-30).

## Notes

- One plain store outside React holds everything that is saved. A step is whatever one action changed; call sites only mark where a gesture starts and ends, and a field being edited is held as one.
- What is written without being an edit (loading, what a save writes back, switching edge direction set) is written quietly, and what a save rewrites is applied to the whole history.
