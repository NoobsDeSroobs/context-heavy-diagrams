# 0155: End-to-end and undo tests

## Status
In Progress (spike). Comes before the store of [0247](0247-rethink-undo-and-redo.md) is built. Follows [0154](../completed-epics.md#0154-canvas-feature-hooks).

## Goal
Tests that catch a broken app or a wrong undo without a person clicking through it: one that launches the built app, and one for each change undo covers.

## Tasks
Spike first, then decide how to go on:
- [ ] Three rows of [the undo list](../0247-undo-list.md) in the in-process setup (the real `Canvas` in jsdom), with one shared check: after the action the saved data differs, after undo it is identical to before, after redo identical to after
- [ ] One real drag and Ctrl+Z in the built app, run in CI on Linux and Windows
- [ ] Choose the driver: the Chrome DevTools protocol (no new dependency, see `PROGRESS.md`) or Playwright's Electron mode (a dev dependency). Note how long a run takes

Undo behaviour:
- [ ] One test per row of the list: do, undo, redo, and whether the result counts as changed and gets saved. Today's gaps are expected failures, switched on as the store closes them

The built app:
- [ ] Launch, open a diagram, edit a label, rename an element that has a note (capitals only as well), save, reopen, export SVG, in both themes
- [ ] One test per kind of gesture, each with undo: move, resize, bend point, rotate, arrow nudge
- [ ] Run it in CI on Linux and Windows

## Notes
- The built-app tests cover what the unit and component tests ([0153](../completed-epics.md#0153-hook-and-component-tests)) cannot: the real main process, the preload bridge, the packaged files and true layout.
- The rules of the store itself (merging, no change, the limit) are tested with the store, under 0247.
- The app stays offline ([ADR 0113](../../decisions/0113-enforced-offline-behaviour.md)); check that the driver needs no download at run time.
