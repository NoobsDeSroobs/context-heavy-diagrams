# 0225: Edge labels that follow the edge

## Status
Parked, logged 2026-12-02 from the Jan and Qwen trial (epic 0224). Mock-ups of 2026-12-15 (the fan out of "Services that run jobs" in `examples/immich-c4/Components.chd`, and stress shapes) settled the direction below. Following on curves and straight edges, and on step and smoothstep edges, is built (2026-12-15); the command line and MCP checks are not.

## Goal
Let a person set one edge's label to follow the edge, like text on a path in a design tool, instead of a horizontal box sitting on it. Always the person's choice for that label, never the default.

## Why
In the diagram the small model made, five connections left the same side of one box in a fan, and the horizontal labels of the neighbouring edges covered several edges at once, so it was unclear which label belonged to which edge. A label that follows its own edge cannot cover the next one, and says which edge it belongs to.

## The model (maintainer, 2026-12-15)
Two modes per label: **Horizontal** (today, the default) and **Following** (the text bent along the edge). A turned straight label ("Aligned") was tried in the mock-ups and dropped.
- **Backgrounds belong to the mode.** Horizontal: box (the default) or shrinkwrap. Following: none or shrinkwrap (a box cannot bend), shrinkwrap the default. They are two optional settings of the diagram, stored in the file and not personal preferences, so the exports and `chd` draw what the author chose. Choosing them is [0232](later/0232-choose-the-background-of-an-edge-label.md); this epic draws Following with the shrinkwrap.
- **Offset (Following only):** called "offset": the distance across the edge as a **multiple of the label's font size** (maintainer), so it follows the font size dynamically. 0 is on the line, positive raises the text, negative lowers it; measured to the label's centre. A signed number; "Above" (1.25, which is 15px at the default 12px font) and "On the line" (0) are presets of it, and the number can be changed. Default for a Following label: 1.25. The hover text of the field says it is a multiple of the font size.
- **Position:** Alt+drag slides a Following label along the edge, as it does a horizontal one (the label position is a fraction of the path's length, as today). It sets only the position along the edge, never the offset; the offset is set in the properties panel.
- **Reading direction.** Text reads left to right whatever the edge's direction (a right-to-left edge is not turned over); a vertical stretch reads bottom to top, as a container's label on its left side does ([`containerLabelTurn`](../../../src/shared/nodes/containerLabel.ts)). It depends on geometry only, so switching direction sets does not move or flip a label, and "above" is always the side the text's top faces.
- **More than one line:** a Following label is one line; lines are joined with a space when drawn and the stored text is unchanged.
- **Editing:** the label is flattened to horizontal while its text is being edited, as a container's label is (to be confirmed against the container code).
- **A straight feature,** not a beta, if it makes the cut.
- **Stored** as optional fields on the edge's style (`labelMode`, `"following"` or absent, and `labelOffset`), absent for Horizontal, so a diagram that does not use it is unchanged and an older version draws it horizontal. Not a direction-set style, not a default for new edges.

## Edges made of straight segments (step, smoothstep)
Step and smoothstep are one case (maintainer): both have sharp corners as far as the label is concerned, and smoothstep's small corner arcs are ignored. A Following label that does not fit on one segment continues on the next, under word-processor rules:
- Break only at whitespace or at a dash. A word too long for its segment is cut midway, with a dash where it is cut.
- Words never overlap at a corner: at an inner corner (the text is on the inside of the turn) each run stops short of the corner by the text's height on that side plus a gap; on the line, both runs keep clear of it.
- The start of the label respects the reading direction, decided where the text starts (maintainer): the direction in which the first run reads upright, so a long label on a Z route starts on its first horizontal stretch and a jog under the label's middle does not turn it over. Where both directions start upright, the one with more of the text upright. Where the route bends backwards, the end of the label goes upside down (a route that goes down the first vertical stretch and up the second sets the first one top to bottom).
- A label too long for the whole route runs on straight, as if the line continued from the connection point without bending.
- Portals do not affect labels, as today (maintainer).
- The shortest run (maintainer): ideally one whole word; failing that, 3 letters of a cut word (the maintainer's later figure, `MIN_CUT_LETTERS`). A segment too short for that after the corner clearance is skipped entirely and the text flows on to the next. Any offset clears the neighbouring runs, since 3 letters are wider than they are tall; the person adjusts the rest and is responsible for it (maintainer).
- The pieces that exist: `orthogonalRouteVertices` gives the segments; `textLayout.ts` has the deterministic per-character width estimate and a greedy `wrapText`. The estimate is the one measure the canvas, the exports and `chd` can all share, so every break comes out the same everywhere; real text differs from it by a few percent, so runs get slack.

## Drawing it, and the exports
- **One layout function in `src/shared`** gives, for a label, its runs: the text, the path piece it sits on, its angle and flip. The canvas and the SVG export both draw from it, so they agree. It is pure and tested with `node --test`.
- **Canvas** (`LabeledEdge.tsx`): a Following label is a small self-contained `<svg>` in the label layer, with its own copy of the path in `<defs>` and `<text><textPath>` on it (so nothing refers to an id outside it). The path is the edge's path with a straight continuation past both ends, so a long label runs on instead of being cut off.
- **SVG and HTML exports** (`renderDiagram.ts`, shared with `chd export`): the same markup, from the same layout function. The HTML page marks the label with the edge's `data-id` as today, so hover, click and search keep working.
- **PNG** is not made from the SVG: it is captured from the live canvas (`captureDiagramPng`, a clone of the viewport). Tried 2026-12-15 on a stand-in page with the same `toPng` call (html-to-image 1.11.13): `<textPath>`, the thick-stroke shrinkwrap, the offset and the font all capture correctly, **provided the SVG parts carry their styles inline** (`style="fill:…;stroke:…"`, colours as `var(--…)`). The capture copies computed styles onto HTML elements only, so a class-based style inside the SVG is lost: the label's text came out plain and the edge paths became black fills. The Following label is therefore drawn with inline styles, never CSS classes. The crop (`includeEdgesInBounds`) measures `.edge-label` boxes, and an overflowing SVG has a box of 0 by 0, so the label's wrapper must be sized to the text's bounding box. Not yet tried in the app itself.
- **draw.io** has no text on a path: the horizontal label at the same position, with a note, as in [0189](../completed-epics.md#0189-where-a-label-goes).
- **Shrinkwrap uses one method for every label, horizontal, following, straight or curved** (maintainer): the text stroked thick in the background colour, so the background is the letters blown up (the outline is slightly wavy, as in the mock-up). A rounded rectangle for straight runs is not used, so the look is the same everywhere. Other ways of drawing the same look are to be looked into when the work starts.
- **Layout check** (`labelClearance.ts`) and the tidy's label gaps: a Following label needs its text length along the path, not a rectangle; the gaps keep treating it as horizontal, the safe over-estimate. The command line and MCP checks are to be done carefully, after the canvas and exports work.
- **Compare view and `chd diff`:** both fields fall under the cosmetic look of the style bag, as `labelPosition` does, so nothing is added.
- **Assistants:** the fields are settable through the existing edge-style operation and named in the format spec, the skill files and `chd` help ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)); the stale-edit check is unaffected.
- **File format:** additive; `docs/file-format.md` and `src/shared/styling/schema.ts`.

## Rough size, relative (2026-12-15)
Following on curves and straight edges (the layout function for one run, the canvas and SVG drawing, shrinkwrap, offset, Alt+drag, flatten when editing, draw.io fallback, format, panel, assistants), about 2. Following on step and smoothstep edges (segment flow with the rules above), about +3 to 4: its own layout function with tests, several runs per label to draw, hit-test and export. Build in that order, each step shippable; until the second is done a step-routed edge keeps its label horizontal.

## What the mock-ups showed
- A long label (35 to 50 letters) crosses its neighbours' lines in every variant, in a fan this tight.
- Bent text without a background is clean above the line and struck through on it; the shrinkwrap is readable on it.
- Bent text breaks at the corners of a step-routed edge (hence the segment rules); a straight turned box leaves the line on a tight S-curve (hence bent text).
- Right-to-left edges read upright with the flip.

## Tasks
- [x] A quick mock-up, then mock-ups of the label types; the model above.
- [x] Try `<textPath>` in a PNG capture (works with inline styles; see Drawing it).
- [x] An entity whose label was emptied could not get its label back: a double-click on the entity now opens the label for editing, as it does on a behaviour or an edge.
- [x] Following on curves and straight edges: layout function (`src/shared/edges/followingLabel.ts`), canvas, SVG and HTML export, draw.io fallback, property panel, file format, assistants, example (`immich-c4/Components.chd`). The layout check still sees a chip, the safe over-estimate.
- [x] Following on step and smoothstep edges: the segment flow (`src/shared/edges/segmentedLabel.ts`, drawn by the same canvas and SVG code, one `<text>` per run). The features sheet shows it on its step edges.
- [ ] The command line and MCP checks.
