# 0256: The store decides what a change is

## Status

Built, awaiting merge.

## Goal

One place defines a change and one defines a step to undo, so that no edit can be lost because someone forgot to mark it. [Finding 12](../0249-findings.md) of the architecture review.

## Tasks

- [x] Remove the calls to `markDirty()` that the store already covers
- [x] A write that does not mark the diagram unsaved states why
- [x] Every change goes through the store, which decides what counts as unsaved and what becomes a step

## Notes

- Where the design starts: every change goes through the store.
- Best after the direction set fix in [fixes](../fixes.md), which removes one of the real cases.
