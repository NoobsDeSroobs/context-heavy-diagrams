# 0220: Snapping looks at fewer elements

## Status
Not Started. Logged 2026-11-29. For later.

## Goal
The guides that line a dragged element up with others behave more as a person expects, and look at fewer elements while they do.

## What it does today
On every move of a drag `onNodeDrag` (`Canvas.tsx`, `computeGroupSnap`) works out the absolute box of every other element that is not part of the drag and compares the dragged box against all of them (`computeSnap`). Any element can snap to any other, on edges and centre lines.

## Decided
- **A container snaps only to containers.** Dragged by itself it has no use for the lines of the entities, texts and lines around it, and in a diagram of a hundred entities they crowd the guides and the comparison. Dragging is the only gesture that snaps today (`onNodeDrag`).
- The limit in `culling.ts` stays as it is for now ([0215](../completed-epics.md#0215-panning-stays-smooth-near-edges-with-bend-points)).

## Ideas from the maintainer
1. Snap only to elements of the same type, except for centre lines: an entity lines up with entities, a container with containers, but an entity can still snap to the centre of a container.
2. Check only what is on screen, or the nearest n elements.

## Notes
- The first idea changes what the person sees, so it is a decision about behaviour, not speed. Questions to settle with the maintainer: a text label next to an entity, an entity against a container's edge to leave the same border, a stencil or line, and whether the rule is a preference.
- The second is nearly free: what cannot be seen cannot be lined up with, and the view box is already known. "Nearest n" has no such reason and can make a guide appear and vanish as elements pass the cut, so on screen is the one to try first.
- Measured on the 342-element drag ([0219](../completed-epics.md#0219-dragging-stays-smooth-in-larger-diagrams)), snapping is not among the large costs (it is under the top of the profile), so this does not make a drag much lighter. It matters more as diagrams reach thousands of elements, and for how the guides feel.

## Tasks
- [ ] Container only to containers: filter the candidates in `computeGroupSnap` by the type of the dragged element, as a small pure function with tests (beside `alignment.ts`).
- [ ] Decide the rest of the type rule with the maintainer (entities, text and lines against each other and against containers: which pairs snap, which lines), then build it with tests.
- [ ] Limit the candidates to the elements in the window (plus a margin), with a test.
- [ ] Measure a drag in a diagram of 1,000 elements before and after, and add a line to the changelog.
