---
name: chd-diagrams
description: Read, author, and hand-edit .chd files — the JSON-based diagram format used by Context-Heavy Diagrams (chd) (nodes: entities/containers/text/behaviours (stencils: steps, decisions, starts, ends)/freeform lines, edges, metadata/tags, linked drill-down diagrams, icons, security matrices). Use this skill whenever a .chd file is opened, referenced, or needs to be created, parsed, or modified — adding/editing entities or connections, wiring up linked diagrams across files, adding metadata or required-tag templates, fixing broken relative-path references (icons/notes/linked diagrams), reasoning about coordinate systems, laying out/arranging a new diagram (spacing, sizing, color restraint, or archetypes like swimlanes/layered architecture/hub-and-spoke), or answering any question about how the format works. Trigger even when the user just says "this diagram," "the .chd file," or names a specific diagram (e.g. an Azure/infra overview) without spelling out the format — and for any project directory that contains .chd files.
---

# .chd diagram format

A `.chd` file is plain JSON. One file is one diagram. The extension is cosmetic — it's readable/writable with any text tool — and a file can be renamed or moved freely without breaking anything about *itself* (only paths *pointing into* it, or *out of* it, care about location — see Linking below).

This skill covers three jobs: **reading** a `.chd` file correctly, **hand-editing** one without corrupting it, and general **authoring** know-how (linking diagrams together, colocated assets, keeping diffs clean, laying out a diagram so it doesn't look ad hoc).

## Before editing any real file

Run the bundled validator first — it catches the most common ways a `.chd` file breaks, including a real bug class this skill exists because of (see below):

```bash
node scripts/validate_chd.mjs path/to/diagram.chd
```

(Plain Node, no packages. If `node` isn't installed, skip the script but still check ids, parent-before-child ordering and relative paths by hand, as described below.)

It checks JSON validity, id uniqueness, parent-before-child node ordering, dangling `parentId`/`source`/`target` references, and whether every relative path (`data.icons.*.path`, `data.notes`, `data.linkedDiagram`, `data.references`) actually resolves to a file on disk *relative to that `.chd` file's own directory*. Run it again after you edit, and run it over every `.chd` in a project when asked to audit one — broken relative paths are silent at the JSON level and only show up this way.

## The core invariant: relative paths are relative to the referencing file, not the diagram it was copied from

This is the single most common corruption when hand-editing or when a node is copied between diagrams. Every relative path in the format (`data.icons.*.path` for legacy custom icons, `data.notes`, `data.linkedDiagram`, `data.references`) resolves **relative to the `.chd` file that contains it** — never relative to the project root, never relative to wherever the value "looks like" it came from.

Concretely: if `assets/logo.svg` sits next to `diagram.chd`, a node inside `diagram.chd` references it as `"path": "assets/logo.svg"`. If that same node gets copied into a *child* diagram at `diagram/child.chd` (a normal thing to do when splitting a diagram via `linkedDiagram`), the path must become `"path": "../assets/logo.svg"` — copying `"assets/logo.svg"` verbatim now points at a nonexistent `diagram/assets/logo.svg`.

This isn't hypothetical — it's the exact failure mode found in this tool's first real diagram set: a parent diagram at `Project/Overview.chd` correctly referenced `Overview/assets/icon.svg`, but when a node carrying that same path string was copied into a child diagram at `Project/Overview/Sub.chd`, the unchanged path resolved to the nonexistent `Project/Overview/Overview/assets/icon.svg` — every icon and detail-note link on that node silently broke. **Whenever you copy a node (or write one by hand) into a diagram at a different depth than the one you're copying from, recompute every relative path against the new file's own location.** The validator script above catches this class of bug directly.

Missing targets are meant to be recoverable, not fatal — the app shows "not found at `<path>`" and keeps working — so a wrong path won't crash anything, it'll just quietly fail to show the icon/note/link. That's exactly why it's worth checking deliberately instead of trusting that "nothing errored."

## Reading a file: mental model

- Top-level object has `version`, optional `savedWith` (the app version that last saved the file: **leave it untouched, never invent one**), `viewport` (cosmetic camera position, ignore for meaning), optional `metadata`/`requiredTags`/`highlights`/`legend`/`gravityPresets`/`edgeDirectionSets`/`security`, and the two arrays that matter: `nodes` and `edges`.
- **Coordinate systems differ by context** — get this wrong and every position calculation is wrong:
  - A top-level node's `position` is absolute canvas coordinates.
  - A node with `parentId` set has `position` relative to *its parent's own top-left corner*, not the canvas.
  - A `"line"` node's `data.points` are relative to *that line node's own `position`*.
  - An `edge`'s `points` (routing waypoints) are absolute canvas coordinates — a different convention from line-node points despite looking similar. Don't reuse line-point logic for edge-point logic. Because they are absolute, hand-moving a node or a container leaves them behind: when you change `position`, shift the `points` of every edge whose two ends move by that amount too (the `move` operation of `edit_diagram` / `chd edit` and the app do this for you).
- Node `type` determines what's meaningful: `"entity"` has connection points, icons, a link, metadata; `"container"` has connection points and metadata but no icons and no link (it groups: link from an entity inside it); `"text"` has rotation but no connection points/icons; `"line"` has `data.points` and nothing else structural.
- **Absent means default, everywhere** — with one specific, deliberate exception: **always write an edge's `"type": "labeled"` explicitly**, never omit it. Every other field really does follow "absent means default": no `style` object means "current hardcoded look," no `rotation` means `0`, no `connectionPoints` means one centered point per side, no `lock` on a metadata entry means it's a free (non-template) entry — don't treat an absent optional field as an error or as needing to be filled in, and when *writing*, omit a field rather than writing its default value explicitly (keeps diffs meaningful and matches how this app itself writes files). Edge `type` is the one field where that instinct actively hurt — this app's renderer had a real bug (fixed 2026-09-05, see `docs/known-issues.md`) where an edge with a genuinely-absent `type` key silently rendered with no styling, no highlight support, and no custom routing, no error shown anywhere. Fixed now, but a build predating the fix will still hit it — explicit costs nothing.
- `nodes` array order matters structurally, not just cosmetically: **a parent node must appear before its children.** This is a React Flow requirement, not a style preference — build/preserve this ordering in anything you write.
- For the full field-by-field reference (every field, type, and exact meaning across top-level object, Node, Node style, Edge, Edge style, line points, edge points, icon references, metadata, required tags, highlights, legend, gravity presets, edge direction sets, and the security matrix), see [references/field-reference.md](references/field-reference.md). Read it whenever you need an exact field name/type/enum rather than guessing.

## Build with `edit_diagram` or `chd edit`, not by hand

If your client offers the Context-Heavy Diagrams tools (`edit_diagram`, `inspect_diagram`, `room_for_label`, `search_files`), or you can run `chd` (`chd edit` takes the same operations as a JSON list on standard input or `--ops <file>`, and for a file that exists needs `--base <fingerprint>` from `chd hash` or the last answer; `chd ask inspect <file>` and `chd ask room` are the other two), build and change diagrams that way and skip the hand-editing steps below: it keeps ids unique, parents before children, paths relative and the file valid, takes absolute coordinates even inside a container, can set tags, required tags, highlights, the legend, links and notes, and answers with what each step made and what is wrong with the layout so far. Read the short build guide (`chd spec build`, or `get_format_spec` with topic `build`) for the order, the gaps and the recipes; the layout guide has the reasons. Write the JSON by hand (`create_file`, `update_file`, or your own file tools) only for what the operations cannot express. Removing an element (or its note) never deletes the note file: the answer names it as left behind, and `delete_file` (with the fingerprint from `read_file`) or your own shell removes it when it is not needed. Without those tools or the command, follow the steps below.

## Editing a file by hand

1. **Parse, mutate the in-memory structure, re-serialize** — don't do string-level surgery on the JSON text, since key order and indentation both matter for clean diffs (see Determinism below).
2. **Generate new node/edge ids as `<type>-<uuid>`** (e.g. `entity-1a2b3c4d-5e6f-...`) to match this app's own convention, though the format only requires ids be unique within the file — nothing parses structure out of the id string itself.
3. **New node → append after its would-be parent**, respecting the parent-before-child ordering rule above. If it's top-level, position doesn't matter relative to other top-level nodes.
4. **New edge → reference existing node ids** via `source`/`target`. Only set `sourceHandle`/`targetHandle` if you need a *specific* connection point; otherwise omit and let the renderer pick one. A handle must be an id the node has: a side with no stored `connectionPoints` has one point named after the side (`"top"`/`"right"`/`"bottom"`/`"left"`), but once a side has stored points only their ids exist there. An edge naming a missing handle is not drawn, and the validator reports it as an error.
5. **Adding a `linkedDiagram`** (drill-down to a child diagram): decide the child's actual file location first, *then* compute the path relative to the parent's own directory — not the other way around. See the invariant above; this is where that bug is introduced most often.
6. **Metadata/tags**: a plain human-added key is `{ "value": ... }` with no `lock`. Only set `lock` if the diagram's `requiredTags` template governs that key — see [references/field-reference.md](references/field-reference.md#metadata) for the `lockedEditable`/`lockedStatic` distinction before touching a locked entry, since a `lockedStatic` value should track the template's `defaultValue`, not be edited independently.
7. **Check for a stale edit right before writing back** (a standing rule, applies to every way an assistant writes a diagram): note the file's fingerprint when you first read it (`chd hash <file>`, or, when `chd` is not available, just remember what you read and re-read the file to compare), and immediately before saving your edit read it again. If it changed in between — the user saved from the app, another tool or agent wrote to it — do not overwrite: re-read the file and redo your edit on the fresh content. Never write back a snapshot you took earlier.
8. **Geometry pass, once the structure and the edge labels exist** (a new diagram, or a new section of one): read [references/layout-guide.md](references/layout-guide.md) and set the gaps and sizes from it. A gap that suits two plain neighbours is too small for two elements joined by a labeled edge: the gap must grow with the label, so measure it, and do not copy spacing from an example file.
9. **Validate before considering the edit done** — run `scripts/validate_chd.mjs` on the file (and on any other `.chd` file whose relative paths you might have affected, e.g. a parent that links to a child you moved).

### Determinism (why this matters for git-tracked diagrams)

This app writes files with a **fixed key order** (matching the order fields appear in [the field reference](references/field-reference.md)), **2-space indentation**, and a **trailing newline** — so two saves of an unchanged diagram are byte-identical and git diffs only show real changes. When hand-editing, preserve this: don't reformat unrelated parts of the file, don't reorder keys you're not touching, and match 2-space indent for anything you add. It isn't required for the file to still be *readable* by this app (a lenient reader tolerates any valid JSON), but a diagram in a git repo loses most of its diff-review value if a hand edit reformats the whole file.

## Other things worth knowing before authoring

- **Colocated assets**: by convention, a diagram's notes/reference-images/child-diagrams live in a sibling folder named after the diagram file (`my-diagram.chd` → `my-diagram/assets/references/...`, `my-diagram/notes/...`); new icons do not go there but into the installed `Misc icons` pack. This is a convention this app defaults to when *creating* new assets, never a requirement — a `linkedDiagram` can point anywhere on disk, including outside that folder or the project entirely.
- **Links only point downward** (parent → child) — a child diagram never references its own parent. This is what lets any `.chd` file be opened independently as its own root; don't add a back-reference from a child to its parent even if it seems convenient for navigation.
- **Backward compatibility is a standing rule**: an older file missing a newer field (e.g. no `edgeDirectionSets`, no `security`) is completely normal, not corrupt — treat every top-level and per-node/edge field as optional unless the reference marks it required, and never "fix" an old file by adding fields it doesn't have.
- **Highlights and legend are catalogs, not state**: `highlights`/`legend` on the top-level object are the *available* set; whether they're currently toggled on/shown is the app's own in-memory session state and is never written to the file. Don't add an "enabled" field to an entry — it doesn't exist in the format. A legend `line` entry can be marked `forNewEdges` (`set_new_edge_line`): new edges, yours without a `style` included, are then drawn with that line, so an edge means what the legend says from the moment it is made.
- **A tag isn't done once it's declared**: if you add `requiredTags` and populate `metadata` to match, also add a `highlights` entry for every value in use and a `legend` entry explaining the diagram's own conventions (the line/edge style, at minimum) — otherwise the tagging is technically present but invisible/unexplained to whoever opens the file. And don't stop at nodes: an edge carries `metadata` too, and a classification tag like GDPR sensitivity is often more meaningful on the data-in-motion (the edge) than on the shapes it connects. See [references/authoring-guide.md](references/authoring-guide.md#tags-arent-visible-or-useful-until-something-renders-them--set-up-highlights-and-a-legend-in-the-same-pass) for the full reasoning and a real example of getting this wrong.
- **Visibility sets show or hide parts of a diagram; tags say what something is**: use a set (`add_visibility_set`, `add_to_visibility_set`) only for a view a person may want on its own, such as today and proposed, and keep describing the architecture in tags. An element in no set is always shown, and an edge belongs to a set of its own: put the edges in too.
- **A story tells a diagram one step at a time over the sets**: when a person wants to walk someone through a diagram ("first today, then how it is connected, then the fix"), make the sets first, then a story (`add_story`, then `add_story_step {story, name}` once per step, where `name` says in a few words what the step is for (the presenter bar and the Stories panel show it), and `add_story_action {story, step, action: "show" | "hide" | "focus", set}` for what each step does (`focus` moves the presenter's view to the visible elements of the set, so use it when a step reveals something away from the last frame), naming the sets by their names, or `all: true` for all sets, such as "show all sets" to end). A step starts empty; its actions run in order on top of what the steps before it did, and before step 1 every set is hidden and then the start state runs (`add_story_action` with step 0: use it for a set that should show from the beginning); an element in no set is always shown, so put every element in a set. Do not put elements in a story: put them in sets.
- **Tagging elements with the file they came from**: write the path relative to the folder you were given (forward slashes, never absolute); if you use another base, record it once in the diagram's top-level `metadata` (for example `sourceBase`). See [references/authoring-guide.md](references/authoring-guide.md#recording-which-file-an-element-came-from).
- Full authoring detail (edge direction sets, the security matrix, gravity presets, line/edge point curve math, versioning history) lives in [references/field-reference.md](references/field-reference.md); linking/colocation/determinism nuance beyond the summary above lives in [references/authoring-guide.md](references/authoring-guide.md) — read that one when a task involves multi-diagram link graphs, git/LFS considerations, or reconstructing a curve from `points`.
- **Checking a diagram against a metamodel** (hexagonal, data-flow diagram, house rules): run `chd check <file> --metamodel <name-or-file>` (needs `chd`; if it is not available, say so instead of judging by hand) and see [references/conformance.md](references/conformance.md) for what a diagram needs (an edge direction set named for the arrow meaning, `role` tags) and how to report findings. A check only reads; do not change a diagram just to make it pass. The same reference explains how to write a new metamodel when asked (ask the person for the arrow meaning, the roles and the rules; test it with `chd check`).
- **Telling the person what you changed**: after you edit a diagram, run `chd diff <file>` (if `chd` is not available, as `AGENTS.md` says when it is not, use `git diff <file>` and describe the changes yourself; `chd diff` compares the file with git at `HEAD`; `chd diff <old> <new>` compares two files) and use its output to say what you changed: it lists security assessments, links and notes, modified elements, restyled ones (a colour, line style, marker, animation or icon changed), then removed and added ones, and leaves out moves, resizes and font changes. Keep existing ids when you edit: if you rewrite a whole file with new ids, every element reads as removed and added (`chd diff --match` pairs them by name and place, but that is a guess for the reviewer to check, so do not rely on it). The person can see the same review in the app (View → Changes → Compare with git revision…) and revert single changes there. When the person wants the changes to open or share (someone without the app), draw them: `chd diff <file> --format html` for a page, `--format png` or `svg` for a still picture, or `diff_diagrams` with `save` (and `format`) in the Claude Desktop extension. To look at the changes yourself, `chd diff <file> --format png -o <a temporary file>.png` and open it, or `diff_diagrams` with `format: png`. To review a draft before writing it, give `-` for one side (`chd diff <file> -` reads the draft from standard input; notes are not compared for it), or in the Claude Desktop extension give `diff_diagrams` the draft as `new_content`.
- **Laying out a diagram from scratch** (no existing arrangement to follow): see [references/layout-guide.md](references/layout-guide.md) for spacing/sizing conventions (elements joined by an edge need more room than the baseline gap, because the edge label sits between them) and named archetype recipes (layered architecture, hub-and-spoke, pipeline, swimlane, boundary nesting) — advisory starting points; the format enforces none of it, and the validator only warns when an edge label does not fit in the gap between the elements it joins. Includes a general authoring *order*, too, not just spacing values: build structure (shapes/containers) → content (edges with labels, metadata) → geometry pass last, since an edge's label needs real visual clearance a position chosen before the label existed won't have accounted for.

## Minimal worked example

A two-node, one-edge diagram, correctly formatted:

```json
{
  "version": 1,
  "viewport": { "x": 0, "y": 0, "zoom": 1 },
  "nodes": [
    {
      "id": "entity-1",
      "type": "entity",
      "position": { "x": 0, "y": 0 },
      "size": { "width": 120, "height": 80 },
      "data": { "label": "Client" }
    },
    {
      "id": "entity-2",
      "type": "entity",
      "position": { "x": 300, "y": 0 },
      "size": { "width": 120, "height": 80 },
      "data": { "label": "API" }
    }
  ],
  "edges": [
    {
      "id": "xy-edge__entity-1right-entity-2left",
      "type": "labeled",
      "source": "entity-1",
      "target": "entity-2",
      "sourceHandle": "right",
      "targetHandle": "left",
      "label": "requests"
    }
  ]
}
```
