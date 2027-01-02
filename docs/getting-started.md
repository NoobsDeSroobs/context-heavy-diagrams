# Getting started

A ten-minute tour: open an example, draw a small diagram, hang context on it, link a deeper diagram, and find your way around. "Ctrl" means Cmd on macOS. The full shortcut list is always under **Help → Keyboard shortcuts…**, the terms used in the app are explained under **Help → Glossary…**, and **Ctrl+K** opens a command palette that finds every menu action by name.

First run the app from source; the steps are in the [README](../README.md#try-it).

## 1. Look at an example

**File → Open…** (or drop a file onto the window) and pick [`examples/hello-world/hello-world.chd`](../examples/hello-world/hello-world.chd), the smallest diagram. Then try the [tutorial](../examples/tutorial/tutorial.chd), or the [Immich context diagram](../examples/immich-c4/Context.chd), a C4 drill-down: Ctrl+Shift-click a node that has a link to open the diagram behind it. Each diagram opens in its own window.

Move around by dragging empty canvas (pan) and with the mouse wheel (zoom). **Ctrl+0** fits the whole diagram in view.

## 2. Draw a small diagram

1. **File → New → Diagram** (Ctrl+N).
2. Drag an **entity** from the palette onto the canvas. The palette also has **containers** (boxes that hold other elements), **text** and **free-form lines**. Right-click an entity or container button to create many from a pasted list, or from a pasted table (copied from a spreadsheet, or comma-separated, with a header row): the Name column is the label, Description becomes the note, and every other column becomes a tag. [`examples/paste-a-table/paste-a-table.csv`](../examples/paste-a-table/paste-a-table.csv) is one to try.
3. Double-click the element to edit its label. Enter commits; Shift+Enter starts a new line; Esc cancels.
4. Drag from a connection point on one entity to another to connect them. The edge stays attached and re-routes when either end moves. Drag a selected edge's end to move it to another connection point.
5. Drag an entity into a container to nest it. Dragging the container moves what is inside.
6. **File → Save** (Ctrl+S). The result is a plain `.chd` text file; autosave and crash recovery keep a safety copy while you work.

Selection works as in most editors: click, Shift+click to add, Shift+drag to box-select, Ctrl+A for everything. Alt+drag leaves the original in place and drags a copy. Alt+drag on a connection's label slides the label along its line. Ctrl+Z undoes. Selecting is not undone: Ctrl+Shift+D selects again what was selected before.

## 3. Put the context behind the box

Right-click an element for its menu:

- **Open note** opens a Markdown panel for the element's note. The note is saved next to the diagram as a separate `.md` file, so it diffs and reviews like any other text. What you type is kept as you go, also when you close the panel, and is written to the file when you save the diagram (Save writes the diagram and its notes together). The panel says **Unsaved** beside the note's name until then, and the window title has a dot in front of the file name while anything is unsaved.
- **Add icon** picks from the bundled icons or your own SVG/PNG files.
- **Reference images…** pins pictures to the element. They show in floating windows and never become part of the diagram or its exports.

Tags and other key-value metadata are in the **Metadata** section of the properties panel when an element is selected: type a key and a value to add one. A diagram can also define *required* fields with allowed values, under **View → Diagram settings**. Search (Ctrl+F) understands queries such as `tag:env=prod`, `tag:env==prod` (the whole value) or `has:notes`; a leading `-` excludes, so `-has:notes` finds the elements with no notes yet.

## 4. Link a deeper diagram

Right-click an element and choose **Link to diagram…** to point it at another `.chd` file. Ctrl+Shift-click the element to follow the link; if it has none, the same click offers to create and link a new diagram. Ctrl-click opens the element's note. Links point downward only, so any diagram in a tree can be opened on its own as a root. Hold Ctrl while hovering an element to peek at its note, tags, link and the names of its icons without opening anything.

## 5. See the picture from different angles

- **Highlights and the legend** colour elements by tag value, so one diagram can answer "what is production?" or "where does personal data live?".
- **Search with isolate** dims everything that does not match.
- The side panels (notes, diagnostics, history and the rest) open on the right; drag their left edge to change the width. The minimap in the corner can be hidden with its small button or **View → Minimap**.
- **Layers**, **Diagnostics** (missing files, layout problems such as overlaps and crossing edges, an empty legend, and similar) and **Style Palette** are in the **View** menu.
- **File → Export → draw.io…** writes the diagram as a draw.io (diagrams.net) file, listing what draw.io cannot hold; `chd export --format drawio` does the same from a terminal.
- **File → Export → PNG…** and **SVG…** write an image with an auto-generated legend. The SVG is real vector, so it stays sharp and opens in Inkscape or Illustrator. `chd export <file.chd>` writes the same SVG from a terminal or a CI job (not on macOS), without opening the app (`chd export --help` lists the options).
- **Reviewing changes.** **View → Changes → Changes since last save…** (the saved file against the diagram as it is, unsaved note text included), **View → Changes → Compare with git revision…** and **Review changes** on the "changed outside the app" banner (when an assistant or another tool edited the open file) open a window with the later version drawn on the real canvas: green is added, red removed (a dashed ghost), yellow modified (label, tags, security, what a connection joins), orange a changed link or note, fuchsia restyled (a colour, line style, marker, animation or icon changed), and everything else is dimmed; a moved or resized element is not in the list (the window says how many there are), and ones whose font, text alignment or routing changed can be marked with a paint brush. Hold Ctrl and hover an element or connection to see what changed, step through the list with the arrow keys (N and P), tick changes off, and revert one in the editor window (not in **Review changes**, which shows a file that is not reloaded yet); a revert leaves moves, sizes and fonts as they are. Connections that left with a deleted element are listed under it. If an assistant rewrote the file and every id changed, **Match them up** pairs the elements by name and place (a guess, marked as one). **View → Changes → Compare with a history step…** shows the same between a step of this sitting and the diagram as it is now, note text included, with the same revert. `chd diff <file.chd>` prints the same review in a terminal (`--rev`, `--match`, `--json` and `--exit-code` are in `chd diff --help`).
- **Architecture checks.** In **Diagnostics**, pick a metamodel (hexagonal and data-flow diagram are built in) to see where the diagram breaks that style's rules; click a finding to find the element. `chd check <file.chd> --metamodel hexagonal` does the same in CI and exits non-zero on errors. A diagram needs a `role` tag on its elements and an edge direction set named for what its arrows mean ("Depends On", "Flows To"); [`examples/conformance/`](../examples/conformance) has diagrams that pass and that fail, and **File → New → Diagram metamodel…** starts a metamodel of your own ([the format](metamodel-format.md)).

## 6. Use it with git

`.chd` files are deterministic JSON with a fixed key order, so a small edit gives a small diff. **View → Changes → Changes since last save…** shows what you changed, before you commit. The file format is specified in [file-format.md](file-format.md), so other tools can read or write it.

## 7. Working with an AI assistant

The **AI** menu sets up a folder so an assistant such as Claude can read and edit diagrams safely: copy-paste instructions for a plain chat, a skill and `AGENTS.md` for agents working in a folder, and an MCP server for an app such as Claude Desktop (one click), or any other app that can use MCP servers (the menu copies the settings to paste). Anything an assistant reads is sent to its provider. Treat what it produces as a draft: ask it to tell you what it changed, then review with **View → Changes → Compare with git revision…** or `chd diff`, and expect to tidy the layout yourself. A sample prompt for turning existing text into a diagram is in the [README](../README.md#draft-with-an-assistant-then-review). See [ai-integration.md](architecture/ai-integration.md).

## Where next

- [`examples/`](../examples/README.md) for more diagrams to open and take apart.
- [`docs/architecture/`](architecture/overview.md) for the design principles.
- [`docs/decisions/`](decisions/) for why things work the way they do.
- [`comparison.md`](comparison.md) for how this tool compares with other diagramming tools.
- Something missing or wrong here? Open an issue; see [CONTRIBUTING.md](../CONTRIBUTING.md).
