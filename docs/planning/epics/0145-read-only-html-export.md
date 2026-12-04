# 0145: Read-only HTML export

## Status
In progress (2026-12-04). First version built and tried in the app. To ship as a full feature (not a beta) once the two decisions below are settled.

## Goal
Export a diagram as one self-contained HTML file that someone without the app opens in a browser and reads: pan and zoom, click or hover an element or an edge for its tags and notes, switch highlights, gates and animation on and off, search. Nothing to install, nothing sent anywhere.

## Why
The SVG export is a picture. A page can be read: the notes, tags and legend are what make these diagrams context-heavy, and they are lost in an image. The model is the HTML export of slides.com, which keeps a presentation's animations and features without the reader having the tool. It is also the way to hand a diagram to a colleague, a wiki or a static site.

## Proposal
A static snapshot of what the app shows when the export is made, like the other exports. The page is a reader of that snapshot, not a second copy of the app.

- **One file.** The drawing, its notes, icons and reference images, and a small fixed script, inside one `.html`. Links are not followed in the first version (neither the links in notes nor an element's link to another diagram): they show as text.
- **Drawn at export, not in the page.** The drawing is the shared SVG renderer (`renderDiagramSvg`) that `chd export` already uses, in the theme the app is showing. The page does not bundle the renderer, so it has no drawing code and no Markdown parser.
- **Toggles are CSS classes on what is already drawn.** Highlights and search work on `data-id` and tag data. Crossing gates are drawn (the renderer has the option) and hidden until switched on. Edge animation (flow and pulse) is dash keyframes with the speed and direction as CSS variables per edge, off under reduced motion. A feature that cannot be a CSS toggle is not in the export.
- **What is hidden stays out.** Elements the current view hides are left out of the file, with their notes, not drawn at opacity 0. The gate layer is the exception: it holds nothing private.
- **Notes become HTML at export,** in Node (the app and the command line), with scripts, event attributes and outside references removed, as the icon cleaner does for SVG. The page holds static markup and no Markdown renderer or cleaner.
- **One implementation, two ways in.** Export from the File menu, and `chd export --format html`, from the same shared code ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).
- **Offline, in the page too.** No network request from the page ([ADR 0113](../../decisions/0113-enforced-offline-behaviour.md)): no CDN, font or image by address; a content security policy that allows only the page's own script (by hash). Nothing in the page is a link, so nothing leaves it. Embedded data escapes `<` and `>`.

## First version
Pan, zoom and fit; click or hover an element or an edge to see its label, tags, notes and links; highlight switches with several groups open at once and a toggle-all per group; the legend; search that dims what does not match; toggles for gates and animation; links shown as text; the theme the app was showing. Not in it: editing, stories and visibility sets, the threat matrix, compare, both themes, switching theme in the page.

## Next, if it earns it
Following links (to bundled diagrams with a way back, and the links in notes), both themes, stories and the presenter, portals, the minimap.

## Decisions for the maintainer
- **What goes in the file.** An export is a publication, and a note or a tag can hold what the diagram's owner would not publish. An export dialog says what is included (notes, tags and metadata, the security matrix) and defaults to what the reader needs; a diagram's security data stays out unless asked for. Where the boundary is drawn is the first thing to settle.
- **How big.** One file with the images as data is simple to send and can reach many megabytes. A folder is lighter and breaks when one file is copied. Proposal: one file, with its size shown in the dialog and a warning above a limit.
- **Which Markdown library** turns notes into HTML in Node, and which cleaner. The `unified` family is installed; the app's `react-markdown` is built on it.
- **Naming.** "Read-only" in the epic title is the page; the idea of a read-only mode in the app was retired.

## Mockup (2026-12-04)
A working page of the Immich context diagram (9 elements, 9 notes, tags) built from the real export, with pan, zoom, click and hover on elements and edges, highlight groups with toggle-all, search and light/dark, run in jsdom without errors. What it showed:
- **The SVG renderer is enough as the base.** Every element and edge carries `data-id`, so selecting, dimming and highlighting need about 300 lines of plain script and no framework. The page was 56 KB, 28 of it the second theme, which is why one theme is exported.
- **A script hash in the content security policy works** for the one inline script.
- **Thin edges need a wider invisible copy** of the line to be clickable.
- **Pointer capture:** capture the pointer only once a drag starts, or the click lands on the pan area instead of the element. jsdom does not show this; test in a real browser.
- **Notes were a toy Markdown subset.** The real export renders them with a vetted library and a cleaner.

## Spike (2026-12-04)
A builder in Node using the shared renderer, the shared animation helpers and a note converter, with a 150-line page script, tried in a real browser on `features.chd` (188 elements, 39 edges) and the Immich context diagram.
- **Size:** `features.chd` is 205 KB (34 KB gzipped), without icons; Immich with 9 notes is 38 KB. Load is 28 ms and a search or a toggle-all over every element takes 1 ms. The page makes no request.
- **Click and hover work** on elements and edges with real mouse events, with the pointer captured only once a drag starts.
- **Gates:** `crossings: true` draws them; hidden by CSS, shown by a class. Works.
- **Animation:** the app's own `edge-flow` keyframes, with the numbers from `flowLoop` and `pulseLoop`, work as a class on the drawing. A flowing solid line needs its dash pattern set by the class, and a pulse is a second stroke, hidden until switched on. It stands still under reduced motion.
- **Highlights are the one thing a plain CSS toggle does not give.** The renderer draws a highlight from how many are on: one recolours the border or the line, two or more put a dot per match above the element. The page therefore needs the highlight ids on each element and about 30 lines to redo that rule; the colours and the width come from the file. Dots on an edge with two or more matches are not done.
- **What the renderer must emit** (additively, behind an option so the SVG export is unchanged): `data-hl` and a search text on elements and edges, a class on the body shape, and the animation classes and variables. The spike added these by patching the string.
- **Notes:** `unified` with `remark-gfm` and `remark-rehype` (raw HTML is dropped), then a 40-line writer that emits only an allowlist of tags and escapes all text. Links and images become text. A hostile note (script, handlers, iframe, style, `javascript:` links, a tracking image, `</script>`) produces none of them. The page copies static `<template>` blocks and never parses a string into markup.
- **Content security policy:** a script added to the page does not run and an outside image is blocked; both are reported as violations.
- **Command line:** the Markdown packages bundle with esbuild and run from the bundle; they add about 360 KB to `resources/cli/export.mjs` (now 439 KB). `unified`, `remark-parse` and `remark-rehype` are installed only as dependencies of `react-markdown`, so they become direct dependencies (and a notices update).
- **Task lists:** the spike's writer dropped the check boxes, so a checked item read as plain text; the real one should write a ticked and an empty box as text.
- **Not tried:** icons (installed packs make the page larger), the dark theme, dots on edges, a diagram with images, and Linux.

## Risks
- **Untrusted content in a file the reader opens from disk.** Notes, labels and icons come from a diagram that may have been written by someone else or by an assistant. Escaping the embedded data, cleaning notes and icons at export, and the content security policy are part of the first version, with tests that a hostile note and icon do nothing.
- **Drift from the app.** A new visual feature shows in the export only when the shared renderer draws it. Keeping the drawing in `src/shared/` keeps the export and the canvas alike.
- **Size and speed** of a large diagram drawn as one SVG in a page; the app draws only the window above a size, and the page has no such trick.

## Related
[Epic 0114, Android diagram viewer](later/0114-android-diagram-viewer.md) is another reader-only view. The SVG export and the command-line export are [epic 0144](../completed-epics.md#0144-svg-export-and-a-command-line-export).

## Tasks
- [x] Design pass and mockup.
- [x] Settled: one theme, the shared renderer, CSS toggles, notes cleaned at export, no bundled renderer, links as text, `unified` for Markdown.
- [x] A spike on the largest example (`features.chd`): the renderer with gates drawn and animation as CSS, the page's size, and the click and hover panel in a real browser.
- [x] Notes as safe HTML at export, and the content security policy; tests that a hostile note does nothing.
- [x] The page script: pan, zoom, select, hover, highlights, search, gate and animation toggles.
- [x] File → Export → HTML page… and `chd export --format html`; docs and the changelog; the features sheet's Notes block as the example.
- [x] Tried in the app by the maintainer: the menu export, a large diagram, the dark theme and portal connections (2026-12-04). Linux and images in notes not tried.
- [x] Dots on a connection with two or more highlight matches (the page reads where from `data-at`, so an unlabelled connection has them too).
- [x] A hostile icon test: a cleaned hostile icon, an image that is not a data URL, and a data URL that tries to leave its attribute.
- [ ] Maintainer: what goes in the file (security data), the size policy, and whether it ships as a beta.
