# 0221: A clearer mark for the parallel choice

## Status
Not Started. Logged 2026-11-30.

## Goal
Make the mark of the parallel choice (today two bars) say "all of these happen" without a second look. In the questionnaire of the symbol study one reader found it the hardest of the three choice marks: were the choices alike, did both happen, or could both happen?

## What there is today
The decision is a sideways fork, the inclusive choice two overlapping rings, the parallel choice two bars, all in a square frame in the amber of the branches ([ADR 0080](../../decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md)). The fork was read as a split at once; the bars were read as an equals sign. The mark is not stored in a file, so a change restyles existing diagrams and changes no file format.

## Principles
- One meaning per mark across the whole set; never colour alone.
- The three choices should look like siblings, and the parallel one should still be told from the decision and the inclusive choice at the size of the canvas and zoomed out.
- A small edit: the bars may stay in some form; only a clearer variant is wanted, not a new notation.

## Tasks
- [ ] Draw a few candidates (for instance bars with a line through them or a fork whose branches all continue) beside the decision and the inclusive choice, light and dark, at the canvas size, zoomed out and in greyscale.
- [ ] Pick one with the maintainer.
- [ ] Change the mark in the kinds table and the drawing, the legend, the SVG, PNG and draw.io exports, and the docs and assistant guidance that describe it.
- [ ] Check the examples that use the parallel choice.
- [ ] Changelog (the look of existing diagrams changes).

## Notes
- Source: the symbol study of 2026-11 (ten questionnaire replies and eight interviews). The interviews flagged BPMN's x, + and ring, not the bars; one questionnaire reply flagged the bars.
