# 0249: Review the architecture and the code

## Status

Not Started

## Goal

The code is easier to understand and to change: a more robust architecture, with less duplication.

## Tasks

- [ ] Agree what the review looks for and what counts as done
- [ ] Architecture review: the boundaries, the flow of data, and where robustness rests on someone remembering to do something
- [ ] Code review: readability, duplication, oversized files
- [ ] One ranked list of findings, each with what it costs and what it gains; the maintainer picks
- [ ] Make the chosen changes in small pull requests that leave behaviour as it is

## Notes

- A starting point, counted on 2026-12-29 without tests: `renderer/src/canvas/Canvas.tsx` is about 5,000 lines. The next largest are `renderDiagram.ts` (1,200), `operations.ts` (1,100) and `LabeledEdge.tsx` (950).
- Undo snapshots are taken by hand in more than 20 files ([0247](0247-rethink-undo-and-redo.md)).
- The layout to review against: [ADR 0125](../../decisions/0125-code-packaged-by-feature-inside-the-process-folders.md) and [ADR 0126](../../decisions/0126-code-is-organised-by-feature-and-what-features-share-is-explicit.md).
- The next epic after 0247, followed by the [adversarial review](0250-adversarial-review-of-the-application.md). Both come before 1.0.0, so that the app is robust and keeps what it promises (agreed 2026-12-31).
