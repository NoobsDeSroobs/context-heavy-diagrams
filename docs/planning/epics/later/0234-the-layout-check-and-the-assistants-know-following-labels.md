# 0234: The layout check and the assistants know about following labels

## Status
Parked, logged 2026-12-15 when [0225](../../completed-epics.md#0225-edge-labels-that-follow-the-edge) was finished. Not started.

## Goal
Everything that measures where an edge label is (the layout check, the tidy's label gaps, `room_for_label`, `inspect_diagram`, and the command line and MCP checks built on them) treats a label set to follow its edge as the text along the path it is, not as a horizontal rectangle.

## Why
0225 draws a following label (bent along the edge, flowing between the segments of a step edge) in the app and in every export, but those tools still see it as the horizontal box it replaced. That is the safe over-estimate: a fan with following labels may be reported as crowded when it is not, and never the other way round. The shared layout (`layoutFollowingOnRoute`) gives the runs and their box, so the measure exists; what is left is using it with care, since a wrong answer in a check a pipeline relies on costs more than a late one.

## Tasks
- [ ] `labelClearance.ts` and the tidy's label gaps: use the runs of a following label. The `label_clearance.mjs` bundle is generated; rebuild it (`npm run build:cli`, `npm run sync-ai`).
- [ ] `inspect_diagram` and `room_for_label`: say whether a label follows its edge, and size it from the runs.
- [ ] The command line and MCP checks (`chd check`, `check_diagram`): decide what, if anything, they say about a following label that still covers a neighbour.
- [ ] A test that the same diagram gives the same answer from the canvas, `chd` and the extension.
