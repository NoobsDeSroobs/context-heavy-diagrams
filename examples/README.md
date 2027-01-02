# Examples

Real, working diagram files. Open any of them with **File → Open** (or drop it onto the window). Each `.chd` is plain JSON (see [`docs/file-format.md`](../docs/file-format.md)); notes sit in a folder beside their diagram, named after it.

Every example also exports to draw.io, from **File → Export → draw.io…** or `chd export <file.chd> -o <file>.drawio`, and to a read-only HTML page with its notes, from **File → Export → HTML page…** or `chd export <file.chd> -o <file>.html` (the features sheet shows the notes best). The page shows and hides visibility sets too: try the [Immich containers](immich-c4/Containers.chd).

## Start here

| Open | What it is |
|---|---|
| [`tutorial/tutorial.chd`](tutorial/tutorial.chd) | A guide that is also a story. Open a second window beside it, press F5 in the guide's window and follow it line by line: boxes and arrows, a note and a tag, many entities at once from a pasted table, highlights and the legend, stories, and links to other diagrams. |
| [`features/features.chd`](features/features.chd) | A reference sheet: twenty-two areas, each with a line on what to try. Entities, containers and text, styles, routing (the step edges have labels that follow them), line styles and markers, bend points, notes on elements and containers with links from one to another, edges that attach by themselves, portals, edge direction sets, icons, the sixteen kinds of behaviour and how an end finishes, label positions, lanes and crossings, required tags and highlights, new edges that follow a legend line, and search. Note text is in the undo history too: type in one of its notes, click the canvas and press Ctrl+Z to see the element flash, then View → Changes → Compare history steps… to see what a step changed. Edit → History… lists the steps and marks the saved ones; removing a link or changing a tag and undoing it flashes the element. |
| [`edge-labels/edge-labels.chd`](edge-labels/edge-labels.chd) | What sits behind an edge label. The diagram's own settings (View, Diagram settings) give its horizontal labels a shrinkwrap round the letters of each line instead of a box, and the labels that follow their edge no background instead of the shrinkwrap. Set them back to the defaults to compare. |
| [`tidy-up/tidy-up.chd`](tidy-up/tidy-up.chd) | A made-up shop drawn on purpose in a mess, with a container inside a container and a locked archive. View → Diagnostics lists what is wrong with its layout; click a row to find it. Select everything (Ctrl+A) and press Ctrl+Shift+L (Edit → Tidy up by connections): each container is laid out from the inside out, the locked archive stays where it is, and one undo puts it all back. After clicking an empty spot, Edit → Reselect (Ctrl+Shift+D) selects it all again. To compare layouts, open Edit → History… and click back and forth between steps; the pin keeps one from being dropped as newer steps come. |
| [`tag-push-pull/tag-push-pull.chd`](tag-push-pull/tag-push-pull.chd) | Moving required tags between a diagram and the diagrams it links to. In View, Diagram settings, Required tags, **Push down** sends "personal data" to Payments and Search and nothing to Archive, whose node holds None; Search's own list is replaced and its one value that no longer fits resets. **Pull up** adds "pci scope" from Payments and the value Search allows that this diagram did not. Both write to the files in `tag-push-pull/`, so work on a copy of the folder. |
| [`hello-world/hello-world.chd`](hello-world/hello-world.chd) | The smallest diagram: two entities and one edge. It is also the oldest file format the app must still open, so it is never regenerated. |
| [`paste-a-table/paste-a-table.csv`](paste-a-table/paste-a-table.csv) | Not a diagram but a table to paste: copy it, right-click the Entity button and paste. A Name, a Description, a Domain and three tag columns, one repeated row that merges, and a description with a comma in it. |

## Immich, drawn at several levels

Drawn from Immich 3.4 (AGPL-3.0), a self-hosted photo app by FUTO. They are our reading of it, not its documentation, and they show names only (see [`docs/licensing.md`](../docs/licensing.md)).

| Open | What it shows |
|---|---|
| [`immich-c4/Context.chd`](immich-c4/Context.chd) | C4 level 1: Immich, the people around it and the systems it reaches, with what it reaches by default and what only if you set it up as a highlight. Immich links down to the containers. |
| [`immich-c4/Containers.chd`](immich-c4/Containers.chd) | C4 level 2: the server, the web and phone apps, the database, the job queue and storage, with tags and highlights as perspectives (by language, by what each holds), notes, a legend and a tour as a story. |
| [`immich-c4/Components.chd`](immich-c4/Components.chd) | C4 level 3: the components of the server, by layer, linked from the server in the containers diagram. The labels of the edges that fan out (the three clients, and the services that run jobs) follow their edges. |
| [`immich-upload-flow/immich-upload-flow.chd`](immich-upload-flow/immich-upload-flow.chd) | What happens when a photo is uploaded: behaviours in four lanes, with a start, steps, decisions and events, three steps that link down to the containers diagram, and a story. Switch on **Mark crossings** to see where an edge crosses a lane. |

## Grayjay

| Open | What it shows |
|---|---|
| [`grayjay-plugin-flow/grayjay-plugin-flow.chd`](grayjay-plugin-flow/grayjay-plugin-flow.chd) | Adding a source (a plugin) to Grayjay: a flow in lanes with the checks that can refuse it, decisions, and a story that walks through it. |

## Other kinds of diagram

Made-up systems, to show kinds of diagram that are not software architecture.

| Open | What it shows |
|---|---|
| [`synthetic-cases/customer-journey.chd`](synthetic-cases/customer-journey.chd) | Edges as a sequence rather than a hierarchy. |
| [`synthetic-cases/motivation-goals.chd`](synthetic-cases/motivation-goals.chd) | A motivation view, with substantial Markdown notes on every node. |
| [`synthetic-cases/star-schema-powerbi.chd`](synthetic-cases/star-schema-powerbi.chd) | A Power BI star schema, using multi-line labels and crow's-foot markers. |

## Reviewing changes

[`review/`](review) has a diagram in two versions, to try the compare window and `chd diff` on: `shop-before.chd` and `shop-after.chd`, a shop architecture before and after an edit (renames, a changed tag, a relabelled connection, recoloured elements, other icons and connections made dotted, solid or animated).

For someone without the app, `chd diff examples/review/shop-before.chd examples/review/shop-after.chd --format html` writes the same review as a page, `shop-after.diff.html`, and `--format png` (or `svg`) as a still picture, `shop-after.diff.png`.

## Architecture checks

[`conformance/`](conformance) has a pair of diagrams for each built-in metamodel, one that follows the style and one that breaks it, to try `chd check` on (see [the metamodel format](../docs/metamodel-format.md)):

| File | Check it with |
|---|---|
| `conformance/hexagonal-ok.chd`, `hexagonal-broken.chd` | `chd check <file> --metamodel hexagonal` |
| `conformance/data-flow-ok.chd`, `data-flow-broken.chd` | `chd check <file> --metamodel data-flow-diagram` |

Each diagram has an edge direction set named after what its arrows mean ("Depends On", "Flows To") and a `role` tag on its elements, which is how a metamodel knows what each element is.
