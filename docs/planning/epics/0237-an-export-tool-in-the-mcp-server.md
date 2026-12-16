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
- Decided by the maintainer (2026-12-16): by default the tool writes nothing and returns the result in the answer: the SVG as text, or a PNG as binary image content. A parameter (`save`, the counterpart of a `--save` flag) makes it save to disk as well. Open: which clients show an image from a tool at all, and what the answer says when they cannot.
- Name, for `save` ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md): assistants do not choose the name of a file the application makes): derive it from the diagram's (`name.svg`), or accept a path like `chd export -o`, which must end in `.svg` so it can never overwrite a diagram?
- Stale-edit check ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)): with `save`, an export over an existing file replaces it. Refuse, or require its fingerprint like `update_file`? Without `save` the tool only reads, so its level depends on the parameter: one tool at `write`, or two tools (render: read; save: write) so a gateway that allows reads allows the first? Level in `toolLevels.mjs`.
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
