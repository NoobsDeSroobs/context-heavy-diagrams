# 0220: Snapping looks at fewer elements

## Status
In Progress. Logged 2026-11-29; active 2026-11-30. The container rule and the window limit are built.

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
- [x] Container only to containers: `mayBeSnapTarget` in `alignment/snapTargets.ts`, used by `computeGroupSnap` on the kind of the element the drag leads with, with tests.
- [ ] Decide the rest of the type rule with the maintainer (entities, text and lines against each other and against containers: which pairs snap, which lines), then build it with tests.
- [x] Limit the candidates to the elements that touch the window (`isInView`, `viewBounds`), with tests. No margin: what is off screen cannot be seen to line up with. The size of the pane is read from React Flow's store, since reading it off the element forced a layout on every drag step.
- [x] Measured a drag at 1,043 elements (harness, two runs each, the machine was noisy): about 21 to 28 fps before and 26 to 37 after, and 144 to 196 against 133 to 188 at 533, so the difference is inside the noise. As the profile said, snapping is not where the time goes; the rule is about how the guides feel. The changelog has a line.
