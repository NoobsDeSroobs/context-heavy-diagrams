// The canvas draws everything while a diagram is small and only what is in the window once it is
// large. Drawing only the window keeps a large diagram quick to move around in, but React Flow decides
// what is in the window from the boxes of the elements an edge joins, and ignores the path between them
// (docs/known-issues.md, the entry on edges with waypoints), so a small diagram is better off without it.
// The two limits differ so that a diagram near the limit does not switch each time an element is added or
// removed: a switch to drawing everything mounts every element at once (docs/architecture/performance.md).

// Drawing only the window starts once a diagram has more elements than this.
export const CULL_ABOVE = 400
// Drawing everything starts again once it has fewer elements than this.
export const DRAW_ALL_BELOW = 350

// Whether to draw only the window, given what the canvas did until now and the number of elements shown
// (nodes and edges, not the ones a visibility set hides).
export function cullsOffScreen(culling: boolean, elements: number): boolean {
  return culling ? elements >= DRAW_ALL_BELOW : elements > CULL_ABOVE
}
