# 0232: Choose the background of an edge label

## Status
Parked, logged 2026-12-15 from the mock-ups of [0225](../../completed-epics.md#0225-edge-labels-that-follow-the-edge). Independent of 0225 for the Horizontal setting; the Following setting needs Following labels.

## Goal
Two optional settings of the diagram, so its author can choose what sits behind the text of an edge label: the background of Horizontal labels (box, the default, or shrinkwrap) and the background of Following labels (none, or shrinkwrap, the default).

## Why
The 0225 mock-ups showed that a box cannot bend with a Following label, and that text with no background reads well above the line. The maintainer wants each mode to offer the backgrounds that suit it, and a different look to be a choice, not a change to the default. The settings are stored in the file, not in personal preferences: the exports and `chd` have no preferences and must draw what the author chose.

## Notes
- Shrinkwrap on a horizontal label wraps each line of text on its own, where the box is one rectangle around all the lines; the two differ in look even for one line (maintainer). Exactly what it looks like (padding, border, corner radius) is to be designed.
- One method for every shrinkwrap, on horizontal and following labels alike (maintainer): the text stroked thick in the background colour. Today the box is CSS (`.edge-label-text` in `edges.css`: background, border, padding), so a horizontal shrinkwrap is a different drawing to be found: stroked HTML text (`paint-order`, `-webkit-text-stroke`) or the label drawn as SVG text. Other ways of getting the same look are to be looked into when the work starts.
- draw.io has one label background: it gets the box (or none) for any setting; a rule to confirm.
- Old versions ignore both fields and draw the box.

## Tasks
- [ ] Design pass: the look of the shrinkwrap on a horizontal label; the field names; where the two settings sit in Diagram settings.
- [ ] If built: the two fields (additive in `docs/file-format.md`), load and save, the Diagram settings panel, the canvas, the exports, the compare view, an example diagram; the assistants' operation after the command line and MCP checks of 0225.
