# 0237: An export tool in the MCP server

## Status
Not Started. Raised 2026-12-16 by the maintainer: an assistant reported it could not return a rendered SVG.

## Goal
An assistant using the MCP server can render a diagram to an SVG or PNG and see the picture, without a shell. Nothing is written unless it asks to save.

## Why
What exists (2026-12-16):
- `chd export` ([ADR 0124](../../decisions/0124-svg-export-from-a-shared-pure-renderer.md)) writes SVG, draw.io or HTML from the command line. The MCP server has 14 tools and no export; the parity test lists `export` as command-line only, and [`ai-integration.md`](../../architecture/ai-integration.md) says an assistant needs to see the result, which a file-writing tool alone does not give.
- The MCP can write an `.svg`, but only text the assistant composed itself, never a render of a diagram.
- So an assistant without a shell cannot check its own layout by eye or hand over a picture; the person has to run `chd export` or use File → Export.

## Questions for the design pass
- Decided by the maintainer (2026-12-16): one tool, `export_diagram`. By default it writes nothing and returns the render in the answer, the SVG as text or a PNG as image content; `save` also writes the file (the counterpart of `chd export`). Two tools, a reading `preview_diagram` and a writing `export_diagram`, were weighed and dropped as not worth it. The cost: MCP gating is per tool, not per call, so the tool is declared at its write level, a client that asks before a write tool asks before a preview too, and a read-only gateway blocks previews. Open: which clients show an image from a tool at all, and what the answer says when they cannot.
- Name, for `export_diagram` ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md): assistants do not choose the name of a file the application makes): derive it from the diagram's (`name.svg`), or accept a path like `chd export -o`, which must end in `.svg` so it can never overwrite a diagram?
- Stale-edit check ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)): `save` over an existing file. Decided (2026-12-16): an export is not the source of truth, so it may replace an earlier export, but only a file that carries the app's mark (SVG, HTML and draw.io get a generator mark, PNG a text chunk), never a file the person wrote; any other existing file is refused, and so is an older export without the mark. That reads ADR 0109 as protecting what a person edits, and an export is regenerated, not edited: to confirm with the maintainer. The `write` level text in `toolLevels.mjs` then says it replaces only an export it recognises by its mark.
- Formats and options: SVG only to start; draw.io and HTML, the padding, the legend corner and the background as options, as on the command line.
- Size: a large diagram as an image in the answer may be too big to be useful; a downscaled PNG for looking and the SVG file for keeping?
- A view of one story step or one set of visible elements, as the app exports it?
- Where it belongs with 0234 (the layout check and the assistants), which is about the same wish: an assistant that can see what it built.

## Tasks
- [ ] Design pass with the maintainer on the questions above (and an ADR only if the maintainer says yes).
- [ ] The tool in the shared implementation behind the CLI and the MCP server, level set in `toolLevels.mjs`, the stale-edit rule applied.
- [ ] Take `export` off the command-line-only list in the parity test, and say in its place what the tool does.
- [ ] Tests: the tool's answer, an existing file, a diagram that does not parse, the same bytes as `chd export`.
- [ ] Rebuild the extension and the CLI bundle (`npm run build:extension`, `npm run build:cli`); update `ai-integration.md`, the CLI reference, the skill files and the changelog.

## Notes
- The SVG renderer is already pure and shared (`src/shared/export/`), so the SVG needs no Electron. A PNG does not come free: the app's PNG export draws the canvas in the renderer, so the tool needs a rasteriser of the SVG that runs in the extension's Node process (a dependency to weigh, with `npm run notices`), or it returns SVG only at first.
