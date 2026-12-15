# 0232: Choose the background of an edge label

## Status
Done, to be confirmed (2026-12-15). Logged 2026-12-15 from the mock-ups of [0225](../completed-epics.md#0225-edge-labels-that-follow-the-edge).

## Goal
Two optional settings of the diagram, so its author can choose what sits behind the text of an edge label: the background of Horizontal labels (box, the default, or shrinkwrap) and the background of Following labels (none, or shrinkwrap, the default).

## Why
The 0225 mock-ups showed that a box cannot bend with a Following label, and that text with no background reads well above the line. The maintainer wants each mode to offer the backgrounds that suit it, and a different look to be a choice, not a change to the default. The settings are stored in the file, not in personal preferences: the exports and `chd` have no preferences and must draw what the author chose.

## What was built
- **Stored** as one optional top-level object, `edgeLabelBackground` with `horizontal` (`"box"` or `"shrinkwrap"`) and `following` (`"shrinkwrap"` or `"none"`); each key absent means its default, an unknown value is read as the default and dropped on save. `docs/file-format.md`, `src/shared/edges/schema.ts`, `labelBackground.ts`.
- **Set** in View, Diagram settings, under the font: two dropdowns. Picking the default stores nothing.
- **Drawn** by one component for both shrinkwraps (`SvgLabel.tsx`): a horizontal shrinkwrap has a run for each line on a straight path (`layoutHorizontalLabel`), so it is the same drawing as a label that follows its edge, and every style is inline (the PNG capture keeps it). With no background the text can still be grabbed. While the text is edited the label is the box, as before.
- **Exports:** SVG and HTML draw from the same layout; PNG is captured from the canvas. draw.io keeps its one label look (a box) for any setting.
- **Compare view and `chd diff`:** the two settings are listed in the diagram-level changes, compared as the diagram reads them (writing out a default is no change).
- **Example:** `examples/edge-labels/edge-labels.chd` sets both to their non-default.

## Notes
- Shrinkwrap on a horizontal label wraps each line of text on its own, where the box is one rectangle around all the lines; the two differ in look even for one line (maintainer). A blank line in the label takes room and is not drawn.
- One method for every shrinkwrap (maintainer): the text stroked thick in the background colour, border colour under it. Other ways of drawing the same look were not looked into.
- Old versions ignore both fields and draw the box and the shrinkwrap.
- No assistant operation sets the two fields yet (no operation sets the diagram font either): an assistant writes the file with `update_file`, and the skill's field reference names the object. An operation belongs with the checks of [0234](later/0234-the-layout-check-and-the-assistants-know-following-labels.md).
- The layout check still treats every label as the box; see 0234.

## Tasks
- [x] Design pass: the look of the horizontal shrinkwrap, the field names, where the settings sit.
- [x] The field (file format, load and save, the conversion in both directions).
- [x] The Diagram settings panel, the canvas, SVG and HTML export, the compare view.
- [x] An example diagram, the changelog, the skill's field reference.
- [x] Tried in the app: the panel changes the canvas and the saved file; the PNG capture keeps both looks.
