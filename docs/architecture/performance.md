# Performance and diagram size

How the canvas behaves as a diagram grows, and what to do when it gets big. The numbers are from one Windows development machine, measured in a production build (real `Canvas`, real Electron window, a fixed pan and zoom movement, 3 runs per row, the median shown). Read the shape of them, not the last digit. Your machine will differ.

## What the canvas does

- **Up to 400 elements** (entities, containers, text and edges that are not hidden by a visibility set) the canvas draws everything. Panning and zooming are as smooth as it gets. You pay once, when the diagram opens. **Dragging is the exception**: it re-renders what is drawn, so it is lightest up to about 150 elements and gets heavier from about 200 (below); in an installed app it is still acceptable at 340.
- **Above 400** it draws only what is in the window (React Flow's `onlyRenderVisibleElements`). A diagram opens faster and panning stays smooth at any size, but zooming out to an overview stalls for a moment, since everything comes into view at once.
- The limit has a buffer: a diagram that has gone above 400 goes back to drawing everything only when it is under 350, so adding and removing one element at the limit does not switch each time. The numbers are in `src/renderer/src/canvas/culling.ts`.
- Drawing everything is also what PNG export does.

## What to expect

A diagram with bend points on about every seventh edge, a few animated edges, containers and tags: the heaviest case. One with no bend points opens about a quarter faster. Frame times are the work one frame takes, with frames not capped at 60 per second, so a higher rate is more room to spare.

| Elements | Drawn | Opens in | Panning (average, worst frame) | Zooming, worst frame | Dragging a container (average) |
|---|---|---|---|---|---|
| 92 | everything | 0.3 s | 339 fps, 6 ms | 53 ms | 211 fps |
| 154 | everything | | | | 193 fps |
| 216 | everything | | | | 60 fps |
| 247 | everything | 1.7 s | 279 fps, 8 ms | 53 ms | 22 to 33 fps |
| 374 | everything | 4.4 s | 181 fps, 11 ms | 61 ms | 15 to 18 fps (at 342) |
| 438 | the window | 2.0 s | 229 fps, 17 ms | 433 ms | 251 fps (at 406) |
| 533 | the window | 3.2 s | 213 fps, 20 ms | 1.4 s | not measured |
| 1,043 | the window | 12.4 s | 200 fps, 25 ms | 1.8 s | not measured |

What it means:

- **Up to about 400 elements panning and zooming are smooth, with a start of a few seconds; dragging is lightest to about 150.** In a dev server a drag at 342 elements ran at 4 fps; the production build is much better (15 to 18 fps in the measurement, acceptable in the installed app). Dragging at the overview zoom of a diagram drawn by the window costs the same as drawing everything, since everything is then in the window.
- **The start grows faster than the diagram does:** 1.0 s more than drawing only the window at 250 elements, 2.5 s more at 374.
- **Above 400 panning stays smooth**, and the zoom out to an overview stalls for about half a second at 450 elements, a second or more at 500 and over.
- **Bend points cost little in use**: panning is as smooth with them, and they add up to a third to the opening. They used to freeze large diagrams for seconds; they no longer do.
- **Above about 1,000 elements opening takes more than ten seconds** and the load is the part that grows fastest; it is not the drawing.

## When a diagram gets large

Build in layers. A diagram of 1,000 elements is rarely read at once, and one of 300 is easier to read than one of 1,000:

- **Link diagrams**: a context diagram that links to the containers and those to the components keeps each one small (the examples under `examples/immich-c4/` do it).
- **Visibility sets** hide what the view does not need; hidden elements are not drawn and do not count towards the limit (ADR 0194).

## Known limits

- Dragging an element or a container in a diagram of more than about 200 drawn elements gets heavier ([known-issues.md](../known-issues.md)). The limit above is not lowered for it.
- Above 400 elements an edge bent far outside its end elements can vanish while both ends are off screen. It is the cost of React Flow's culling and is in [known-issues.md](../known-issues.md).
- The time to open a large diagram is not only drawing: with the window drawn, a diagram of 1,043 elements still takes 9 s without bend points and 44 s at 2,127. Part of it is in loading, and fixing that would move the limit up.
