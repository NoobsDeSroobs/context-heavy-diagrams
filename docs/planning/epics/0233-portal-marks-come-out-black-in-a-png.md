# 0233: Portal marks come out black in a PNG

## Status
Not Started. Found 2026-12-15 while trying the PNG capture for [0225](../completed-epics.md#0225-edge-labels-that-follow-the-edge); the bug is older than that epic.

## Goal
A PNG export draws the marks of a portal's gap (the ovals or tildes and their numbers) as they look on the canvas. Today each shows a solid black disc of about 15 px radius around it, which hides the line and the number's neighbourhood.

## Why
`captureDiagramPng` (html-to-image) copies the computed styles of HTML elements only. Anything in inline SVG that is styled by a CSS class loses that style in the capture and falls back to the SVG defaults (fill black, no stroke). In `PortalMarks.tsx` the invisible hit circle gets `fill: transparent` from `.edge-portal-hit`, so it is painted black. The same loss hits `.edge-portal-oval` (`fill: var(--color-background)`), `.edge-portal-tilde` (`fill: none`, so a tilde is filled black) and `.edge-portal-number` (the font). SVG and HTML export are not affected: they are drawn by `renderDiagram.ts`, which writes every attribute itself.

The edge line and its arrowheads were fixed the same way earlier: the style is written inline on the element (see the PNG arrowhead entry in [known-issues](../../known-issues.md)).

## Tasks
- [ ] Write the portal marks' fill, stroke caps and number font as attributes or inline styles on the elements in `PortalMarks.tsx` (the hit circle `fill="transparent"` or better left out of the capture, the oval `fill="var(--color-background)"`, the tilde `fill="none"` and `strokeLinecap="round"`, the number's family, size and weight), so the CSS classes only carry behaviour (pointer events, hover).
- [ ] A test next to `PortalMarks`: the marks carry their fill and stroke without relying on a class, as `LabeledEdge.following.test.tsx` does for the Following label.
- [ ] Look for other inline-SVG parts of the canvas that depend on a class for how they paint and are inside the capture: the crossing gates (`edge-crossing-gates` in `LabeledEdge.tsx`), the line node, the stencil shapes, the group handles. Fix the ones that paint wrongly, and list in Notes the ones that do not.
- [ ] Check in the app: export a PNG of `examples/immich-c4/Components.chd` (the "files" and "BullMQ" edges carry portals) and of a diagram with the tilde mark preference; add a known-issues entry (symptom: a black disc around a mark in a PNG only).

## Notes
- Not blocked by or blocking any other epic. A change under `src/renderer`, so no file-format, CLI or skill change.
- A capture test that fails when an inline-SVG element has no inline paint would stop the next one, but is probably more machinery than this needs: decide when the audit above shows how many parts are affected.
