# 0155: End-to-end and undo tests

## Status
In Progress. The tests are written; they have not run in CI. Comes before the store of [0247](0247-rethink-undo-and-redo.md) is built. Follows [0154](../completed-epics.md#0154-canvas-feature-hooks).

## Goal
Tests that catch a broken app or a wrong undo without a person clicking through it: one that launches the built app, and one for each change undo covers.

## Tasks
Spike first, then decide how to go on:
- [x] Three rows of [the undo list](../0247-undo-list.md) in the in-process setup (the real `Canvas` in jsdom), with one shared check: after the action the saved data differs, after undo it is identical to before, after redo identical to after
- [ ] One real drag and Ctrl+Z in the built app, run in CI on Linux and Windows
- [x] Choose the driver: the Chrome DevTools protocol (no new dependency, see `PROGRESS.md`) or Playwright's Electron mode (a dev dependency). Note how long a run takes

Undo behaviour:
- [x] One test per row of the list: do, undo, redo, and whether the result counts as changed and gets saved. Today's gaps are expected failures, switched on as the store closes them

The built app:
- [x] Launch, open a diagram, edit a label, rename an element that has a note (capitals only as well), save, reopen, export SVG, in both themes
- [x] One test per kind of gesture, each with undo: move, resize, bend point, rotate, arrow nudge
- [ ] Run it in CI on Linux and Windows

## Notes
- The built-app tests cover what the unit and component tests ([0153](../completed-epics.md#0153-hook-and-component-tests)) cannot: the real main process, the preload bridge, the packaged files and true layout.
- The rules of the store itself (merging, no change, the limit) are tested with the store, under 0247.
- The app stays offline ([ADR 0113](../../decisions/0113-enforced-offline-behaviour.md)); check that the driver needs no download at run time.

## What the tests cover
- **Undo** (`src/renderer/src/canvas/Canvas.undo*.test.tsx`, a few seconds): what undo does not do yet is marked `not undone yet` and turns into a failure the day it works.
- **Built app** (`e2e/`, under half a minute once built): a note through two renames, reopen and SVG export in both themes, and the gestures that need true layout.
- **Rows with no test:** note text (design open), pulling tags up and pushing them down (need linked diagrams), switching the active direction set (design open), removing a missing file's reference from Diagnostics, repairs made while opening.
- **Only partly:** drag-copy, dragging into or out of a container, "attach here", curve weight, moving or removing a gap or bend point, adding an icon (needs a pack).
- **Found on the way:** drags that took a step per mouse move (fixed), and a textbox framed out of view (in [fixes](../fixes.md)).

## Spike findings (2026-12-30)
- **In-process rows work.** Three rows run in under 3 seconds. The shared check (`src/renderer/src/canvas/undoCheck.ts`) reads the diagram by saving, so it sees what the file would hold. A gap is marked `not undone yet`, which asserts that undo still misses it; Vitest's `it.fails` would pass on any failure.
- **The built app works on Windows** (`e2e/`): a real drag with undo and redo, and an SVG export, about a second each once the app is built. The CI step has not run, so Linux is unverified.
- **Driver: Playwright's Electron support** (`playwright-core`, development only), chosen over writing the DevTools protocol calls ourselves. It can stand in for native dialogs. Playwright calls the Electron support experimental.
- **Close the app from inside** (`app.exit`). On Windows the process Playwright hands out is a shell around the app; killing it left the window open and the run hanging. One first run failed with that cleanup, cause not seen; ten runs since passed.
- **The shipped app is unchanged:** no `e2e/` or Playwright in the packaged files, and the same build output for the app.
- **Waiting is the trap.** Save pressed straight after a drag wrote nothing; the test waits for the unsaved mark in the window title before and after saving.
- Not tried in-process: controls that need layout (resize, bend points, menus placed by size).
