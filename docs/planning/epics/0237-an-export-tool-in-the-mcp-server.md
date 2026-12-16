# 0237: An export tool in the MCP server

## Status
Not Started. Raised 2026-12-16 by the maintainer: an assistant reported it could not return a rendered SVG.

## Goal
An assistant using the MCP server can render a diagram to an SVG, see the picture, and give the file to the person, without a shell.

## Why
What exists (2026-12-16):
- `chd export` ([ADR 0124](../../decisions/0124-svg-export-from-a-shared-pure-renderer.md)) writes SVG, draw.io or HTML from the command line. The MCP server has 14 tools and no export; the parity test lists `export` as command-line only, and [`ai-integration.md`](../../architecture/ai-integration.md) says an assistant needs to see the result, which a file-writing tool alone does not give.
- The MCP can write an `.svg`, but only text the assistant composed itself, never a render of a diagram.
- So an assistant without a shell cannot check its own layout by eye or hand over a picture; the person has to run `chd export` or use File → Export.

## Questions for the design pass
- Result: write the file next to the diagram, return the image in the answer, or both? Which clients show an image from a tool at all?
- Name: assistants do not choose the name of a file the application makes ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)). Derive it from the diagram's (`name.svg`), or only return the image and write nothing?
- Stale-edit check ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)): an export over an existing `.svg` replaces a file. Refuse, or require its fingerprint like `update_file`? Level `write` or `delete` in `toolLevels.mjs`?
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
- The renderer is already pure and shared (`src/shared/export/`), so no Electron is needed.
