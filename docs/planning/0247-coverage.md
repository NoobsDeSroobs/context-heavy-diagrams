# What undo covers, property by property

Working note for [epic 0247](epics/0247-rethink-undo-and-redo.md). Checked by `src/renderer/src/canvas/undoCoverage.test.ts`, which changes each property of the file in the store, undoes it and redoes it. A property added to the format fails the type check until it is listed there.

The test covers the store. That each control in the app writes through the store is structural (there is no other place the diagram is held), and the `Canvas.undo*` tests try the controls.

## Covered

| Where in the file | Properties |
|---|---|
| Diagram | `metadata`, `requiredTags`, `highlights`, `legend`, `gravityPresets`, `maxConnectionPointsPerSide`, `fontFamily`, `edgeLabelBackground`, `edgeDirectionSets`, `visibilitySets`, `stories` |
| Security matrix | `threats`, `matrixEntityIds`, `probabilityScale`, `consequenceScale` |
| Element | `type`, `position`, `size`, `rotation`, `zIndex`, `connectionPoints`, `parentId`, `locked`, `visibilitySetIds`, `style`, `metadata` |
| Element data | `label`, `icons`, `notes`, `linkedDiagram`, `kind`, `outcome`, `reach`, `flowPosition`, `labelPosition`, `labelOffset`, `points`, `references`, `security` |
| Connection | `type`, `source`, `target`, `sourceHandle`, `targetHandle`, `label`, `style`, `metadata`, `directionSets`, `visibilitySetIds`, `points` |

## In the file, not undone

| Property | Why |
|---|---|
| `activeEdgeDirectionSetId` | Which reading is shown (D1) |
| `security.hiddenThreatIds`, `security.hiddenEntityIds` | Which rows and columns are shown |
| `version`, `savedWith`, `iconPacks` | Written by the application, not by you |
| Element and connection `id` | What it is known by |

## Not in the file, not undone

- Shown and hidden visibility sets, highlights switched on, the story step shown, selection, open panels, pan and zoom.
- The security matrix's ways of combining and summing scores.
- Preferences.

## Files beside the diagram

| File | Undo |
|---|---|
| Note text | Not covered yet. The editor has its own undo while you type; joining the history is decided (D7) |
| Note file name | Follows the element's name back at the next save |
| A new note's link | Removed; the file stays |
| Linked diagrams, images, icons | The reference is covered; no file is changed or deleted |
