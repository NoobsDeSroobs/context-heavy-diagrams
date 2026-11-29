# 0219: Dragging stays smooth in larger diagrams

## Status
Not Started. Logged 2026-11-29.

## Goal
Dragging an element or a container keeps up with the pointer in a diagram of a few hundred elements, as panning already does.

## What is wrong today
Found by the maintainer in the dev server: moving containers in a generated diagram of 342 elements ran at about 4 frames per second. An installed app is far better and was acceptable; the production build measures as below. Measured with real mouse events (the harness on the branch `perf/0215-harness`, `.perf/drag-results.md`), one container with 12 entities dragged:

| Elements drawn | Average fps | Median frame |
|---|---|---|
| 92 | 211 | 2.8 ms |
| 154 | 193 | 2.8 ms |
| 216 | 60 | 5.7 ms (worst 67) |
| 247 | 22 to 33 | 33 to 47 ms |
| 342 | 15 to 18 | 56 to 75 ms |
| 342, only the window drawn (30 nodes, 41 edges) | 242 | 2.8 ms |

Panning the same diagram is fast (it only moves the view). The cost of a drag grows faster than the diagram: 2.7 times the elements cost 10 times the time per frame. It also hits the larger diagrams that are drawn by the window once the view is zoomed out to the overview, since everything is then in the window.

The profile of the 342-element drag (about 55 ms a move): nearly all of it is React rendering and committing the canvas, and 1.6 s of 11 s is one store selector that every edge runs on every store update: `EdgeLabelRenderer` (each `LabeledEdge` renders one) looks its target up with `domNode.querySelector('.react-flow__edgelabel-renderer')`. The snapping calculation does not show in the top of the profile.

## Tasks
- [ ] Count what renders on each move (React profiler): which nodes and edges, and why. Only the dragged container, its children and the edges that touch them should.
- [ ] Take the per-edge `querySelector` away: render the labels into a target found once (a context), not through React Flow's `EdgeLabelRenderer`. Check the label still follows the edge, its opacity and the SVG/PNG exports.
- [ ] Cut the re-renders found in the first task (stable props and memoised node and edge components, edge arrays that are not rebuilt for every edge on a move), measuring after each change with `.perf/drag.mjs`.
- [ ] Measure again at 150, 250, 350 and 1,000 elements and put the numbers in `docs/architecture/performance.md`; move the limit in `culling.ts` to match.
- [ ] Look at the other gestures that change every node on each step (resizing a container, a multi-select drag, moving a bend point) with the same harness.

## Notes
- The limit for drawing everything stays at 400 ([0215](../completed-epics.md#0215-panning-stays-smooth-near-edges-with-bend-points)): a drag is acceptable there in an installed app. If it becomes a complaint before this is done, lowering the limit to about 150 is the stopgap.
- The dev server is not a fair test of canvas speed: React's development build is several times slower.
- Snapping is a separate matter: [0220](0220-snapping-looks-at-fewer-elements.md).
