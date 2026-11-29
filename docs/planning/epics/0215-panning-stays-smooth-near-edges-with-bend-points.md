# 0215: Panning stays smooth near edges with bend points

## Status
In Progress. Logged 2026-11-28.

## Goal
Moving the camera in a diagram should not stutter when things move in and out of view, also where edges have bend points.

## What was wrong
The canvas draws only what is in the window (`onlyRenderVisibleElements`). React Flow drops an edge once both its end elements are outside the window, even while the curve through its bend points is still on screen, so a workaround turned the setting off while such an edge reached into the window, which mounted every element at once. Measured on the features sheet (172 elements then, four edges with bend points), panning across it in the dev app: the worst frame took 810 ms.

## Decided
Measured with a harness (production build, real Electron window, panning and zooming at a fixed pace; see [docs/architecture/performance.md](../../architecture/performance.md)): drawing everything wins up to a few hundred elements, costs 2 to 3 seconds more at startup around 350 to 400 and far too much beyond it, while drawing only the window stalls on a zoom out (0.3 s at 400 elements, 1 s or more at 500). 400 and 350 are where the cost in seconds is about what the maintainer accepted. So:
- A diagram of up to 400 elements is drawn whole; above it only the window is drawn. Once above, it takes fewer than 350 to go back, so adding and removing an element at the limit does not switch each time.
- The workaround is removed. Above the limit an edge bent far outside its ends can vanish; it stays in known-issues as accepted.
- The performance page tells people what to expect at about 100, 500 and 1,000 elements, with bend points as the worst case, and to build large things in layers.
- The cost of opening a large diagram is its own epic, [0217](0217-large-diagrams-open-faster.md).

## Tasks
- [x] Measure drawing everything against drawing the window, from 3 to 2,100 elements, and between 250 and 450 to place the limit.
- [x] Build the limit with the buffer, remove the workaround, with a test.
- [x] Write `docs/architecture/performance.md`, update the known-issues entry and the changelog.
- [ ] Move the limit down. Dragging a container in 342 drawn elements ran at about 4 fps on the maintainer's machine (smooth to about 150 elements, from 200 not; measured in [0219](0219-dragging-stays-smooth-in-larger-diagrams.md)), so drawing everything up to 400 is too many until the drag is cheaper. Set `CULL_ABOVE` and `DRAW_ALL_BELOW` in `culling.ts` with the maintainer, and correct `docs/architecture/performance.md` and the changelog.
- [x] Put the harness on the branch `perf/0215-harness`, off the working tree.
