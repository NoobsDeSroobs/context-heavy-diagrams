# 0225: Edge labels that follow the edge

## Status
Parked, logged 2026-12-02 from the Jan and Qwen trial (epic 0224). The maintainer leans against building it; a quick mock-up is worth making some time, to see what it looks like.

## Goal
Let a person set one edge's label to run along the edge, like text on a path in a design tool, instead of a horizontal box sitting on it. Always the person's choice for that label, never automatic and never the default.

## Why
In the diagram the small model made, five connections left the same side of one box in a fan, and the horizontal labels of the neighbouring edges covered several edges at once, so it was unclear which label belonged to which edge. A label that follows its own edge cannot cover the next one, and says which edge it belongs to.

## Costs (why it is not the default)
- Labels today are HTML boxes in a layer above the edges (`EdgeLabels.tsx`); text on a path is SVG, so a second way to draw, edit, select and hit-test a label.
- Hard to read on steep or right-to-left edges (upside down or turned); most edges here are straight or step-routed, and text along right angles does not work, so it only suits curved and straight diagonal edges.
- The label must fit along the edge: a long label on a short edge shrinks or runs past the end.
- draw.io has no text on a path, so that export needs a fallback (a horizontal label at the middle, with a note, as for the free label in [0189](../../completed-epics.md#0189-where-a-label-goes)); the SVG and PNG exports and the compare view need the same drawing.
- The layout check judges a label as a rectangle (label over edge, on a container border, over another label); curved text has none.

## Cheaper ways to the same end (try first)
- Give the fan its own connection points and the gaps its labels need; `layout` and the app's tidy now do this (epic 0126).
- A label offset to the side of its edge instead of centred on it, or a short tie from a label that has been moved off its edge, as the free label of 0189 has.

## Tasks
- [ ] A quick mock-up (a few edges, straight, diagonal and curved, with long and short labels) to judge it by eye, before any design.
- [ ] Decide from the mock-up: build it as an opt-in per label, or drop it.
- [ ] If built: an optional field on the edge (additive in `docs/file-format.md`), the canvas, the exports, the compare view, the layout check, a property-panel switch, an example diagram.
