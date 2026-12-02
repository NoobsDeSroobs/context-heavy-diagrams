# 0221: A clearer mark for the parallel choice

## Status
In Progress. Logged 2026-11-30. Decided 2026-12-02 (maintainer): the mark is the **tuning fork**, a line in, one vertical edge flush with the two lines out, with a lead-in of **0.2 to 0.3** on the slider's scale. Built 2026-12-02 with a lead-in of 4 of 24 units (0.25); the maintainer confirms the look in the app, and the length is one number to change.

## Goal
Make the mark of "Run in parallel" (today two bars) say "all of these happen" without a second look. In the questionnaire of the symbol study one reader found it the hardest of the three choice marks: were the choices alike, did both happen, or could both happen? It is read as an equals sign.

## What there is today
The decision is a sideways fork and the inclusive choice two overlapping rings, both amber. The parallel kinds are their own plum family: *Run in parallel* (two bars), *Wait for all* (two lanes meeting, one line out) and *Wait for first* (two lanes, the second stopped by a tick). The marks are in `STENCIL_MARK_PATHS` (`src/shared/stencils/kinds.ts`); a mark is not stored in a file, so a change restyles existing diagrams and changes no file format.

## Principles
- One meaning per mark across the whole set; never colour alone.
- Far from the decision's fork at every size, including zoomed out and in the legend swatch.
- Related to its plum siblings; a small change, not a new notation.

## What was tried
Drawn over the life flow (graduate, get a job, buy a house) with the app's own renderer, dark and light, at 96, 48 and 24 px. The last sheet had sliders for the lead-in and the height of the vertical edge; it is not kept in the repo.

| Candidate | Idea | Finding |
| --- | --- | --- |
| Today | two bars | read as "="; the reference |
| B | one lane splits into two curved lanes, the mirror of *Wait for all* | pairs with the join, but in a flow it is the decision's fork with curves: ruled out |
| C, E, F | bars or a fork with arrows | busy at small sizes, or next to the decision (F) |
| D | a vertical edge with two lines out | the simplest and the most distinct; it reads as a line hitting a stop |
| D2a | D with a short lead-in line | says a path leads in, which mirrors the join's line out and helps the picker and legend, where there is no edge; a little more complex |
| D2c, D2d | the lead-in as long as the lines out, the edge flush with them (a tuning fork) | tidy; judged too close to the decision at small sizes, now being reconsidered: nothing sticks out, and a stub sticking out reads as "the path stops here" as in *Wait for first* |
| D2e | D2a with equal sides | the crossing reads as the BPMN plus: ruled out |

## Decision (2026-12-02)
- **Shape:** the tuning fork (D2c and D2d): the lead-in is a line as long as the lines out, and the vertical edge sits flush with them. The earlier worry, that it is too close to the decision's fork at small sizes, is accepted: the lead-in is what tells the two apart, and nothing sticks out of the mark.
- **Lead-in:** 0.2 to 0.3 on the slider's scale, longer than the 0.15 to 0.2 the first round considered. By the scale below that is roughly 3 to 4 of the mark's 24 units, which is about 2 to 3 px zoomed out; the value inside the range is chosen by looking at the swatch and the exports.
- **Not chosen:** D2a (a short stub), because a stub that sticks out reads as "the path stops here" as in *Wait for first*; D and the bars, as in the table.

## For the decision (kept: the reasoning behind it)
- Both D2a and the tuning fork rest on the argument that a line in belongs to the mark because *Wait for all* carries its line out. The argument "an edge arrives anyway" does not hold: the join has one too, and the picker and legend show no edge.
- A lead-in of 0.15 to 0.2 on the slider is 2 to 3 of the mark's 24 units: about 1.5 to 2 px zoomed out and about 1 px in the legend swatch. Test the swatch, the zoomed-out view and the SVG and draw.io exports before fixing a length. The line out of *Wait for all* is about 5 units.
- The middle of the edge-height slider (about 0.5 times) closes the shape into a bracket; at 1.5 times it overshoots the lines out and starts to look like an E.

## Tasks
- [x] Decide the mark: the tuning fork, lead-in 0.2 to 0.3 (maintainer, 2026-12-02).
- [x] Fix the lead-in inside 0.2 to 0.3: 4 units (0.25), the middle, drawn at 96, 48, 24 and 16 px in both themes next to the bars, the join and the decision's fork.
- [x] Change it in the kinds table (`tuning-fork` replaces `bars`: `M4 12h4M8 7v10M8 7h12M8 17h12`); the canvas, the picker, the legend and the SVG, PNG and draw.io exports draw from that table. The file-format table and the changelog say it; the assistant guidance never described the mark.
- [x] The examples that use the parallel choice (`features`, `immich-upload-flow`) store only the kind, so they take the new mark with no change.
- [x] Changelog (the look of existing diagrams changes).
- [ ] The maintainer sees it in the app; then the epic becomes an entry in the completed index.
