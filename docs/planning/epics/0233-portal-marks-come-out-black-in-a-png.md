# 0233: Portal marks come out black in a PNG

## Status
Done, to be confirmed (2026-12-15). Found 2026-12-15 while trying the PNG capture for [0225](../completed-epics.md#0225-edge-labels-that-follow-the-edge); the bug is older than that epic.

## Goal
A PNG export draws the marks of a portal's gap (the ovals or tildes and their numbers) as they look on the canvas. Each showed a solid black disc of about 15 px radius around it, and the hidden part of the edge was drawn as a solid line between the two marks.

## Why
`captureDiagramPng` (html-to-image) copies the inside of an `<svg>` as it is: no computed styles, and its `filter` option never sees those elements. Anything in inline SVG that is styled by a CSS class loses that style in the capture and falls back to the SVG defaults (fill black, no stroke, no opacity). In `PortalMarks.tsx` the invisible hit circle gets `fill: transparent` from `.edge-portal-hit`, so it is painted black. The same loss hits `.edge-portal-oval` (`fill: var(--color-background)`), `.edge-portal-tilde` (`fill: none`, so a tilde is filled black) and `.edge-portal-number` (the font), and the hidden part, `.edge-portal-gap`, lost its `opacity: 0` and was drawn. SVG and HTML export are not affected: they are drawn by `renderDiagram.ts`, which writes every attribute itself.

The edge line and its arrowheads were fixed the same way earlier: the style is written inline on the element (see the PNG arrowhead entry in [known-issues](../../known-issues.md)).

## Tasks
- [x] The portal marks' fill, stroke caps and number font are attributes or inline styles on the elements in `PortalMarks.tsx`; the CSS classes carry only behaviour (pointer events, hover).
- [x] The capture hides the hit circles and the hidden part for its duration and shows them again (`hideOnScreenAids` in `exportPng.ts`).
- [x] Tests: the marks carry their paint without a class (`LabeledEdge.portal.test.tsx`), and the aids are hidden and restored (`exportPng.test.ts`).
- [x] Other inline-SVG parts: the whole `examples/features/features.chd` sheet (stencils, lines, lanes, icons, notes, edges, portals) was captured in the app and shows no further black or missing parts. Its crossing gates are off in the sheet and were not looked at.
- [x] Checked in the app: `examples/immich-c4/Components.chd` (oval marks) exports with ovals and numbers and no disc or line; the tilde mark was not captured. Known-issues entry added.

## Notes
- Not blocked by or blocking any other epic. A change under `src/renderer`, so no file-format, CLI or skill change.
- A capture test that fails when an inline-SVG element has no inline paint would stop the next one, but is probably more machinery than this needs: decide when the audit above shows how many parts are affected.
