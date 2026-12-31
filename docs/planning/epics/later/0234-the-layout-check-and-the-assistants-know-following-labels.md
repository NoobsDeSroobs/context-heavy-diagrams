# 0234: The layout check and the assistants know about following labels

## Status
Parked, logged 2026-12-15 when [0225](../../completed-epics.md#0225-edge-labels-that-follow-the-edge) was finished. Not started.

Left parked 2026-12-31: a long label curving with an edge that bends round an element has no simple bounding box short of checking pixel by pixel, which is not the way to go.

## Goal
Everything that measures where an edge label is (the layout check, the tidy's label gaps, `room_for_label`, `inspect_diagram`, and the command line and MCP checks built on them) treats a label set to follow its edge as the text along the path it is, not as a horizontal rectangle.

## Why
0225 draws a following label (bent along the edge, flowing between the segments of a step edge) in the app and in every export, but those tools still see it as the horizontal box it replaced. A fan with following labels may then be reported as crowded when it is not. It also errs the other way: on a vertical or steep edge the box's height stands in for the label's whole length, so a label that spills over the elements can pass (read from the code, not tried in the app). The shared layout (`layoutFollowingOnRoute`) gives the runs and their box, so the measure exists; what is left is using it with care, since a wrong answer in a check a pipeline relies on costs more than a late one.

## Tasks
- [ ] `labelClearance.ts` and the tidy's label gaps: use the runs of a following label. The `label_clearance.mjs` bundle is generated; rebuild it (`npm run build:cli`, `npm run sync-ai`).
- [ ] `inspect_diagram` and `room_for_label`: say whether a label follows its edge, and size it from the runs.
- [ ] The command line and MCP checks (`chd check`, `check_diagram`): decide what, if anything, they say about a following label that still covers a neighbour.
- [ ] A test that the same diagram gives the same answer from the canvas, `chd` and the extension.
