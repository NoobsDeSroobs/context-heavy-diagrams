# 0242: A diff as SVG and PNG

## Status
In Progress: in design, mockups with the maintainer

## Goal
`chd diff` can write what changed as a still picture, and the pull request run offers it beside the HTML page.

## Tasks
- [ ] Decide the layout: two marked drawings side by side (the leaning), or one drawing with removed elements faded in. A still picture cannot toggle as the HTML page does
- [ ] Decide whether the picture carries the change list; a change with nothing to see (a note, a tag) needs a mark either way
- [ ] `chd diff --format svg|png`, readable with no hover, in light and dark; the PNG is drawn from the SVG, as in `chd export`
- [ ] The same from the MCP server, so an assistant can look at the PNG
- [ ] Tests, docs, an example, `CHANGELOG.md`
- [ ] CI: add both to the pull request run, one artefact each

## Notes
- Depends on 0241.
