# 0219: Dragging stays smooth in larger diagrams

## Status
In Progress. Logged 2026-11-29; the cause is found and fixed (2026-11-30), measuring the other gestures is left.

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
- [x] Count what renders on each move: a stand-in for the DevTools hook and a spy on the `<ReactFlow>` props and the context value (in the harness branch). Every node and edge rendered about twice per step, because four props or context values changed identity on every render.
- [x] The labels are drawn through one shared target (`edges/EdgeLabels.tsx`) instead of one `querySelector` per edge; checked in the page that all 39 labels of the features sheet are in the label layer.
- [x] The re-renders are cut: stable node and edge handlers, a constant for the delete keys, one `bindings` object from `useNotesPeek`. A drag at 342 elements went from 15 to 18 fps to about 200 (known-issues.md).
- [x] Measured again at 92, 154, 216, 247, 342, 406, 533 and 1,043 elements; the numbers are in `docs/architecture/performance.md`. Drawing everything is still heavy at 1,043 (20 to 27 fps), but the limit is 400 and above it the window is drawn.
- [ ] Look at the other gestures that change every node on each step (resizing a container, a multi-select drag, moving a bend point) with the same harness, which only drags one container today.
- [ ] Decide with the maintainer whether the limit in `culling.ts` moves: a drag no longer limits it; opening a diagram and the zoom out do ([0217](0217-large-diagrams-open-faster.md)).

## Notes
- The limit for drawing everything stays at 400 for now ([0215](../completed-epics.md#0215-panning-stays-smooth-near-edges-with-bend-points)).
- The dev server is not a fair test of canvas speed: React's development build is several times slower.
- Snapping is a separate matter: [0220](0220-snapping-looks-at-fewer-elements.md).
