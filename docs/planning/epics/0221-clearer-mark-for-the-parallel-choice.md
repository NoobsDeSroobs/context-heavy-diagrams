# 0221: A clearer mark for the parallel choice

## Status
In Progress, design. Logged 2026-11-30. The direction is not decided (2026-12-01): the maintainer is thinking it over and may ask someone on the design side. Nothing is built.

## Goal
Make the mark of "Run in parallel" (today two bars) say "all of these happen" without a second look. In the questionnaire of the symbol study one reader found it the hardest of the three choice marks: were the choices alike, did both happen, or could both happen? It is read as an equals sign.

## What there is today
The decision is a sideways fork and the inclusive choice two overlapping rings, both amber. The parallel kinds are their own plum family: *Run in parallel* (two bars), *Wait for all* (two lanes meeting, one line out) and *Wait for first* (two lanes, the second stopped by a tick). The marks are in `STENCIL_MARK_PATHS` (`src/shared/stencils/kinds.ts`); a mark is not stored in a file, so a change restyles existing diagrams and changes no file format.

## Principles
- One meaning per mark across the whole set; never colour alone.
- Far from the decision's fork at every size, including zoomed out and in the legend swatch.
- Related to its plum siblings; a small change, not a new notation.

## What was tried
Drawn over the life flow (graduate, get a job, buy a house) with the app's own renderer, dark and light, at 96, 48 and 24 px. The last sheet, with sliders for the lead-in and the height of the vertical edge, is [docs/experiments/parallel-mark-slider.html](../../experiments/parallel-mark-slider.html) (open it in a browser).

| Candidate | Idea | Finding |
| --- | --- | --- |
| Today | two bars | read as "="; the reference |
| B | one lane splits into two curved lanes, the mirror of *Wait for all* | pairs with the join, but in a flow it is the decision's fork with curves: ruled out |
| C, E, F | bars or a fork with arrows | busy at small sizes, or next to the decision (F) |
| D | a vertical edge with two lines out | the simplest and the most distinct; it reads as a line hitting a stop |
| D2a | D with a short lead-in line | says a path leads in, which mirrors the join's line out and helps the picker and legend, where there is no edge; a little more complex |
| D2c, D2d | the lead-in as long as the lines out, the edge flush with them (a tuning fork) | tidy; judged too close to the decision at small sizes, now being reconsidered: nothing sticks out, and a stub sticking out reads as "the path stops here" as in *Wait for first* |
| D2e | D2a with equal sides | the crossing reads as the BPMN plus: ruled out |

## For the decision
- Both D2a and the tuning fork rest on the argument that a line in belongs to the mark because *Wait for all* carries its line out. The argument "an edge arrives anyway" does not hold: the join has one too, and the picker and legend show no edge.
- A lead-in of 0.15 to 0.2 on the slider is 2 to 3 of the mark's 24 units: about 1.5 to 2 px zoomed out and about 1 px in the legend swatch. Test the swatch, the zoomed-out view and the SVG and draw.io exports before fixing a length. The line out of *Wait for all* is about 5 units.
- The middle of the edge-height slider (about 0.5 times) closes the shape into a bracket; at 1.5 times it overshoots the lines out and starts to look like an E.

## Tasks
- [ ] Decide the mark (maintainer, after the design conversation).
- [ ] Change it in the kinds table and the drawing, the legend swatch, the SVG, PNG and draw.io exports, and the docs and assistant guidance that describe it.
- [ ] Check the examples that use the parallel choice.
- [ ] Changelog (the look of existing diagrams changes).
