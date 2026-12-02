# 0126: Auto-layout of the elements an assistant adds

## Status
Active, started 2026-12-01 as a proof of concept; **kept** by the maintainer on 2026-12-02. Parked since 2026-09-19 because it was not clear it could be done without messing up hand-laid diagrams or becoming very complex. The trial of a local model (Qwen 9B in Jan) rebuilt one diagram five times and still left elements overlapping, edges through boxes and a container with nothing in it: a small model cannot plan coordinates, and a large one spends most of its effort on them. The proof of concept is cheap; **scrap it if it does not work or is too complex, keep it if it does**.

## Goal
Place a set of elements from the connection graph, as layers that follow the edges, so an assistant (or a person, later) does not choose coordinates for a bulk-made diagram.

## Shape
- **One pure function** in `src/shared/layout/`, no state and no I/O: sizes and links in, positions out; the same input always gives the same output. It knows nothing of diagrams, containers or the edit core.
- **One operation, `layout {ids, direction?, gap?}`**, in the edit core, so the command line and the MCP server get it alike ([ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)). It moves only the elements named, which must be siblings (the top level, or the children of one container), and uses the edges between them. Never implicit, never the whole diagram by default, so a hand-laid diagram is not touched.
- Elements keep their sizes. The set stays where it was (its top-left corner is kept). Edges that joined two moved elements lose their bend points (`route_edges` is the next step); an element that is a container takes what is inside it along.

## The function
Layered, Sugiyama-style, kept small: split into connected parts; break cycles by reversing the edge that closes one; give each element the layer after the last element that leads to it; order each layer by the average place of its neighbours, a few sweeps; place layers one after another with a gap, each layer centred on the others. Parts are placed side by side. `direction` is down (default) or right.

Not in the first version: edges that skip layers get no stand-in points when ordering, ports and sides are ignored, no compaction, no containers inside the set laid out themselves.

## Exit test (the proof)
Rebuild the Immich context diagram from the failed trial with the function and compare: no overlap, no edge through an element, in a call or two. And a hand-laid diagram given to it must come out no worse than the layout check says.

## First results (2026-12-01)
`layout` then `route_edges` on the top level of every example, counted with the layout check; the Immich trial diagram is the same seven elements and seven edges the local model made.

- **The Immich trial diagram:** about 40 problems become 2 (a label over an element), in one call.
- **Small and tree-like diagrams** (up to about ten elements): at or below the hand-laid count in 9 of 12.
- **Dense diagrams get worse:** `immich-c4/Components` (14 elements, many edges) goes from 3 problems to 45, nearly all crossings, and `grayjay-plugin-flow` from 0 to 16. Without stand-in points for edges that skip layers the order cannot avoid them. The hand-laid examples are curated, so "no worse" is a high bar; the bar for an assistant is the diagram it makes alone, which was far worse.
- **Labels:** the layer gap is a fixed 100; a long label needs more. Sizing it from the labels is the cheap next step.

## First try in the app (2026-12-01)
Tidy on the whole Immich context example made a mess: the three text notes, which no edge joins, became parts of their own and were strung out along the row (the diagram ended 3,600 px to the right); the edges kept connection points that no longer faced; the direction was always down although the diagram runs left to right; the layer gap was a flat 100 px and the existing order was ignored. Fixed: an element no edge joins stays where it is; the app attaches the edges again; the direction follows the edges (the shortcut), or is chosen (the panel); the boxes keep the order they stand in; the layer gap grows with the labels.

Second and third try (selecting everything on the components diagram did nothing, because a container and its contents were taken as elements at different levels; tidying the containers diagram left every edge on one auto-attached point, so six edges fanned out of one place and ran across their neighbours, and the label gaps were too small for slid labels and end graphics). Now: a selected container goes as one block, an edge to something inside it counts as an edge to the container, a refusal shows why, the edges that moved are put on points of their own by the `route_edges` chooser, and the gap fits each edge's label as the layout check judges it. The Containers example, with its containers and texts taken out, ends with 1 problem (the hand-laid one has 0), covered by a test.

Fourth try: the hand-laid Containers diagram has the identity provider above the server and the libraries below it, in the server's own column; a plain layered layout puts all six externals in the next column. A box with a fan of five or more boxes that connect to nothing else now keeps the first and the last of them beside it, in its own layer (`satellites`, on by default in the function). It is a guess from one diagram: the Context example draws its six externals in one column by hand and would now get two of them above and below, which is the thing to watch.

Assistants: the model judges for itself, in the build guidance, whether to place by hand or to leave out `x` and `y` and call `layout` with `all: true` (a small model, more than about ten elements, or a first attempt that left overlaps); a stronger model may place by hand, or start from `layout` and improve. `x` and `y` are optional on the add operations (both or neither); an element made without them waits at the origin of its level, and the answer of a call that leaves any unplaced says so. `layout` puts the edges it moved on facing points itself, as the app does, so `route_edges` is only for what still crosses. To be measured in the Jan trial (0224) and with Claude: problems left, time and calls, with and without `layout`.

## Containers and locks (2026-12-02)
The maintainer wants Ctrl+A, then tidy, to lay out the whole diagram: containers and nested containers handled, text and lines left as they are, and what is locked, or inside a locked container, never moved. Built as one shared function (`layOutLevel`, `src/shared/layout/nestedLayout.ts`) that the `layout` operation (`nested: true`) and the app's tidy both call:
- A container's contents are laid out first, deepest first, among the elements in it (in the app, among the selected ones); the container grows, never shrinks, to hold them with a margin of 30; then the level the container stands on is laid out with the container as one block of its new size. An edge to something inside a container counts as an edge to the container.
- Locked elements, and everything inside a locked container, stay. A locked element takes part in its level's layout as an anchor: the level is laid out with it and the rest is carried so that the largest locked element the layout reached stands where it is, so a diagram with one locked boundary still has what is around it laid out. The elements laid out are then moved as one block to the nearest place that keeps clear of them, and also of the elements no edge joins (a note, a title, a container nothing reaches), by 20 px; if there is no such place the answer says to check for overlaps. Text and lines are never moved.
- On the examples with their locks taken off and `layout` with `nested: true` run over everything, then `route_edges`: the tutorial goes from 1 problem to 1, the upload flow from 0 to 1, the containers diagram from 0 to 4 (three labels sit on the container's wall: the label is centred on an edge that starts well inside the container, which a wider gap does not cure, only sliding the label along the edge), the grayjay flow from 0 to 7 and the Immich components from 3 to 20 (dense: edges that skip layers cross). With the locks on, the examples do not change at all, as asked.

## Tasks
- [x] Write the function and its tests (`layeredLayout`).
- [x] The `layout` operation, its help text, the answer, tests.
- [x] Try it on the Immich diagram and on the examples; write down what it gets wrong.
- [x] Decide: kept (2026-12-02). Containers, nested containers and locks are in; stand-in points for long edges are not, and a dense diagram still comes out with crossings.
- [ ] Labels that end up on a container's wall after a tidy (slide the label along its edge).
- [x] ADR 0138 amended (2026-12-02): the tool may lay elements out, only when asked; the guidance for assistants and the changelog are done.
- [x] An example that shows it (`examples/tidy-up/tidy-up.chd`, [ADR 0151](../../decisions/0151-every-visible-feature-has-an-example-diagram.md)).
