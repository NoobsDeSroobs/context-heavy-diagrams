# 0145: Read-only HTML export

## Status
In progress, design pass (2026-12-04). First version not started.

## Goal
Export a diagram as one self-contained HTML file that someone without the app opens in a browser and reads the way it is read in the app: pan and zoom, click an element for its tags and notes, switch highlights on and off, search, and later step through a story. Nothing to install, nothing sent anywhere.

## Why
The SVG export is a picture. A page can be read: the notes, tags, legend and links are what make these diagrams context-heavy, and they are lost in an image. The model is the HTML export of slides.com, which keeps a presentation's animations and features without the reader having the tool. It is also the way to hand a diagram to a colleague, a wiki or a static site.

## Proposal
- **One file.** The diagram, its notes, icons and reference images, and a small viewer script, all inside one `.html`. Links are not followed in the first version (neither the links in notes nor an element's link to another diagram): they show as text. Bundling the linked diagrams, with a switcher and a way back, is a later step.
- **Built from what exists.** The drawing is the shared SVG renderer (`renderDiagramSvg`) the app and `chd export` already use, so the page looks like the export and the canvas. The behaviour (highlights, search, isolate, visibility sets, story steps, tag colours) is the pure code in `src/shared/`, bundled with a viewer written without React. It is not the app's React Flow canvas: that is a large bundle and an editor, and this is a reader.
- **One implementation, two ways in.** Export from the File menu, and `chd export --format html`, from the same shared code ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).
- **Offline, in the page too.** No network request from the page ([ADR 0113](../../decisions/0113-enforced-offline-behaviour.md)): no CDN, font or image by address; a content security policy that allows only the page's own script. Nothing in the page is a link, so nothing leaves it.

## First version
Pan, zoom and fit; click an element to see its label, tags, notes (rendered Markdown) and links; the legend and highlight switches; search that dims what does not match; links shown as text; light and dark from the reader's system; edge animation that respects reduced motion. Not in it: editing, the threat matrix, compare, story authoring.

## Next, if it earns it
Following links (to bundled diagrams with a way back, and the links in notes), stories and the presenter (steps, focus, visibility sets), the crossings and portals, the minimap.

## Decisions for the maintainer
- **What goes in the file.** An export is a publication, and a note or a tag can hold what the diagram's owner would not publish. An export dialog says what is included (notes, tags and metadata, the security matrix, hidden elements) and defaults to what the reader needs; a diagram's security data stays out unless asked for. Where the boundary is drawn is the first thing to settle.
- **How big.** One file with the images as data is simple to send and can reach many megabytes. A folder is lighter and breaks when one file is copied. Proposal: one file, with its size shown in the dialog and a warning above a limit.
- **Notes need a Markdown renderer without React.** The app draws notes with `react-markdown`. The page needs the same Markdown turned into safe HTML at export time (or in the page), with scripts, event attributes and outside references removed, as the icon cleaner does for SVG. Which library, and whether the page ships it or the export renders the HTML, is open.
- **Naming.** "Read-only" in the epic title is the page; the idea of a read-only mode in the app was retired.

## Mockup (2026-12-04)
A working page of the Immich context diagram (9 elements, 9 notes, five tags) built from the real export, with pan, zoom, click for tags and notes, highlight switches, search and light/dark, run in jsdom without errors. What it showed:
- **The SVG renderer is enough as the base.** Every element carries `data-id`, so selecting, dimming and highlighting need about 200 lines of plain script and no framework. The page was 52 KB.
- **The theme is baked into the SVG's colours,** so light and dark need two drawings (28 of the 52 KB). The alternative is to bundle the renderer (pure TypeScript) and draw in the page, which also gives live highlights and isolate; the spike measures that bundle.
- **A script hash in the content security policy works** for the one inline script, so the page can allow only that script.
- **Notes were a toy Markdown subset.** The real page needs a vetted renderer and a cleaner, still open.

## Risks
- **Two viewers to keep alike.** The page's behaviour must not drift from the app's. Keeping the logic pure in `src/shared/` and testing the bundle against it is the guard; behaviour that exists only inside React components cannot be reused and would be written again.
- **Untrusted content in a file the reader opens from disk.** Notes, labels and icons come from a diagram that may have been written by someone else or by an assistant. Escaping the data embedded in the page (`</script>`), cleaning notes and icons, and the content security policy are part of the first version, not later.
- **Size and speed** of a large diagram drawn as one SVG in a page; the app draws only the window above a size, and the page has no such trick yet.

## Related
[Epic 0114, Android diagram viewer](later/0114-android-diagram-viewer.md) is another reader-only view and could reuse the viewer bundle. The SVG export and the command-line export are [epic 0144](../completed-epics.md#0144-svg-export-and-a-command-line-export).

## Tasks
- [ ] Settle the decisions above with the maintainer.
- [ ] A spike: one diagram with notes as one page, pan and zoom and the click panel, measured in size and in a large diagram.
- [ ] Notes as safe HTML, and the content security policy; tests that a hostile note and icon do nothing.
- [ ] The viewer's behaviour from `src/shared/`, bundled; tests against the app's pure code.
- [ ] The export dialog and `chd export --format html`; docs and the changelog; an example.
