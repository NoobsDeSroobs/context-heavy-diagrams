# Exports

A diagram can leave the app as SVG, PNG, a draw.io file or an HTML page. `chd export` and the MCP server's `export_diagram` also make the PNG without the app: the SVG drawn by `@resvg/resvg-wasm` with the bundled Inter font (`src/cli/pngRender.ts`), carrying the mark every export has (`src/shared/export/exportMark.ts`). The SVG, draw.io and HTML exports are pure functions of the diagram (`src/shared/export/`): the same laid-out nodes, oriented edges and resolved appearance go in, the same bytes come out, with no DOM, filesystem or clock. The app (File → Export) and `chd export` both call them, the app handing them the diagram as shown and the switches that shape it (`src/renderer/src/export/shown.ts`). How things look, from sizes and colours to where nodes and edges are drawn, is in `src/shared/drawing/`, which the canvas reads too; a test holds the values the CSS also states to it. The SVG layout is also what the layout check judges ([ADR 0124](../decisions/0124-svg-export-from-a-shared-pure-renderer.md)).

## draw.io (`renderDiagramDrawio`)

`.drawio` is mxGraph XML. The app opens the file, so the output can be checked against the real thing. It is a picture of the diagram, not a bridge: edits made in draw.io do not come back, and there is no import.

- **Plain, uncompressed XML, one cell per line,** with one page and no page boundary (`page="0"`), so it diffs in git and every reader of the format opens it. As for the SVG, `chd export` draws the dark theme unless told otherwise (the app draws the theme it shows); a dark drawing sets the page background, a light one does not.
- **No dialog in the app:** a draw.io file has no padding, background or legend to choose. `chd export` takes the format from `--format`, else from an output ending in `.drawio`, and refuses the SVG-only options for it.
- **Connection points stay on the edge,** where draw.io keeps them: its style carries `exitX`, `exitY`, `entryX` and `entryY`, the exact attachment as a fraction of the node's box. An edge that left a custom point leaves the same spot; the node keeps its four default points in draw.io, which has no per-shape list of them.
- **Containers hold their children:** a container is a vertex with `container=1`, a child has it as its parent and a position relative to it. A parent that is missing, or in a cycle, is drawn at its absolute position.
- **Tags travel as data:** an element with tags is an `<object>` whose attributes are the tags (shown in Edit Data), the key made a valid attribute name. Lock state is not carried.
- **Icons are image cells inside the node,** at the slot they have. Built-in icons are written as standalone SVG in the draw.io data-URL form (`data:image/svg+xml,<base64>`: a `;base64` would end the style value); custom icons are passed on from their data URL; one that cannot be read is left out, as in the SVG.
- **Text is left to draw.io.** Labels are HTML cells that wrap on their own, so wrapping can differ a little from the canvas.
- **What is lost or approximated is said.** The function returns `notes`, one line per kind: curved and stepped routes drawn with draw.io's own routing, extra connection points, pulse animation, tag locks, notes, links to other diagrams, reference images, the legend, the threat matrix, highlight chips, and connections or lines that could not be drawn. `chd export` prints them on stderr as `chd: note: ...` and exits 0; the app shows them after the file is written. Nothing is dropped silently.

| This app | draw.io |
|---|---|
| Entity, container, text node | A rounded vertex; `container=1`; `text` style, with `rotation` |
| Free-form line | An edge with no ends, through its points |
| Edge | An edge between two cells, with waypoints and `labelBackgroundColor` for the chip |
| Routing: bezier, Catmull-Rom | `edgeStyle=orthogonalEdgeStyle;curved=1` |
| Routing: straight, step, smooth step | no edge style; `orthogonalEdgeStyle`; with `rounded=1` |
| Label position along the line | The edge label's `x` in -1..1 |
| Arrow and diamond ends, circles, crow's feet | `open`, `block`, `diamond`, `oval`, `ERone` / `ERmany` / `ERoneToMany` / `ERzeroToOne` / `ERzeroToMany` |
| Dashed and dotted, custom dash | `dashed`, `dashPattern` with `fixDash` |
| Flow animation | `flowAnimation=1` |
| Fill, border, opacity, font | `fillColor`, `strokeColor`, `strokeWidth`, `fillOpacity`, `strokeOpacity`, `textOpacity`, `fontSize`, `fontColor`, `fontFamily`, `fontStyle` |
| A single matching highlight, when switched on | The border colour and width, as in the SVG |

A third renderer follows the canvas, so this table is where to look when one changes. A test exports every diagram under `examples/` in both themes and checks the file is balanced, deterministic, free of `NaN`, that every reference resolves, that a container comes before its children, and that no style value would break the style string.

## Diff page (`renderCompareHtml`)

`chd diff --format html` and the MCP server's `diff_diagrams` with `save`: what the app's compare window shows, on one page, without its reverts. The drawing is `renderDiagramSvg` with `compare` set (`compareMarks.ts`: outlines, badges, line colours, the restyle glow, the brush and the dimming of `compare.css`; a test holds the colours to it). The words are the shared review's (`src/shared/compare/`), so the window, the text of `chd diff` and the page say the same. Like the HTML page it has one script, allowed by its hash, and makes no request. The dimming is the Isolate preference's default.

## Diff picture (`renderCompareSvg`)

`chd diff --format svg|png` and `diff_diagrams` with `format`: the same view as one still picture (`compareSvg.ts`). The drawing is the same `renderDiagramSvg` call as the page's, nested in an SVG that adds the window's legend, its notices and its change list. Nothing scrolls, folds or hovers in a picture, so the list names every change and a matched element says so in its row. The list is as tall as the drawing, at least 600 px. Lines under the names are never wrapped, take the room that is left one piece per row at a time (an old note line stays with its new one), and end in "… more not shown"; the list grows rather than leave a name out. The layout is one marked drawing, as the window has, not the two versions side by side: that would be a design only the picture has ([ADR 0201](../decisions/0201-the-app-is-the-reference-for-every-view-of-a-diagram.md)), and each drawing would be half the size. The PNG is the SVG through the same renderer as `chd export`'s. Text is fitted by estimated widths, a little early to allow for the PNG's wider font, as the labels of boxes are in every export (`renderDiagram.ts`).

## HTML page (`renderDiagramHtml`)

One self-contained `.html` that someone without the app opens in a browser to read the diagram: pan, zoom and fit; click or hover an element or a connection for its label, tags and note; highlights with a toggle-all per key; visibility sets shown and hidden; search over labels, tags and notes; switches for gates and edge animation. It is a static snapshot of what the app shows when it is made, in the theme shown, like the other exports (`src/shared/export/html.ts`, called by File → Export → HTML page… and `chd export --format html`).

- **The drawing is the SVG renderer's.** The page holds no drawing code: `renderDiagramSvg` draws it with its `page` option on, which adds `data-hl` (the highlights an element has) and `data-q` (its search text) to elements and connections that are selectable, a class on the body shape, and the flow and pulse animation as classes and variables per connection. Without the option the SVG is unchanged. Gates are drawn and hidden until switched on.
- **Toggles are classes on what is drawn.** Gates, animation and search are CSS. A highlight is the exception: the renderer draws it from how many are on (one recolours the border or line, two or more put dots above the element), so the page redoes that rule from the ids on each element. Visibility sets follow the app's rule ([ADR 0194](decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md)): the page lists each element's and connection's sets and hides what none of the ticked ones shows, a connection also with either end and a gate with its container.
- **Notes are cleaned at export.** Markdown goes through `unified` (`remark-parse`, `remark-gfm`, `remark-rehype`; raw HTML is dropped), then a small writer (`htmlNotes.ts`) that emits only known tags without attributes and escapes all text. Links show as text with their address, images as their alt text, task boxes as ☑ and ☐. A note over 200,000 characters is cut, and one nested deeper than 60 levels is flattened. The page keeps each as a static `<template>` and copies it; its script never parses a string into markup.
- **The page cannot reach out and runs only its own script.** A content security policy of `default-src 'none'; img-src data:; style-src 'unsafe-inline'; script-src 'sha256-…'` (the hash of the one script, `sha256.ts`), so an injected script does not run and an outside image is not loaded ([ADR 0113](decisions/0113-enforced-offline-behaviour.md)). Colours that go into CSS are checked, and nothing in the page is a link.
- **What is read.** Notes come from the files beside the diagram, inside its folder only ([ADR 0115](decisions/0115-paths-stored-in-diagrams-are-untrusted.md)): the app reads them through its own `export:readNotes`, `chd export` through `containedPath`; a note that is outside, over 1 MB or unreadable is left out (`chd export` says so on stderr). Icons are inlined as the SVG export does. What the current view hides is left out of the file, its sets with it, so the page lists only sets it can show.
- **Not in the page:** following links (a linked diagram shows as its file name), stories, the threat matrix, both themes or a theme switch, the legend of the SVG, pulse on portal connections.

The tests check the policy hash, that the script has no way to build markup or reach the network, hostile labels, tags, ids, colours and notes, and that every diagram under `examples/` makes a page.
