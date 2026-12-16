# 0237: An export tool in the MCP server

## Status
Built 2026-12-16, waiting for the maintainer to try it. Raised 2026-12-16 by the maintainer: an assistant reported it could not return a rendered SVG.

## Goal
An assistant using the MCP server can render a diagram to an SVG or PNG and see the picture, without a shell. Nothing is written unless it asks to save. The tool and `chd export` do the same thing, with the same options.

## Why
What exists (2026-12-16):
- `chd export` ([ADR 0124](../../decisions/0124-svg-export-from-a-shared-pure-renderer.md)) writes SVG, draw.io or HTML from the command line. The MCP server has 14 tools and no export; the parity test lists `export` as command-line only, and [`ai-integration.md`](../../architecture/ai-integration.md) says an assistant needs to see the result, which a file-writing tool alone does not give.
- The MCP can write an `.svg`, but only text the assistant composed itself, never a render of a diagram.
- So an assistant without a shell cannot check its own layout by eye or hand over a picture; the person has to run `chd export` or use File → Export.
- A tool can return an image only as PNG, JPEG, GIF or WebP (`INLINE_IMAGE_TYPES`), never SVG, and nothing outside the app turns the SVG into a PNG.

## Decided with the maintainer (2026-12-16)
- **One tool, `export_diagram`.** By default it writes nothing and returns the render in the answer: the SVG, draw.io or HTML as text, a PNG as image content. `save` writes the file next to the diagram instead and answers with its path. Two tools (a reading `preview_diagram`, a writing `export_diagram`) were weighed and dropped as not worth it. The cost: MCP gating is per tool, not per call, so the tool is declared at its write level, a client that asks before a write tool asks before a preview too, and a read-only gateway blocks previews.
- **It acts as `chd export` does**, and `chd export` gains PNG (`--format png`, an output ending in `.png`) so the two stay one implementation ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)). The options are the same: theme, padding, background, legend and its corner, highlights.
- **PNG comes from `@resvg/resvg-wasm`** (MPL-2.0, about 2.5 MB, no native code) with one bundled open-licence font, because it cannot read system fonts: a diagram's own font is drawn in the bundled one in a PNG. SVG comes first, then PNG.
- **The file name is derived** from the diagram's (`name.svg`), never chosen by the assistant (ADR 0138).
- **`save` may replace an earlier export, never a file a person wrote.** An export is regenerated, not edited, so the stale-edit rule ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)) is read as protecting what a person edits: only a file that carries the app's mark is replaced (SVG, HTML and draw.io get a generator mark, PNG a text chunk); any other existing file is refused, and so is an older export without the mark. The `write` level text in `toolLevels.mjs` then says it replaces only an export it recognises by its mark. To confirm with the maintainer when it is built.
- Letting the person turn the write and delete levels off or on when installing the server is a separate epic (0238).

## Open
- Which clients show an image from a tool at all, and what the answer says when they cannot.
- The built-in icons (Tabler) come from the installed app for `chd export`; the standalone `.mcpb` has no app beside it. Until it does, an icon the server cannot find is left out with a warning.
- Size: a large diagram as an image may be too big to be useful, so a PNG is cut down to at most 4096 px on its longest side.
- Where it belongs with 0234 (the layout check and the assistants), which is about the same wish: an assistant that can see what it built.

## Tasks
- [x] Generator marks on the SVG, HTML and draw.io output and a text chunk in the PNG, and a function that says whether a file carries one.
- [x] PNG from the SVG: resvg-wasm, the bundled font, the size cap; `chd export --format png`.
- [x] One render function behind `chd export` and the tool.
- [x] `export_diagram` in the MCP server: level in `toolLevels.mjs`, the folder containment, the name rule, the mark check.
- [x] Take `export` off the command-line-only list in the parity test and say what the tool does.
- [x] Tests: the answer as text and as an image, `save`, an existing export, an existing file of the person's, a diagram that does not parse, the same bytes as `chd export`.
- [x] Rebuild the extension and the CLI bundle (`npm run build:extension`, `npm run build:cli`), `npm run notices`; update `ai-integration.md`, the CLI reference, the file the extension's manifest lists, the skill files and the changelog.

## Notes
- Built as decided. `save` answers with the path and not the picture, to spare the assistant the tokens; ask again without `save` to see it. The PNG is cut to 4096 px on its longest side and says so. The standalone extension finds the built-in icons only when `CHD_ICON_DIR` names them or the app's files sit two folders above the server; otherwise an icon is left out with a warning. Installed icon packs are not offered by the tool (the command line has `--icon-packs`).
- The bundles grew: `resources/cli/export.mjs` and the extension's `server.mjs` hold the renderer's WebAssembly (about 2.5 MB) and two Inter font files (about 340 KB each).
- The SVG renderer is already pure and shared (`src/shared/export/`), so the SVG needs no Electron. A PNG does not come free: the app's PNG export draws the canvas in the renderer.
