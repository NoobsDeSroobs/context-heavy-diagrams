# 0242: A diff as SVG and PNG

## Status
In Progress: built, its CI step is still to be seen on a pull request

## Goal
`chd diff` can write what changed as a still picture, and the pull request run offers it beside the HTML page.

## Tasks
- [x] Decide the layout: two marked drawings side by side (the leaning), or one drawing with removed elements faded in. A still picture cannot toggle as the HTML page does
- [x] Decide whether the picture carries the change list; a change with nothing to see (a note, a tag) needs a mark either way
- [x] `chd diff --format svg|png`, readable with no hover, in light and dark; the PNG is drawn from the SVG, as in `chd export`
- [x] The same from the MCP server, so an assistant can look at the PNG
- [x] Tests, docs, an example, `CHANGELOG.md`
- [x] CI: add both to the pull request run, one artefact each
- [ ] On the pull request: the SVG and the PNG are uploaded and open

## Notes
- Depends on 0241.
- **One marked drawing with the change list beside it** (maintainer, 2026-12-25, after mockups; their output is in the git-ignored `.local/mockups/0242/`), not two versions side by side: the compare window has one drawing ([ADR 0201](../../decisions/0201-the-app-is-the-reference-for-every-view-of-a-diagram.md)), and two would each be half the size. Accepted with it: an element replaced by another in the same place is drawn under it, as in the window.
- Every row is in the list and it is not capped, so a large change makes a tall picture, scaled down past 4096 px.
- `diff_diagrams` takes `format` (json, html, svg, png), and `save` writes it; its answer names the file as `saved` (it was `page`, never released).
- Seen while mocking, not fixed: a plain PNG export cuts long text in a text element (`examples/immich-c4/Components.chd`) and draws the legend's line samples black on dark; a changed note line is cut at 80 characters, so the old and new line can read the same (the window too).
