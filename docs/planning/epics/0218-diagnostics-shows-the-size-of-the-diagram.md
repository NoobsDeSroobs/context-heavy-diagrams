# 0218: Diagnostics shows the size of the diagram

## Status
Not Started. Logged 2026-11-29.

## Goal
Diagnostics tells a person how big the diagram in front of them is, starting with the number of elements, so they can tell when it nears the size where it opens slowly or zooming out stalls ([docs/architecture/performance.md](../../architecture/performance.md)).

## What is there today
The Diagnostics panel lists notices (missing files, layout problems, conformance results, icon pack problems) and says "No notices." when there are none. It shows nothing about the diagram as a whole.

## Proposed
A section at the top of the panel, always shown, also when there are no notices. A small table:
- **Elements**: the number the canvas counts for its limit (nodes and edges that are not hidden by a visibility set), then the parts: entities, containers, text, edges. Hidden elements on a line of their own.
- **How it is drawn**: everything, or only the window (the limit in `culling.ts`), so the effect of a few more elements is visible.
- **Weight**: edges with bend points, animated edges, elements with notes, with links to other diagrams, with icons or reference images. Only what is cheap to count; keep the ones that matter for speed or size.
- The file size on disk is not available to the renderer without a new call; leave it out unless it is cheap.

## Tasks
- [ ] A pure function that counts a diagram's elements by kind, with tests, in `src/shared/` (no Node, no DOM). The canvas takes its limit count from it, so the two cannot differ.
- [ ] The section in `DiagnosticsPanel.tsx`, and `empty` stays about notices only.
- [ ] Decide with the maintainer whether the section warns near the limit (a quiet line such as "Above 400 elements only the window is drawn", with a link to the performance page), or only states the numbers.
- [ ] Update `docs/architecture/performance.md` (where to see the count) and the changelog.
- [ ] An example: nothing new, the features sheet shows it.

## Notes
- Counts update as the diagram changes, without a Recheck; the notices below keep their own button.
- The command line has a counterpart worth a look: `chd inspect` and the assistants' `inspect_diagram` may already list the elements, so the same function can give them the totals.
