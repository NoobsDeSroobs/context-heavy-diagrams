# 0217: Large diagrams open faster

## Status
Not Started. Logged 2026-11-29.

## Goal
Find where the time goes when a large diagram opens, and take out the part that grows faster than the diagram does.

## What is wrong today
Opening costs much more than the size of the diagram explains, also when only the window is drawn. Measured on generated diagrams without bend points (about 30 elements drawn, the rest only in memory), from the page start to the last change on the page:

| Elements | Startup |
|---|---|
| 533 | 2.4 s |
| 1,043 | 9.3 s |
| 2,127 | 44 s |

Twice the elements cost four times as long, then five. Drawing cannot be the cause, since almost nothing is drawn, so the time goes into loading and the work after it (parsing, the checks, building the nodes and edges, measuring, the layout check, the undo history, whatever else runs per element and compares with every other). With everything drawn it is worse, 3 ms per element at 75 elements and 165 ms at 2,127, but that part is drawing and belongs to [docs/architecture/performance.md](../../../architecture/performance.md).

The measurement harness is on the branch `perf/0215-harness` (see its `.perf/` folder and the results files); its generator makes the diagrams above.

## Tasks
- [ ] Profile the open of the 1,043-element diagram in the app (Chromium's performance profile on a dev build, or timings around the load steps) and list where the time goes.
- [ ] Fix the steps that grow faster than the diagram, biggest first, each with a test where the step is pure code.
- [ ] Measure again with the harness on diagrams of 500, 1,000 and 2,000 elements, and put the new numbers in `docs/architecture/performance.md`. If the opening is cheap enough, say whether the limit in `culling.ts` can move up.

## Notes
- Compare against the same diagram opened with its elements hidden by a visibility set, to tell the loading from the drawing.
- A fix that moves the limit in `culling.ts` needs new measurements of the time to switch to drawing everything, not only the startup.
