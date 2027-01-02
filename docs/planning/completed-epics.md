# Completed epics

A one-paragraph record of every epic that is finished (or was retired, superseded or cancelled). The decisions behind them are in [`docs/decisions/`](../decisions/); each entry links the ADRs it produced. The full text of each epic, with its task list and notes, is in git history (it was removed from the tree when this index replaced the `epics/completed/` folder, [ADR 0120](../decisions/0120-completed-epics-collapse-into-an-index.md)).

When an epic is done and confirmed, add an entry here (newest at the bottom) and delete its file; the number is never reused.

### 0001: Bare Electron + React shell

*Done.* A running Electron app with a React + TypeScript renderer, an embedded React Flow canvas (pan/zoom, basic node/edge creation and dragging), and save/load of a single diagram.json to/from disk via IPC.

### 0002: Resize and rotate

*Done.* Two custom node types replace the React Flow default: ShapeNode (resizable, multiple connection points, never rotatable) and TextNode (resizable, rotatable, no connection points).

### 0003: Styling panel

*Done.* A right-side "diagram dock" that shows an item palette when nothing is selected (add a shape/container/text) and switches to a context-sensitive property panel when something is — driving fill, border, font, exact transform, and (for edges) line/marker…

### 0004: Containers

*Done.* Container shapes that group nodes using React Flow's parent/child relationships, so child nodes move together with their container automatically — without becoming a separate "grouping" mechanism that's hard to edit individual elements within. ADR: [0012](../decisions/0012-containers-are-connectable-not-rotatable-deletion-promotes-children-and-the-hierarchy-is-kept-honest.md).

### 0005: Dark / light mode

*Done.* App-wide dark and light themes.

### 0006: Undo / redo

*Done.* Undo/redo over a reasonable number of steps (not unlimited/branching for v1). ADR: [0018](../decisions/0018-undo-redo-explicit-snapshots.md).

### 0007: Icon slots

*Done.* Per-ShapeNode corner icon slots (top-left/top-right/bottom-left/bottom-right), supporting both a built-in icon set and user-uploaded custom icons.

### 0008: Detail sublayer

*Done.* Right-click → "See details" opens a fixed right-side panel with a Markdown editor/preview, backed by a per-node .md file — data on the node, never a second draggable canvas object.

### 0009: Linked-diagram navigation

*Done.* Ctrl/Cmd+click on a node navigates into a linked diagram (a drill-down view), resolved via an explicit relative path stored on the node — see docs/decisions/0005-diagram-identity-and-linking.md for the identity/linking model this builds on. ADRs: [0005](../decisions/0005-diagram-identity-and-linking.md), [0023](../decisions/0023-multi-window-diagram-model.md).

### 0010: SVG/PNG export

*Done.* Export the current diagram to SVG/PNG with a configurable margin, for sharing a view outside this app (e.g. embedding it in Confluence).

### 0011: Alignment and snapping

*Done.* Accurately align shapes vertically/horizontally while dragging, with snapping — requested during epic 0002 design discussion, not part of the original brief. ADR: [0019](../decisions/0019-snap-to-shape-not-grid.md).

### 0012: Editable labels on shapes and edges

*Done.* Double-click a shape, text node, or edge to write/edit a text label directly on it. Raised during epic 0002 design discussion, deliberately kept out of that epic's scope.

### 0013: Configurable connection points

*Done.* Beyond the default 4 fixed connection points per ShapeNode (one per side, centered — built in epic 0002), let users add more.

### 0014: Dragging an edge into empty space creates a shape

*Done.* Dragging a connection from a shape's handle and releasing it over empty canvas (instead of onto another node) offers to create a new shape at the drop point and connects the edge to it.

### 0015: Migrate to single-file diagram format

*Done.* Rework the already-shipped folder-based persistence (epics 0001/0002/0012, iterated on twice already) to match the identity/linking model decided in docs/decisions/0005-diagram-identity-and-linking.md: a diagram is a single… ADR: [0005](../decisions/0005-diagram-identity-and-linking.md).

### 0018: Selection and keyboard shortcuts

*Done.* Standard editor selection/deletion/navigation shortcuts.

### 0020: Autosave / crash recovery and unsaved-changes protection

*Done.* Periodic recovery snapshots so unsaved work survives a crash, plus a proper "save before closing?" prompt. Raised during epic 0008 design discussion, explicitly deferred by the user ("for a later epic though, I feel"). ADR: [0040](../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md).

### 0021: YAML frontmatter for detail files

*Retired.* Parse optional YAML frontmatter in detail .md files for semi-structured fields (integration type, inputs/outputs, technical vs. functional, or whatever ends up useful) — the brief explicitly anticipated this as a deliberately-deferred, zero-migration-cost… ADR: [0022](../decisions/0022-unified-tag-and-metadata-system.md).

### 0023: Custom metadata bucket

*Superseded.* A free-form, arbitrary-JSON metadata dict on nodes, edges, and the diagram itself — separate from the fields the tool already understands and manages (data.label/icons/details/linkedDiagram) — viewable and editable both through the raw .chd file and from the… ADR: [0022](../decisions/0022-unified-tag-and-metadata-system.md).

### 0024: Multi-diagram tabs or windows

*Done.* A way to have more than one diagram open and visible at once — most concretely, a parent and a linked child, without round-tripping through breadcrumb back-navigation to see both. ADR: [0023](../decisions/0023-multi-window-diagram-model.md).

### 0025: Copy / paste

*Done.* Real clipboard copy/paste for nodes (and edges between copied nodes) — Ctrl+C/Ctrl+V/Ctrl+X.

### 0026: Tagging and overlay visualization

*Done.* Tag nodes and edges with freeform labels, then visualize the diagram by tag via a set of user-defined, individually-toggleable highlights — each one a tag + a color. ADRs: [0025](../decisions/0025-highlights-recolour-by-tag-value-the-catalogue-is-saved-and-what-is-on-is-not.md), [0008](../decisions/0008-tool-scope-includes-ea-adjacent-diagrams.md).

### 0027: App branding and licensing

*Superseded.* Replace the default electron-vite scaffold identity (window title, taskbar/dock icon, app name, package.json metadata) with the tool's own, and put real licensing terms in place — right now the project has no LICENSE file and every branding field is still the… ADR: [0011](../decisions/0011-software-license-choice.md).

### 0028: Remaining lint cleanup

*Done.* Fix the last 4 pre-existing ESLint errors left after the easy ones were cleaned up alongside epic 0004 (an unescaped apostrophe, and a genuinely-unnecessary useState+useEffect in IconPicker that's now a plain derived value).

### 0029: Drag-to-add from the item panel

*Done.* Let the item panel (epic 0003's in-diagram dock, default/no-selection content) support dragging a shape/container/text icon directly onto the canvas and dropping it at that exact position — the standard "stencil palette" interaction from tools like…

### 0030: Custom style palettes & default element styles

*Done.* Two related, naturally-sequenced features on top of epic 0003's property panel and pickers:

### 0032: Edge routing style and manual bend points

*Done.* Let an edge be routed differently than today's one hardcoded bezier curve: React Flow's own built-in straight/step/smoothstep path shapes, or a catmull-rom curve (reusing epic 0064's freeform-line math) with manually-placed bend points — a way to steer an…

### 0033: Edge reconnection

*Done.* Grab either end of an existing edge and drag it to a different attachment point, while the other end stays put — so a connection that made sense on one side of a shape (e.g. "left") can be moved to a better-fitting side (e.g. "top") after the diagram gets…

### 0034: Unified tag and metadata system

*Done.* A single metadata mechanism per Shape/Container/Edge — key-value entries that can be freely added by a human, or required by the diagram itself (a curated, always-present, optionally-validated field template), with every entry visible and interpretable both… ADRs: [0022](../decisions/0022-unified-tag-and-metadata-system.md), [0029](../decisions/0029-backward-compatible-loading-is-a-standing-rule.md).

### 0035: Propagate required tags to linked children

*Done.* A "Copy to children" button on the Required Tags panel that pushes the current diagram's requiredTags template down its entire link subtree, so a complex view built from many linked sub-diagrams doesn't need the same required tags redefined by hand in every…

### 0036: Grouped highlights

*Done.* An "Add group" action in the Highlights panel: pick a tag key (e.g. ADR: [0025](../decisions/0025-highlights-recolour-by-tag-value-the-catalogue-is-saved-and-what-is-on-is-not.md).

### 0037: Diagram legend

*Done.* A legend capability: a way to explain what a diagram's colors, edge styles (line style, markers), and icons mean, without relying on the reader already knowing the convention or the diagram author explaining it out of band. ADR: [0033](../decisions/0033-diagram-legend-design.md).

### 0038: Drag file into window to open

*Done.* Drop a .chd file onto an open app window to open it, as an alternative to the existing File → Open dialog. ADRs: [0040](../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md), [0023](../decisions/0023-multi-window-diagram-model.md).

### 0039: Per-side connection point counts

*Done.* Alongside the existing right-click "Add connection point here" (which places one point near the click position), let the user configure a count of connection points per side — e.g. 4 on the right, 2 on the bottom, 1 on the top, 0 on the left — evenly spread…

### 0040: Theme-adaptive color value flip

*Done.* When the app's theme changes, an explicitly-set color (fill, stroke, fontColor on a Node or Edge) should stay recognizably "the same color" but adapt its lightness so it stays legible against the new background — not stay bit-for-bit identical (today's…

### 0041: Reload diagram from disk

*Done.* A "Reload" action for a window's own currently-open diagram — re-read the file from disk and load it into the canvas in place, without closing the window or relaunching the app.

### 0042: Edge label renders behind its own edge line

*Done.* An edge's label should always render visually in front of its own line (and ideally anything else it overlaps), so it stays legible regardless of how the edge is routed or what crosses it.

### 0043: Layer order (z-height) control

*Done.* A way to control the stacking order of canvas objects (which one renders on top when two overlap) — not just a blind "bring to front" action, but real visibility into what's currently stacked where.

### 0044: Larger, more forgiving resize-handle hit targets

*Done.* Make grabbing a shape or container's resize handle easier — without necessarily changing how small/unobtrusive the handle looks, just how forgiving it is to actually click.

### 0045: Edge label position slider

*Done.* A control (the user's own suggestion: a slider) to move an edge's label along the edge's path — default at 0.5 (the midpoint, today's only option), adjustable toward either end when the midpoint placement makes the label hard to read (overlapping another…

### 0046: Edge selection highlight and grab priority

*Done.* Two related asks, both about making it easier to work with edges that converge or overlap at one point: 1.

### 0047: Forced straight segment near edge endpoints

*Done.* Force every edge to travel straight outward from each endpoint for a configurable number of pixels (the user's own suggestion: 5-10px, adjustable in an options/settings menu) before curving toward the other end — rather than curving immediately from the…

### 0048: Left-side tool sidebar

*Cancelled.* A dedicated left-side sidebar for canvas-level tools — extending what's already there (zoom, fit-to-screen, lock-edits) with more, e.g. a toggle for the legend view (epic 0037) once that exists, "and things."

### 0049: Top menu bar (File / Edit / View / Help)

*Done.* Move Open / Save / Save As / Reload and similar actions out of the current single-row toolbar into a conventional desktop-app top menu bar with classic categories — File, Edit, View, Help, etc.

### 0050: Details panel defaults to preview, not edit

*Done.* Opening a node's details panel (epic 0008) should show the rendered Markdown preview first, not the raw editable textarea — matching how the panel is actually used most of the time (reading an existing note), not how it's used the first time it's written.

### 0053: Installable distribution for non-technical users

*Superseded.* Right now, running this app requires installing Node/npm, cloning the repo, and launching it from a terminal (npm install, npm run dev/npm start) — fine for the user as the developer, a hard blocker for anyone non-technical.

### 0054: Move app settings into a real per-OS config location

*Done.* Epic 0047 just added this app's first global setting (edgeStraightSegmentLength), stored via settings.ts in the renderer's localStorage — a reasonable starting point (mirrors theme.ts's existing pattern), but not where a properly installed desktop app… ADRs: [0053](../decisions/0053-os-conventional-settings-storage.md), [0052](../decisions/0052-settings-ownership-tiers.md).

### 0055: Required tags

*Done.* Two coupled improvements to the required-tags panel's per-tag editing: 1. Replace the current allowed-values field — a single comma-separated text input (RequiredTagsPanel.tsx, tag.allowedValues?.join(', ') in, split-on-comma out) — with a real list editor.

### 0057: About/Help menu and app versioning scheme

*Done.* Two coupled pieces: 1. A real versioning scheme for the app itself (not to be confused with the .chd file format's own version field, currently always 1 — see docs/file-format.md.

### 0058: An implicit "None" value for required tags

*Done.* Every required tag should have an implicit "not applicable" value available — the user's own framing: "None should not have to be added to the list of options for it to be there, but it should be there such that the highlights and dropdowns can select and…

### 0060: Threat/risk matrix (security view) — mode-switch, prototype phase done

*Done.* A threat/risk matrix: services or components (whichever granularity, hierarchical the way this app's own diagrams already are) listed along one axis, relevant threats listed along the other. ADRs: [0055](../decisions/0055-security-data-lives-on-diagram-elements.md), [0054](../decisions/0054-progressive-disclosure-for-advanced-features.md).

### 0061: Toolbar polish

*Done.* Two small, related toolbar tweaks, both in the same top-toolbar strip (Canvas.tsx's .toolbar — MenuBar, saved-flash indicator, current-file display, theme toggle, in that order today):

### 0062: Search — find and highlight matching elements

*Done.* A search feature: type a query, and any element that matches "in some way" gets highlighted (the user's own framing — deliberately broad, not scoped to one field).

### 0063: "Isolate" — de-emphasize elements outside a working set

*Done.* Originally framed as a "dim mode" tied to the highlight system.

### 0064: Simple curved freeform line (bezier)

*Done.* A simple curved freeform line as a new top-level item category, distinct from edges (which always connect two node endpoints).

### 0066: Decouple code documentation and ADRs from epic numbering

*Done.* Remove references to epic numbers from in-code documentation (comments) and from ADRs — both should be able to stand on their own, understandable without needing to cross-reference docs/planning/epics/NNNN-.md for context.

### 0067: DiagramContext re-renders the whole diagram on every rapid setting change

*Done.* Make rapid, high-frequency state changes (a native <input type="color"> drag firing many onChange events per second is the reported trigger, but likely any similarly frequent update) not tank frame rate on a large diagram.

### 0068: Privacy/security pass before public release

*Superseded.* A deliberate review of the app's actual privacy/security posture — permissions requested, Electron hardening defaults, network behavior — before the repo (and real installers built from it) go out to people who aren't the author.

### 0070: Public release under a new GitHub identity, as a curated fresh repo

*Superseded.* Publish this project publicly under a new GitHub account, kept separate from the author's existing one. Superseded: the release stays on the existing account and repository. ADR: [0111](../decisions/0111-open-source-release-approach.md).

### 0072: Gravity presets — add a User default tier

*Done.* Gravity presets (epic 0064) already resolve Diagram override (DiagramFile.gravityPresets) → Built-in default (DEFAULT_GRAVITY_PRESETS in lineGravityPresets.ts), but there's no User default in between — no way to set your own preferred preset list… ADRs: [0052](../decisions/0052-settings-ownership-tiers.md).

### 0073: Max connection points per side

*Done.* maxConnectionPointsPerSide (epic 0039) is currently Settings-only — one value, per person, applied everywhere. ADRs: [0052](../decisions/0052-settings-ownership-tiers.md).

### 0074: Multiple named style palettes, with an active-palette selector

*Done.* The style palette (epic 0030) stays Settings-only per ADR 0052 — no diagram-local copy, since a shape's actual color is already captured at the Properties level. ADRs: [0052](../decisions/0052-settings-ownership-tiers.md).

### 0075: Warn when a diagram has edges but no legend entries

*Done.* At minimum, a diagram with any edges should explain what its arrows mean — an empty Legend on a diagram that has connections is easy to forget.

### 0076: Rename "Shape" to "Entity"

*Done.* The user's own framing: a Shape and a Container remain conceptually different things even if every style property is set identically between them — a Container represents grouping/boundary, a Shape represents a standalone entity. "Shape" undersells that… ADRs: [0029](../decisions/0029-backward-compatible-loading-is-a-standing-rule.md), [0082](../decisions/0082-security-data-schema.md), [0054](../decisions/0054-progressive-disclosure-for-advanced-features.md), [0055](../decisions/0055-security-data-lives-on-diagram-elements.md).

### 0078: BPMN as a basis for this app's visual language

*Done.* BPMN as an adopted visual _vocabulary_, for recognisability and pickup — not a grammar, metamodel, or execution model. Full reasoning in ADR 0080. ADRs: [0080](../decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md), [0008](../decisions/0008-tool-scope-includes-ea-adjacent-diagrams.md), [0031](../decisions/0031-icon-annotation-is-a-standing-requirement.md).

### 0079: Security data as a diagram-element property (real persistence)

*Done.* Replace the epic 0060 threat-matrix prototype's hardcoded, in-memory-only data (threatMatrixTestData.ts, threatMatrixScale.ts, component-state calc modes) with real data that lives on the diagram's own Shape nodes and persists through .chd save/reload, so the… ADRs: [0082](../decisions/0082-security-data-schema.md), [0055](../decisions/0055-security-data-lives-on-diagram-elements.md).

### 0080: Mode-aware top menu bar

*Done.* The top menu bar (MenuBar/Canvas.tsx's menus array, epic 0049) currently shows the same File/Edit/View/Help regardless of which persona (Diagram / Security Matrix) is active.

### 0081: Recursive matrix population and automation

*Done.* Stop requiring every service/column in the matrix to be manually typed, and every level of a diagram hierarchy to be manually re-assessed. ADRs: [0082](../decisions/0082-security-data-schema.md).

### 0082: Select all elements of a type

*Done.* Let the user select every element of a given type (e.g. "all edges") in one action, so a bulk style/property change can be applied to all of them at once via the existing property panel — instead of shift-clicking each one individually.

### 0083: Align/distribute selected elements

*Done.* An Edit-menu action to arrange every selected element into an evenly-spaced column or row in one click, instead of manually dragging each one into position.

### 0084: Multi-connection-line + reverse edge direction

*Done.* Two separate, small edge-drawing conveniences the user asked for back to back in the same session: 1.

### 0085: Drag-select mode as a Setting

*Done.* Let the user choose between React Flow's two built-in drag-to-select behaviors — an element must be entirely inside the drag box (today's only prior behavior), or merely touching it is enough — instead of only ever getting the former.

### 0086: Minor UI improvements

*Done.* Grab-bag epic for small, low-effort UI/UX improvements that come up during regular use — each individually too small to justify its own epic, collected here and picked off as convenient.

### 0087: Detail file naming reflects label, not type

*Done.* Detail files (epic 0008) were named <node-id>.md — effectively <type>-<uuid>.md (e.g. shape-3f9a1b2c-....md) — which made it very hard to tell which file on disk belonged to which element in the diagram.

### 0089: Flippable edge direction — data flow vs. invoker/trigger direction

*Done.* Sometimes an edge's arrow should show the direction data actually flows; sometimes it should show who authenticates/triggers the interaction (often the opposite direction — a client polling a server is data flowing server→client but triggered client→server).

### 0090: Reference images attached to shapes

*Done.* Let the user attach one or more images to a shape as reference material — a screenshot, a logo, a diagram fragment, a photo of a whiteboard — viewable in a floating, closable panel while working, never rendered on the canvas or included in exports. ADRs: [0052](../decisions/0052-settings-ownership-tiers.md).

### 0091: Remember last opened path, recent diagrams under File

*Done.* Two related file-opening conveniences, requested together: 1. ADR: [0052](../decisions/0052-settings-ownership-tiers.md).

### 0092: Epic subfolders

*Done.* An x-prefix filename convention for completed epics was never rolled out. The user decided (2026-08-30) to use a docs/planning/epics/completed/ subfolder instead.

### 0093: Drill-down search across linked diagrams

*Done.* Extend epic 0062's search to reach into linked child diagrams (epic 0009's linked-diagram navigation), not just the currently-open one — useful when a diagram tree is large or not well-maintained enough for the user to already know where something lives.

### 0094: Search by icon

*Done.* Extend epic 0062's search to match on icon identity, not just label/id/tag/details.

### 0095: Recent diagrams under File

*Done.* A submenu (or flyout list) of recently opened diagrams under File, letting the user reopen one without a picker round-trip — standard desktop-app convention.

### 0096: Consolidate diagram-level Configuration panels into DiagramConfigPanel

*Done.* Epic 0073 built a new DiagramConfigPanel (src/renderer/src/components/DiagramConfigPanel.tsx) as the first home for a pure diagram-level Configuration value with no existing panel to live in. ADRs: [0052](../decisions/0052-settings-ownership-tiers.md).

### 0099: Search / isolate by reference presence

*Done.* Make "has one or more reference images" (epic 0090) a matchable facet in the search overlay (epic 0062), combinable with the existing free-text / tag matching — the user's illustrative example: hasPicture = true & tag=GDPR.PII.

### 0100: Rename "Configuration" → "Diagram settings" and "Settings" → "Preferences"

*Done.* The three ownership tiers (ADR 0052, glossary) are Properties (per-element) / Configuration (per-diagram) / Settings (per-app). ADR: [0052](../decisions/0052-settings-ownership-tiers.md).

### 0101: React Flow render performance, round 2

*Done.* Make ordinary interactions on a large diagram (the 82-node/84-edge Meridian Rail landscape) stop being laggy — picking a colour, selecting shapes, marquee-select, hovering edges.

### 0102: Multi-line element labels

*Done.* Let a shape / container / text-node / edge label hold more than one line — Shift+Enter inserts a newline, Enter still commits.

### 0103: Container hierarchy integrity and visibility

*Done.* Fix the class of bugs where a container's parent/child (parentId) data drifts out of sync with what the user sees, and make those relationships visible in the Layers panel so they can be spotted and understood instead of only surfacing as mystery misbehaviour. ADR: [0012](../decisions/0012-containers-are-connectable-not-rotatable-deletion-promotes-children-and-the-hierarchy-is-kept-honest.md).

### 0106: Per-set edge style (e.g. "Trigger direction" always dashed)

*Done.* Let each edge direction set carry its own default line/marker style, not just its own direction — so a diagram can draw its "Data flow" edges solid black and its "Trigger direction" edges dashed blue without hand-styling every edge.

### 0108: Diagnostics — list missing referenced files

*Done.* A "Missing files" section in the Diagnostics panel listing every diagram element that references a file on disk which no longer resolves — a linked diagram, a custom icon, a reference image, a details .md, or a legend entry's custom icon.

### 0113: Reverse direction on an edge selection

*Done.* Let the user flip the direction of several edges at once: select a group of edges (by any existing means), then reverse all of them in one action — instead of right-clicking "Reverse direction" on each edge in turn.

### 0115: File/app version compatibility and data-loss safety

*Superseded.* When a .chd file and the app opening it are version-mismatched badly enough that a correct round-trip can't be guaranteed, the user must: 1. be told clearly and specifically (not a generic parse error), 2. be told which app version to download, and 3. never… ADRs: [0029](../decisions/0029-backward-compatible-loading-is-a-standing-rule.md), [0086](../decisions/0086-fail-safe-default-resolution.md).

### 0118: Create multiple shapes/containers from a pasted text list

*Done.* Right-click the Shape or Container button in the "Add to diagram" dock palette to open a small text window; paste or type a list of lines, and each non-blank line becomes the label of one new shape (or container) — a fast path for adding several named…

### 0119: Details peek card while holding Ctrl/Cmd over an element

*Done.* Let the canvas act as a browsing surface for the context already captured in Details/tags/links: hold Ctrl (Cmd on Mac) while hovering an element and a small read-only card appears next to it showing what's behind it — without right-click → "See details", and…

### 0120: Help → Keyboard shortcuts & gestures page

*Done.* A page under the Help menu listing every hotkey and mouse gesture the app supports, with a one-line description each, shown with the right modifier for the OS (Ctrl on Windows/Linux, Cmd on Mac).

### 0121: Copy style / "format painter" apply mode

*Done.* Style one shape, edge, or container the way you want, then apply that style by clicking other elements of the same type, instead of re-setting fill / stroke / thickness / font on each one through the property panel.

### 0127: Command palette

*Done.* A keyboard-invoked, searchable launcher for app actions (type "export png", "open diagnostics" → Enter). It is a different thing from the Help → shortcuts page (a static reference), but both read the same command registry.

### 0128: External change detection and save-conflict warning

*Done.* Never silently clobber, or silently miss, a change made outside the app — without the app trying to be a merge tool. ADRs: [0040](../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md).

### 0129: Unified multi-file save and change tracking

*Done.* The user's hunch: saving is a set of parallel, type-specific functions (save_diagram(), save_details(), …) each with its own change-checking, when it should be one flow — find every file with unsaved changes, check each against disk in one place, save each —… ADRs: [0040](../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md).

### 0131: Multi-select resize scales every selected node

*Done.* With several nodes selected, dragging any one node's resize handle resizes all of them by the same percentage, each in place — no reflow of the layout.

### 0132: Modifier+drag duplicates the dragged selection

*Done.* Holding a modifier while dragging a node (or the selection) leaves the original untouched and drags a fresh copy, like Figma/draw.io.

### 0135: Remove the placeholder anchor node

*Done.* Remove the anchor placeholder node as a user-facing feature. ADRs: [0029](../decisions/0029-backward-compatible-loading-is-a-standing-rule.md).

### 0136: Associate .chd files with the app (double-click to open)

*Done.* After installing, double-clicking a .chd file in the file manager opens it in this app — in a new window if the app is already running — and .chd files show a recognisable icon.

### 0140: Pick a legend line from an edge

*Done.* In the Legend panel, "Line" waits for a click on an edge and copies its line style, markers and colour into the new entry (Esc cancels; the preset picker remains as a fallback).

### 0142: Clear the open Dependabot alerts in the build tooling

*Done.* The open alerts (`node-forge`, `tmp`, `sprintf-js`, and a `vite` advisory) were all in development tooling and none of those packages ships in the app or the extension bundle; the only change made was `vite` 7.3.6 to 7.3.7 within its existing range. The remaining alerts later disappeared from the repository, which the maintainer confirmed on 2026-10-21. No ADR: nothing was decided beyond the lockfile bump.

### 0133: AI onboarding

*Done.* A person who has just installed the app can work with an AI assistant on their diagrams without hand-feeding it a spec, a skill or an MCP server: a top-level AI menu, copy-paste instructions, "Enable AI assistance in a folder…" (the bundled skill plus `AGENTS.md`), the `chd` command line (`spec`, `validate`, `hash`), and a Claude Desktop extension, all behind one stale-edit rule. ADRs: [0103](../decisions/0103-ai-menu-and-feature-preference.md), [0106](../decisions/0106-chd-command-line-tool.md), [0109](../decisions/0109-stale-edit-check-for-every-ai-write-path.md), [0110](../decisions/0110-claude-desktop-extension.md). Closed with these left open: the folder setup run from a packaged build, the extension on macOS, `chd` on the PATH (and Linux launcher checks: `readlink -f`, the exec bit, deb/AppImage/snap layouts), a real-console check of `chd` output on Windows, and refreshing a folder's copy of the skill after an app upgrade (today: re-run the menu item).

### 0137: Open-source release

*Done.* v0.2.1 (2026-10-19) is the first open-source release: the repository is public with its history and docs, no installers are published, and early adopters build from source. It brought the licence and notices, the CLA and AI-use disclosure, the offline and sandbox hardening, the file/app version warning, CI and Dependabot, the product name and the icon, and folded in five earlier epics (0027, 0053, 0068, 0070, 0115). ADRs: [0111](../decisions/0111-open-source-release-approach.md), [0112](../decisions/0112-electron-hardening-sandbox-and-navigation.md), [0113](../decisions/0113-enforced-offline-behaviour.md), [0115](../decisions/0115-paths-stored-in-diagrams-are-untrusted.md), [0118](../decisions/0118-saved-with-version-marker.md), [0120](../decisions/0120-completed-epics-collapse-into-an-index.md). Closed with these left open: SPDX headers in the source files (optional), a social preview image, the Linux build and smoke test (file association, `chd`, Alt+drag duplicate, AppImage/deb; open to contributors, and the README states the status), and macOS, which stays unverified.

### 0141: How this tool compares with other diagramming tools

*Done.* [`docs/comparison.md`](../comparison.md) compares this tool with general editors, diagram-as-code tools, software architecture models, enterprise architecture platforms, journey and process tools, notes and whiteboards, and the ways a diagram reaches a wiki, checked against each tool's own documentation on 2026-10-20 and linked from the README and the getting-started guide. The gaps it lists became their own epics (SVG and command-line export, imports and exports, an ArchiMate kit). Left open: Sparx, whose site refused automated reads. The page is kept current as features land (the SVG export, 2026-10-21).

### 0143: Package the code by feature

*Done* (confirmed 2026-10-21). Code is grouped by feature inside the electron-vite folders, with the same folder name in `main`, `renderer/src` and `shared`; `shared/diagram.ts` is split into per-feature `schema.ts` files; lint rules keep `shared/` pure and the renderer out of `main/`. No behaviour or file-format change. ADR: [0125](../decisions/0125-code-packaged-by-feature-inside-the-process-folders.md). Follow-ups: 0151 (style types), 0152 (split the large files).

### 0152: Split the large files (helpers, CSS, property panel)

*Done* (confirmed 2026-10-22). The module-level helpers of `Canvas.tsx` moved to feature modules (6,914 to 6,096 lines, three with tests), `main.css` (4,160 lines) became 34 stylesheets beside their features, and `PropertyPanel.tsx` (949 lines) was split into one file per component. All moves are verbatim; the built CSS has the same rules. Design: [ADR 0126](../decisions/0126-code-is-organised-by-feature-and-what-features-share-is-explicit.md) (for the follow-up hooks). Follow-ups: 0153 to 0156.

### 0153: Hook and component tests

*Done* (confirmed 2026-10-23). Vitest with jsdom and Testing Library for the renderer, next to the existing `node --test` suite (`npm test` runs both, CI too). Tests for the helper modules `node --test` could not load (`nodeFields`, `hierarchy`, `screenGeometry`, `endpointPosition`, `noteShadows`, the `toDiagramFile` / `fromDiagramFile` round trip over a diagram using every feature and over every example), and a harness that renders the real `Canvas` with a fake preload bridge, with tests for closing with and without changes, add, undo and redo, delete, save and search. They checked every step of 0154. Not covered: dragging a connection between two handles and anything that depends on layout or CSS, which is for 0155. Found on the way: opening a diagram that the load had to repair did not count as a change, so closing it asked to save; every repair at load now counts. ADRs: [0040](../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md). Follow-up: 0154.

### 0154: Canvas feature hooks

*Done* (confirmed 2026-10-23). `Canvas.tsx` went from 6,103 to 3,739 lines. Each feature is now a hook in its own feature folder that owns its state and gets what it needs from the canvas through one `CanvasApi` object: undo/redo, dirty state, search, references, copy style, legend line pick, legend, highlights, diagnostics, edge direction sets, threat matrix data, the dock panels, the window lifecycle (initial load, recovery, autosave, close prompt, drop), saving, the File commands, external-change detection, link navigation, the menus and image export. All moves are verbatim and the tests from 0153 ran after each one; the maintainer smoke-tested after each batch. Kept in `Canvas.tsx` on purpose: `loadDiagramIntoCanvas` (the one place that sets every piece of canvas state) and the graph-editing core (connect, reconnect, drag, container attachment, node creation); splitting those is open if it is ever needed. Design: [ADR 0126](../decisions/0126-code-is-organised-by-feature-and-what-features-share-is-explicit.md). Found on the way: copy style and the arrowhead looked broken in a long dev session after hot reloads and were fine after a clean restart (known-issues), and PNG export cropped edges that run past the outermost node (fixed).

### 0150: Review changes between two versions of a diagram

*Done* (confirmed 2026-10-27; released in v0.3.0). A compare window draws the later version on the real canvas, read-only, with added, removed, link-or-note-changed and modified elements coloured and badged and the rest dimmed, hover details with old and new values, a list to step through (security first) with session ticks, and a revert per change that the editor window makes as an undoable edit. The earlier version is this window's own copy (the "changed outside the app" banner, **View → Changes → Review changes on disk**) or a git revision. The changes panel gained Reset, Remove and Restore. Ids replaced by an assistant's rewrite can be matched on request. `chd diff` prints the same review for a terminal and CI. Left out on purpose: tracking moves and resizes, the conformance findings a change introduces, an image diff. ADRs: [0132](../decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md). Leftovers, not verified: a real AI edit followed through the whole flow (every live run used scratch copies); Linux and macOS (the git reader and the `PATH` of an app started from a dock, `chd diff` from an installed build, the second preload in a packaged build); many notes changed at once (one `git show` each, six in parallel); a removed container whose children survive; id matching where many elements share a name and type; reverting while the editor has unsaved edits. The icon's 16 to 32 px frames have little margin around the raven's head; a small-size variant from the artist is a possible follow-up.

### 0117: "Changes since last save" overview

*Done* (merged; the compare window of 0150 builds on it). An on-demand view of what changed in the open diagram against the last saved file, usable without saving. The hand test in the running app was never recorded here.

### 0138: Architecture conformance checks

*Done* (merged; released in v0.3.0). A diagram is checked against a profile, a rules file that declares what an arrow means, shown in a Conformance section of Diagnostics and run from `chd check <file> --profile <file-or-built-in-name>`. Version one covers hexagonal (`dependsOn`) and the data-flow diagram (`flowsTo`); rule kinds are forbidden edge, required edge, containment, must-have-property and a maximum element count. Profiles are never stored in a diagram. ADR: [0131](../decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md); format: [metamodel-format.md](../metamodel-format.md). Parked: C4 and levels, layered and cycle rules, waivers, linked-diagram scope. Leftovers, not verified: `chd check` from an installed build, Linux and macOS, and the New profile save dialog by hand.

### 0139: A diagram-wide default font, and which fonts are available

*Done* (merged; released in v0.3.0). One default font per diagram, stored in the file, with a personal default in Preferences behind it, and the fonts installed on the computer offered first in the font lists; picked fonts are stored as a stack. A bundled curated set was left out on purpose. Leftovers: the installed-font list on Linux and macOS, and an optional Diagnostics warning for a font that is not available on the machine.
### 0144: SVG export and a command-line export

*Done* (the app's export live-tested on Windows in the dev and an installed build, 2026-10-21; released in v0.3.0). **File → Export as SVG…** writes the diagram as an SVG, and `chd export` writes the same SVG from a `.chd` file without opening the app, so images in wikis and READMEs can be regenerated in CI. Both use one pure renderer in `src/shared`. ADR: [0124](../decisions/0124-svg-export-from-a-shared-pure-renderer.md); PNG export in the app is. Leftovers, not verified: `chd export` from an installed build (the launcher; its built-in icons come from `app.asar`), Linux and macOS (the save dialog and the command), `chd export` to PNG (a WASM rasteriser) and a PDF export.

### 0166: The MCP server and the command line share their checks

*Done* (merged; released in v0.6.0). Every check lives once in shared code and is reachable from `chd`; the Claude Desktop extension has `check_diagram`, `diff_diagrams` (also against a git revision) and `validate_metamodel`, a draft can be checked as text or on standard input, and a parity test runs both front doors over the same diagrams and fails if they disagree. The conformance profile became a diagram metamodel (`.chdmeta`). ADRs: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md), [0142](../decisions/0142-the-extension-may-run-git-show-to-read-an-earlier-version.md), [0131](../decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md). Leftover: the `chd mcp` launch command, in [0159](#0159-an-ai-menu-that-serves-more-than-claude).

### 0162: Minimum distance between connected elements

*Done* (merged; released in v0.6.0). Two elements joined by an edge keep a gap that grows with the label: the layout guide, the validator warning (`chd validate`, `validate_diagram`), a Layout section in Diagnostics, and the loosened gallery diagrams all follow one measurement of the label. ADRs: [0147](../decisions/0147-one-implementation-of-every-check-for-the-app-the-cli-and-the-mcp-server.md). Leftovers, not verified: Linux is not eye-checked, the loosened gallery wants an eye-check in the app, and the capitals and monospace widths warn slightly early (the export's width estimate errs wide). Follow-up:.

### 0165: An editing tool for assistants

*Done* (merged; released in v0.7.0). An assistant builds a diagram by doing what a person does, one operation at a time, and each operation answers with what it made: entities, containers, text, lines, connections and connection points, styles, nesting, edge routing points, tags, required tags, highlights, the legend, links to existing or new drill-down diagrams (nested in a folder named after the parent), notes, and removal. The core is pure shared code; the Claude Desktop extension runs it on a file as `edit_diagram` with `inspect_diagram` and `room_for_label`, and the command line as `chd edit` and `chd ask`, with a parity test that requires the same answers and the same bytes. The extension also searches file text without a shell (`search_files`) and lists and reads large folders in pages and by line. Tried twice on the Immich repository (second run 238k tokens of context against 285k). ADRs: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md). Left out: icons and the security matrix as operations (until there is a need). Follow-ups: [0177](#0177-fewer-tokens-for-an-assistant-that-builds-diagrams-with-the-tools), [0178](#0178-reading-large-repositories-through-the-extension), [0179](epics/later/0179-align-a-connection-point-with-another-element.md), [0180](#0180-a-transparent-highlight-for-na), [0181](#0181-second-round-of-assistant-tooling-feedback).

### 0158: Notes: the name for the Markdown files behind an element

*Done* (merged; released in v0.5.0). "Notes" is the one word from the file on disk to the interface: stored as `data.notes` (`data.details` is still read), new notes go in a `notes/` folder, and an older note is moved there on the next save. Leftover, not verified: the live check of the rename in the app was never recorded.

### 0160: README and documentation changes from outside feedback

*Done* (merged; released in v0.5.0). The README leads with plain boxes and arrows and the opt-in features, makes tag perspectives a headline, presents AI work as draft then review with a sample prompt, states why layout is manual, and carries a short factual list for regulated settings; each claim was checked against the software. Leftover: the website wording, as the repository holds no website.

### 0164: Tooling fixes from the first assistant trial runs

*Done* (merged; released in v0.5.0). The validator checks edge handles and warns on legacy names; the extension names the folder it serves and `get_format_spec all` returns the core rules and an index; the guidance covers provenance paths, what to do without `chd`, and writing a diagram metamodel. Leftover: the trial's missing command-line note could not be traced for certain (a run from source is the likely cause). ADR: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md).

### 0171: Animated edges

*Done* (merged; released in v0.5.0, the reduced-motion fix in v0.5.1). An edge can be animated (`flow` or `pulse`) with speed, direction, pulse distance and dash length and gap; the copy-style brush carries it, a legend line can move, and exports show it still. **View → Animate edges** (Ctrl+Shift+A) and the preference follow the system, always on or always off. Leftovers, not verified: the eye-checks (the pulse dot on step and curved routing, a selected edge, a dotted line, switching the direction set, light and dark theme, the flow loop's seam) and a measurement of a diagram with many animated edges.

### 0022: Example diagram gallery

*Superseded* (closed 2026-11-07). Six of the ten planned entries were built under `examples/gallery/` (the landscape and its layered form, the C4 chain, the security roll-up, the customer journey, the motivation view, the Power BI star schema) and they stay. The rest of the planned list (compliance overlays as separate files, a capability heatmap, further disciplines) is not pursued as a programme. In its place a standing rule: every feature people see has an example. ADR: [0151](../decisions/0151-every-visible-feature-has-an-example-diagram.md).

### 0110: AI-assisted diagram reformat

*Superseded* (closed 2026-11-07). A way to tidy the layout of a diagram an assistant drew roughly. The layout guidance in the bundled skill, the layout checks in `chd edit` and `room_for_label`, and the operations that place elements deliberately mean an assistant builds the layout right the first time. A tidy-up action that moves things after the fact remains the parked auto-layout idea in epic 0126. ADRs: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md).

### 0019: Installable vendor icon packs

*Superseded* (closed 2026-11-07). It waited on the vendors' redistribution terms. Packs the person installs from their own files need no such answer, so the work continues as epic 0183.

### 0098: Configurable asset subfolder paths

*Retired* (closed 2026-11-07). Making the `assets/`, `assets/references/` and `details/` folders settable. With icon packs moving out of the diagram's folder, what is left belongs to one diagram and no need for it has shown up; it can be raised again if one does.

### 0104: Central custom-icon library

*Superseded* (closed 2026-11-07). One shared place for custom icons instead of a copy in each diagram's `assets/` folder, with a fallback for a machine that lacks the library. Taken over by epic 0183, with the library as installable packs kept beside the saved preferences.

### 0172: Drag to adjust number fields

*Done* (merged; in the next release, 0.8.0). Dragging the label of a number or slider field changes its value: one step per pixel, Shift for fine and Ctrl for coarse, the cursor hidden by pointer lock so a long drag does not run out of screen, one undo step per drag, and a mixed selection set to the one value. It applies to every `NumberField` and `SliderField` and to the Isolate opacity preference. Left out: the zoom limits, the connection-point maximum in Diagram settings and the gravity preset values, which are bare inputs outside `NumberField`.

### 0173: Style changes in the change review

*Done* (merged; in the next release, 0.8.0). A look that carries meaning (fill, border colour, width and opacity, line style, markers, an edge's colour, width and animation, icons) is now a change in a review, as a Restyled class with its own colour, badge, count and heading in `chd diff`, told with the old and new value. Font, text alignment, label position and routing keep the paint-brush marker only. The changes list shows every changed line, with a chip beside each colour. An example pair is in `examples/review/`. ADR: [0132](../decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md).

### 0175: A command-line reference sheet with examples

*Done* (merged; in the next release, 0.8.0). [docs/cli-reference.md](../cli-reference.md) lists every `chd` command with its options, exit codes and worked examples, including the pipe forms (a draft on standard input, a version out of git) and a pipeline step that fails on exit code 1. A test reads the help text of each command and fails when a command, an option or an edit operation is missing from the sheet. `chd help edit` now lists the edit operations. It is linked from the README and from `chd --help`. ADR: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md). Left open: a link from Help in the app (with the menu review) and a check of the Windows notes (PowerShell 5.1 re-encoding, the launcher path) on a machine with the installed app.

### 0185: Show unsaved changes

*Done* (in the next release, 0.8.0). The window title reads `<file name> — Context-Heavy Diagrams` with a dot in front while the diagram or one of its notes is not on disk, and the Notes panel says Unsaved or Saved beside the note's name. Two states, not three: an edit is kept in memory at once and reaches the file when the diagram is saved.

### 0182: Icon names in the Ctrl-hover card

*Done* (in the next release, 0.8.0). Holding Ctrl (Cmd on a Mac) over an element names its icons, one per corner (`top left: server`), in a card whose tags and icons are on coloured, labelled lines (required tags first, then other tags, then icons). The card's width and the height beyond which it is trimmed are preferences.

### 0159: An AI menu that serves more than Claude

*Done* (in the next release, 0.8.0). The AI menu reads Copy AI instructions, Set up a folder for AI agents… and Install the MCP server for (Claude Desktop…, Other apps: copy server settings…). The server the Claude Desktop extension runs also ships unpacked and starts with `chd mcp <folder> [--allow-update]`; the copied settings start the app's executable as plain Node, so Linux has a route to the server too. ADRs: [0110](../decisions/0110-claude-desktop-extension.md), [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md). Left open: a try of the copied settings on Linux and in Claude Code or Cursor, and an AppImage, which has no stable path and is told to use another package.

### 0174: A review of the menus, and a glossary in Help

*Done* (in the next release, 0.8.0). A line separates the kinds of entry in File, Edit, View and Help; **New** (Diagram, Diagram metamodel…) and **Export** (PNG…, SVG…) are submenus; the command palette lists submenu entries as `New: Diagram`. **Help → Glossary…** shows the plain part of each term in `docs/architecture/glossary.md`, with a filter box. Left open: a link to the command-line reference from Help, which needs the sheet compiled into the app like the glossary.

### 0184: Adjustable width for the diagnostics and changes panels

*Done* (in the next release, 0.8.0). The right-hand dock that holds the notes, diagnostics, changes, layers and preferences panels has a drag handle on its left edge (also the arrow keys, and a double-click for the default); one width for every panel, kept as a preference between 280 and 900 px. The list in the review window has the same handle, kept while that window is open because it cannot write preferences.

### 0169: A setting to hide the minimap

*Done* (in the next release, 0.8.0). A small button on the minimap's corner and **View → Minimap** show or hide it; the choice is a preference, on by default.

### 0167: An assistant can see the diagram it drew

*Done* (0.8.0). No PNG in this tool: a rasteriser means a new dependency (resvg-wasm plus a bundled font) or an installed browser, for a picture not every client shows its model. Turning an SVG into a PNG is a separate tool that takes any SVG. Instead the layout check judges each edge on the path that is drawn (curves, bend points, routing style): an edge across an element, edges crossing, and an edge label on an element, an edge or another label. `chd edit`, `chd ask inspect` and the MCP `edit_diagram` and `inspect_diagram` answer with it, and the skill's layout guide tells an assistant to run it after drawing. Run over the 34 example diagrams it names real problems (checked against renders) in at most 12 ms. ADR: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md). Left open: whether `chd export` should default to the app's theme, transparent, or stay light and say so (its default light export puts black text on dark fills; `--theme dark` is right), and rerouting edges, which is.

### 0186: `chd` on the PATH, as a choice in the installer

*Done* (0.8.0). The Windows installer's options page has a third checkbox, unticked by default, that adds `<install folder>\bin` to the user's PATH (`HKCU\Environment\Path`, kept as `REG_EXPAND_SZ`); `bin\chd.cmd` is a one-line shim that calls the launcher one folder up. The uninstaller removes exactly that entry, an update leaves it alone, and a PATH too long for NSIS strings is left untouched. `scripts/installerPath.test.mjs` runs the same NSIS code against a scratch registry key. Tried by the maintainer with the built installer. ADR: [0139](../decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md). Left open: Linux and macOS, and an update must move the entry if the install-folder choice (0161) is ever added.

### 0180: A transparent highlight for "N/A"

*Done* (0.9.0). A highlight whose colour is `transparent` marks nothing, so a container tagged `N/A` is not painted the colour of its children. It is dropped before the one-or-several rule, has no legend row, and needs no file-format change. The highlights panel has a ∅ button for "no colour" and shows a struck-through swatch; the `edit_diagram` help tells an assistant to use it. Example: `examples/highlight-not-applicable.chd`. Tried by the maintainer in the app. Left open: putting "no colour" inside a custom colour popover instead of a separate button (the native picker cannot hold it).

### 0163: The MCP server connected to the running app

*Done as a spike, ending in no-go* (2026-11-10). The app opens no listener. Measured on Windows: a Node named pipe is readable by Everyone and the anonymous logon, so a token would be the only protection; a Unix socket rests on file permissions; both trip the offline tripwire. The gain (the open diagram, the selection, unsaved state) is small, because the unsaved-edit gap is already covered by the changed-outside-the-app notice, and the larger payoff, watching an assistant edit live, was judged spectacle. The reference app (EffectCraft) uses an unauthenticated loopback TCP channel switched on by a launch flag. The design points for a later live-editing mode are kept in the ADR. ADR: [0169](../decisions/0169-no-live-connection-between-the-mcp-server-and-the-app.md). What the person points at reaches an assistant through the existing copy (Ctrl+C puts the selection on the clipboard as JSON), which the maintainer judged enough; a leaner "copy for an assistant" (the `.chd` node shape, no notes or links) was considered and dropped, to be raised again if the existing copy proves too noisy.

### 0170: Drag an edge label along the edge

*Done* (0.9.0). Hold Alt and drag a connection's label: it follows the drawn path (curves, steps and bend points included) and writes `style.labelPosition`, so the file format is unchanged. One undo step per drag; a plain drag or click leaves the label alone. Tried by the maintainer on Windows. Left open: Alt+drag on Linux, where some window managers take it to move the window (the Position slider is the fallback).

### 0147: Paste a table to create many elements

*Done* (0.9.0). The bulk-create dialog reads a pasted table (tab-separated from a spreadsheet, or comma-separated with quotes) as well as a list of labels. The header decides each column (Name = label, Description = note, Domain/Group/Container/Parent = container, anything else a tag) and a preview lets the person change it. Rows with the same label merge; a description becomes a note file written at the next Save; a value a required tag does not allow is left at the default and listed. Example: `examples/paste-a-table.csv`. Tried by the maintainer with a real paste. Left open: putting the elements into containers from the container column (kept as a tag for now), connections from a table (`from, to, label` rows, its own epic) and a "Create from CSV file…" menu item.

### 0130: Multi-file save follow-ups

*Done* (in the next release, 0.8.0). One notice lists every file changed outside the app (the diagram, and any note that is open or has unsaved edits) with Review changes, Reload and Ignore, and Reload touches only those files. Unsaved text in a note whose element was deleted is kept and listed in Diagnostics with Copy text and Discard. A note's clean copy is dropped on every way the panel closes. Save As is a dialog that copies or removes every reference (notes, images and custom icons, linked diagrams) into a folder named after the new diagram. ADRs: [0040](../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md) updated. Left open: the check on Linux (file-stamp granularity, the native dialogs including the save picker's replace prompt, the recovery folder).

### 0161: Published installers, built by CI on a version tag

*Done in part, closed 2026-11-11.* Pushing a `vMAJOR.MINOR.PATCH` tag on `master` makes `release.yml` check the version, run lint and the tests, build the Windows installer, install it silently and run `chd --version`, write `SHA256SUMS` and publish a GitHub Release with the changelog section as notes; two more jobs add a Linux AppImage and deb and a macOS universal DMG, labelled untested on real hardware. The licence and third-party notices sit next to the program, the README has a Download section, and v0.4.0 passed a clean-machine test. ADRs: [0139](../decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md). Not done, on purpose and for later: applying to SignPath Foundation for free signing (it needs downloads to show; the application needs a code signing policy page, a privacy statement, MFA and reputation evidence, and the signing decision gets an ADR once it is answered); a choice of install folder (the old uninstaller runs with `--updated` when a new install goes to another folder and skips the custom steps, so the PATH entry and the association would stay on the old folder). The Linux and macOS jobs have not run on a real tag; the first release after this is their check.

### 0177: Fewer tokens for an assistant that builds diagrams with the tools

*Done* (merged, in the 0.10.0 changes). `inspect_diagram` and `chd ask inspect` take `issues_only`, `ids` and `container`; an edit answers with the layout problems that involve what it touched and a count of the rest; a one-page `build` topic (`get_format_spec`, `chd spec build`) is what an assistant reads to build with `edit_diagram`, and the server instructions say so; edit answers carry new ids and changed fields instead of the whole element; the server tells an assistant which build it is. `scripts/spec-comparison/` (since taken out of the repository, in its git history) held a task, a scoring script and the Meridian Rail brief: in two rounds (one rater, small numbers) the `build` page did about as well as the full 78 KB spec on 5% of its text, and no spec did clearly worse. Trimming the echo of `connect` was decided against (about 2k tokens on a 250-operation build). The Meridian run is the benchmark for rerouting edges (0168). ADRs: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md).

### 0178: Reading large repositories through the extension

*Done* (merged, in the 0.10.0 changes). `list_files` has a folder view, a glob and paging, `read_file` reads a range of lines, and `search_files` searches text in the server itself; this epic added the rule that listings and searches leave out what the `.gitignore` files in the folder name, say which folders they left out, and answer with path and size only, 100 files a page. On five repositories that took this repository's listing from 6,176 files to 845 and a page from about 37,000 to 8,400 characters. Not done, on purpose: the command line gets no listing or search (an agent with a shell has its own), `.gitignore` files above the chosen folder are not read, and the Immich C4 task was not re-run to compare tokens, as this is a functionality and control change.

### 0181: Second round of assistant tooling feedback

*Done* (merged, in the 0.10.0 changes). Small gaps from the second Immich trial and the spec comparison: `list_files` says when folders below its depth limit were left out, and the layout checks now flag an edge label on a container's wall (including one squeezed outside a container that has room) and one that covers a container's own title ([0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)). Dropped on purpose: creating a diagram with the setup (required tags, highlights, legend) copied from an existing one, since a human can do it in one Save As and it is rarely needed.

### 0151: Style types as sister interfaces

*Done* (merged, in the 0.10.0 changes). `NodeStyle` and `EdgeStyle` are built from sister parts, `TextStyle`, `FillStyle`, `StrokeStyle` and `LineEndsStyle`, instead of both extending `FontStyle`. The JSON stays flat, so no format change.

### 0187: The React Flow label in the corner of the canvas

*Done* (in the 0.11.0 changes). The maintainer chose to hide it, on the editing canvas and in the compare window; the library stays credited in the About dialog and the third-party notices. ADR: [0179](../decisions/0179-the-react-flow-link-is-hidden-and-the-library-is-credited-elsewhere.md). Not checked: that the label is gone in the packaged app on Linux and Windows.

### 0188: Edges that attach loosely to their connection points

*Done* (in the 0.10.0 changes; tried by the maintainer in the app on 2026-11-15, "keep this feel"). Springy points: each connection point slides up to 10 px along its side from its evenly spaced slot, so an edge between nearly aligned elements runs straight; nothing is stored, so a person's and an assistant's diagram behave alike. Automatic attachment: an edge end with no connection point picks the side facing the other element and a free point on it, in the order of the other ends, and follows when elements move; the dashed central target while connecting, **Attach automatically** and **Fix to current points** in the edge menu, `"auto"` for assistants. Examples: `springy-points.chd`, `automatic-attachment.chd`. A chain-of-springs variant was tried and dropped. Not done: a mark on an automatic end; choosing one end of an edge from the menu (dragging an end does it); the dashed preview line when dragging from several selected elements ignores slid and automatic ends; edges with bend points are not routed again when an end moves; the canvas still works out where an edge ends itself, with the shared pick and slides, rather than through one function used everywhere. Side effect for [0179](epics/later/0179-align-a-connection-point-with-another-element.md): what it was for is mostly covered.

### 0105: Behaviour, the flow elements

*Done* (in the 0.11.0 changes; tried in the app by the maintainer on real flows, and an order-to-cash flow built with the assistant tools was judged good enough to release, 2026-11-17). A new element, Behaviour (a node of `type` `stencil` with a `kind`), for what happens in a flow: five steps, three choices and five events, inspired by BPMN and not limited to it ([ADR 0080](../decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md)). The marks are drawn as SVG, a behaviour has one link and no notes or tags, the legend has a row per kind in use, the kind list is searchable by name and BPMN term, and the list is closed. The label of a small shape has a position, lanes are containers whose hand-offs the crossing marks show ([0088](#0088-detecthighlight-edges-crossing-container-boundaries)), and assistants build and read all of it ([ADR 0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)). Example: `examples/process-flow-stencils.chd`. Not done: stencil sets that can be switched on and off as a group (a threat-modelling overlay of trust boundaries and attackers on an ordinary diagram, like the edge direction sets of), which was only thinking, with the question of what happens to edges to a hidden symbol open; more kinds (start and end variants with a mark, boundary events, data objects, pools with message flows, annotations) wait for real flows to need them; repetition and parallel policy is.

### 0195: Edge points follow the elements they bend around

*Done* (merged 2026-11-18). A manual edge point stays where it was put when elements move, so a loop drawn round two elements was cut through them when their container moved. Now, when both ends of an edge move by the same amount (a drag, a container drag, a multi-selection, nudges, align, a typed position, an assistant's `move`), its points move too, as one undo step with the move; and with Ctrl/Cmd held as a drag starts, the points of an edge with one moved end that are nearer that end than the other come along. Resizes leave points alone. The jog a one-sided move can leave on a two-point step edge is part of epic 0196.

### 0183: Installable icon packs

*Done* (merged 2026-11-18, in 0.12.0; checked in the app by the maintainer, packaged build included). Icon sets (a cloud vendor's, a company's) are installed once per machine from **View → Icon packs**, picked from in any diagram, and a diagram that needs a pack the machine lacks says which in the Diagnostics panel. The app ships no vendor icons. Tabler is a pack like the others, offered on the first start; an icon added one at a time goes into the pack `Misc icons`; icons are cleaned and drawn inline in the text colour, and the SVG, PNG and draw.io exports draw them. Left over: epic 0197. ADR: [0188](../decisions/0188-icons-come-from-installed-packs-drawn-as-cleaned-inline-svg.md).

### 0196: Grab every segment of a right-angled edge

*Done* (merged 2026-11-18, in 0.12.0). Step and smooth step edges have a handle on every straight segment, including the ones touching the two elements; dragging one leaves the element by a stub, so a connection between two facing elements goes round both in one drag. A point on a straight run splits it into two segments that move on their own with a bridge at the point. The route leaves and arrives by the side the edge is attached to, so one point no longer makes a spike. "Add point here" puts the point on the drawn route, "Remove point" is offered near a point, and "Reset route" removes the points and the label's slide. Dots on the points were tried and removed.

### 0088: Detect/highlight edges crossing container boundaries

*Done* (first slice in 0.11.0; tried by the maintainer on real flows, 2026-11-17). A lane is the container an element has as its parent, nested containers count one border each, and every edge counts. An edge that leaves its lane is shown by a gate along the border, on a session switch that is off by default (View, Display, Mark crossings) and on a Ctrl hover over the edge; it is derived and nothing goes in the file. The SVG export draws the gates, `inspect_diagram` lists the crossings, and `examples/crossings.chd` shows them. ADRs: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md). Left, not scheduled: a second mode where the gate and the whole edge stand out, and a list of the crossings with counts per pair of containers whose rows select their edges. A rule that forbids a crossing is a check of a diagram metamodel, not part of this.

### 0199: Event position: starts a flow, or in the flow

*Done* (merged 2026-11-20, in 0.13.0). An event says whether it begins a flow or sits in one: a **Position** row in Properties (*Starts a flow*, *In the flow*), stored as `flowPosition`, a named state written only when it is not the default. A start draws one ring and an event in the flow two; the canvas, the legend, the SVG and PNG exports and the draw.io export read the same field. The CLI (`set_behaviour_position`), the extension and the assistant guidance can set it, and the example shows a timer that starts a flow next to one in a flow. ADR: [0080](../decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md). A check that flags a start with an incoming edge, or an end with an outgoing one, is parked as 0198.

### 0202: Visibility sets

*Done* (merged 2026-11-21, in 0.14.0). Named sets show or hide parts of a diagram, like the layers of a drawing tool: one diagram that holds how things are today and how they could be, shown one at a time. A diagram has a catalogue of sets and each node and edge may list the sets it belongs to; an element in no set is always visible, otherwise it is visible when any of its sets is shown, and nothing is inferred from an edge's ends or a child's container. Hidden elements stay in the file and cannot be selected, searched or isolated. The panel is in the bottom left corner; which sets are shown is session state, and the exports draw what is shown. The CLI and extension have five operations. `examples/stories.chd` shows sets. ADR: [0194](../decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md). Left: undo of the sets themselves (making, renaming and deleting a set), which stays outside the undo history.

### 0203: Stories and the presenter view

*Done* (merged 2026-11-21, in 0.14.0). A story tells a diagram one step at a time over the visibility sets. A diagram holds several stories; a story has a start state and steps, each an ordered list of actions (show a set, hide a set, or all sets) applied on top of every set hidden. The editor is a panel in the right-hand dock whose preview runs only while it is open; **Present** (F5) takes the window over, fades elements in and out, shows a small step count and its controls only when the mouse moves, and cannot select, move or delete anything. The CLI and extension have seven story operations, the start state being step 0, and `examples/stories.chd` has two stories. ADR: [0194](../decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md). Left, not scheduled: captions on steps, a real full-screen mode, undo for story edits, exporting a whole story (an image per step), and more actions (grow, highlight, emphasise), which would need the state function to return more than the hidden sets.

### 0204: Remove a highlight group

*Done* (merged 2026-11-21, in 0.14.0). The header of a highlight group has a cross that removes every highlight of its key, after a confirmation, since removing the rows one by one never worked: a group puts its rows back while their values are allowed or in use. With none left the key is no longer a group, so the automatic resync leaves it alone until "Add group" makes it again. ADR: [0025](../decisions/0025-highlights-recolour-by-tag-value-the-catalogue-is-saved-and-what-is-on-is-not.md), addendum.

### 0077: Swim lanes

*Retired* (closed 2026-11-21). The question was whether swim lanes need a feature of their own. They do not: a container is the lane, with its label on any side and nesting, and the crossings of 0088 mark the hand-off when an edge leaves it. What a conventional lane adds, such as spanning the whole diagram or siblings that move when one is inserted, could come from auto layout (parked as 0126) if it is wanted.

### 0051: Non-rectangular shapes and a large-icon category

*Cancelled* (will not do, closed 2026-11-21). Shapes other than rectangles, and a node that is one large icon. Shapes stay rectangular and carry an icon ([ADR 0031](../decisions/0031-icon-annotation-is-a-standing-requirement.md), [ADR 0080](../decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md)); the freeform line was split out as 0064, and behaviours have their own stencils. A need for large icon-only nodes would come back as a new epic.

### 0206: Note file names with a short tail

*Done* (live-tested 2026-11-25). A note file is named `<label>-<last six characters of the id's UUID>.md`, made by one function that the editor's save and an assistant's `set_note` both use, so one element gets one name and the type prefix of an id never reaches it. The names are made for all the notes of a diagram together, so two never share a file (a clash takes a longer tail), and `set_note` takes no name. The tool now makes every id: the add operations take a handle (`"as": "$name"`) that the rest of the same call can use, and refuse an `id`. ADR: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md). What is left of the principle behind it, that an assistant and a person do the same things, is 0207.

### 0205: Portals

*Done* (tried in the app 2026-11-26). An edge can be drawn broken between two fractions of its length, with a tilde or an oval mark and the same number at both ends, so it need not run across what lies between; the two ends of the gap are moved with sliders or Alt+drag, and Add portal cuts 60 units in the middle. Only a way of drawing: the edge stays one whole edge to the layout check, compare, search and the legend, the SVG and PNG exports draw it as seen and draw.io gets the whole edge. Stored as the style fields `portalStart`, `portalEnd` and `portalNumber` ([docs/file-format.md](../file-format.md)); the mark is a per-person preference, the number comes from the file order unless typed, and Diagnostics reports a number used twice or a label in a gap. Assistants are told it is the last option. Not done: a mark flag for `chd export` (it draws a tilde), a pulse that jumps across the gap (each drawn part has its own), portal points (a place that carries several connections) until a use case turns up. Finding it, an edge with waypoints vanished while part of it was in view: [known issues](../known-issues.md#an-edge-with-waypoints-vanishes-while-most-of-it-is-in-view). Example: `examples/portals.chd`.

### 0209: Edge drop gets an automatic end, CI stops on push to master

*Done* (tried in the app 2026-11-26). An edge dropped on empty canvas, a new one dragged from an element or an existing one dragged by an end, makes its entity with no connection point on the new end, so it attaches to the side that faces the other element and follows it; the end that was dragged from keeps its point. Before, the new end was always the left point. `ci.yml` no longer runs on push to master, since a pull request has passed it already; pull requests and the weekly dependency audit still run it, and a conflict between two pull requests merged close together reaches master unchecked until the next one. Not done: the repository's branch protection and badges on GitHub, which are the maintainer's to look at.

### 0208: ADR cleanup: keep the decisions that set direction

*Done* (merged 2026-11-27). The ADRs had grown to 200 with many small, reversible choices (a handle size, a menu item, a gesture). The bar is now: a principle, a foundational philosophy, a choice that was hard to make, or a decision that sets the direction of the application as a whole; fields, gestures, preferences and how a feature behaves live in the file-format spec, the changelog and the code comments. The small ones were removed with their citations repointed or dropped, and nine groups of ADRs that were one decision spread over several files were merged, each under its lowest number (0012, 0025, 0040, 0080, 0131, 0132, 0138, 0139, 0194); 0019 and 0033 were rewritten as principles and 0188 cut to its decision core. 200 became 47. Numbers are never compacted or reused. The bar is stated in [docs/decisions/README.md](../decisions/README.md) and CLAUDE.md.

### 0190: Behaviour parameters: repetition and parallel policy

*Closed without new kinds* (2026-11-27). Repetition stays the plain `step-repeat`, and the label says how it repeats (three times, until paid, for each item); a dedicated kind or a typed parameter on a kind waits until real flows show a need, and the plain kind stays when they do. Failure policy for parallel paths is left as it is: BPMN's own symbols (events, the *Wait for first* and *Wait for all* joins) cover most of it, and the rest is a decision placed mid-flow. No typed parameter on a kind, so a behaviour still carries only a label and its kind. The parallel joins that did ship are in [ADR 0080](../decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md).

### 0201: Waiting for the first of several, and joins that wait for some

*Closed as covered* (2026-11-27). The shipped parallel kinds (*Run in parallel*, *Wait for all*, *Wait for first*) cover waiting for all or for the first of several paths, and a race between events. A join that waits for "at least n" of m, or a dedicated race kind with an hourglass, was not added: the label carries a count, as for repetition ([0190](#0190-behaviour-parameters-repetition-and-parallel-policy)), until real flows show a need.

### 0211: The presenter allows reading, and a story can focus the view

*Done* (2026-11-28, in 0.16.0). The presenter lets a hover through, so the Ctrl (Cmd) peek card works on an element and an edge reacts to the pointer again; click, double-click, right-click, drag, selection and following links stay off, and a drag still pans. A new story action, `focus`, takes a set or all sets and glides the view over 600 ms to the elements of it that are visible at that step (an edge counts through its ends), jumping under reduced motion; the frame at a step is the last focus at or before it, so going back restores the earlier one. An additive file-format change: an older version ignores the action and keeps it. The edit operations, skill files and `examples/stories.chd` have it. Left for when the examples show a need: padding on the focus, and a rectangle with a "use the current view" button; the editor preview does not glide. ADR: [0194](../decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md).

### 0193: Revamp the examples with FUTO's products

*Done* (2026-11-29, in 0.16.0). `examples/` was rebuilt from a list of features in four tiers, grouped into logical groups, and each diagram type is shown at least once: a tutorial that is also a story (20 named steps, each with a model of what the person should have drawn), a features sheet (20 areas, every kind of behaviour and way an end can finish, edge animations), the Immich diagrams from context to components with an upload flow, a Grayjay plugin flow, made-up cases for other kinds of diagram, a review pair and the conformance pairs. The old one-feature files, the Meridian Rail gallery and the security rollup were dropped (the matrix has no example until it is proven); they are in the git history. FUTO's reply (analysis of Immich and Grayjay and publication of the analysis allowed, no reselling) is in [`docs/licensing.md`](../licensing.md). It also led to story step names, a wider gap for labels beside small shapes and maximized windows, and left [0216](#0216-windows-remember-their-last-size-and-state) (remember the last size) and an open tool gap in [known issues](../known-issues.md#files-made-with-the-assistant-tools-open-as-unsaved) (files made with the edit operations open as unsaved). Left undrawn: the context and engine components of Grayjay. ADR: [0151](../decisions/0151-every-visible-feature-has-an-example-diagram.md).

### 0214: Containers carry a note, but no icons or links

*Done* (2026-11-29, in 0.16.0). A container groups; an entity describes. The reader drops `data.icons` and `data.linkedDiagram` from a container and the writer never writes them, so a file that had them loses them on its next save (no `version` bump: an earlier build still reads them); the validator warns, and `link_to_existing_diagram`, `add_new_linked_diagram` and `remove_link` refuse a container. A container keeps its note, tags and reference images, has **Open note** in its right-click menu, and shows its Ctrl (Cmd) hover card over its label band only, also in the presenter. No ADR: the rule is in the file-format spec. No example broke.

### 0215: Panning stays smooth near edges with bend points

*Done* (2026-11-29, in 0.16.0). React Flow drops an edge once both its end elements are off screen, even while the curve through its bend points is still in view, and a workaround turned the drawing of only the window off while that held, which mounted every element at once (810 ms frames on the features sheet, a 3.6 s freeze at 533 elements, 28 s at 1,043). Measured with a harness (the branch `perf/0215-harness`), drawing everything wins up to a few hundred elements and costs startup beyond it, while drawing only the window stalls on a zoom out. A diagram of up to 400 elements is now drawn whole; above it only the window is drawn, and it switches back below 350 so adding and removing an element at the limit does not switch each time (`culling.ts`). The workaround is gone; above 400 an edge bent far outside its ends can vanish ([known issues](../known-issues.md#an-edge-with-waypoints-vanishes-while-most-of-it-is-in-view)). What to expect at 100, 500 and 1,000 elements is in [`docs/architecture/performance.md`](../architecture/performance.md). Dragging was heavier above about 200 drawn elements ([0219](#0219-dragging-stays-smooth-in-larger-diagrams)) and opening a large diagram grows faster than the diagram, logged as [0217](epics/later/0217-large-diagrams-open-faster.md), with [0218](#0218-diagnostics-shows-the-size-of-the-diagram) (size in Diagnostics) and [0220](#0220-snapping-looks-at-fewer-elements) (snapping).

### 0219: Dragging stays smooth in larger diagrams

*Done* (2026-11-30, in 0.17.0). Dragging at 342 elements ran at 15 to 18 frames per second in a production build (4 in the dev server). Every node and edge was drawn about twice on each step, not only the ones that moved: four props or context values changed identity on every render of the canvas (the two node mouse handlers, the edge context-menu handler, the delete-key array and the `peekBindings` object in `DiagramContext`), which defeats `memo` for all of them. They are stable now, and the edge labels are drawn through one shared target (`edges/EdgeLabels.tsx`) instead of one `querySelector` per edge. A drag at 342 elements runs at about 200, at 533 at 110 to 135, and at 1,043 drawn whole at 20 to 27 (above 400 only the window is drawn). Found with render counts per component and a spy on the `<ReactFlow>` props and the context value (the harness branch `perf/0215-harness`). The numbers are in [`docs/architecture/performance.md`](../architecture/performance.md), the cause in [known issues](../known-issues.md#dragging-got-heavier-in-a-diagram-of-more-than-about-200-drawn-elements). The limit for drawing everything stays at 400: opening a diagram and the zoom out limit it, not a drag ([0217](epics/later/0217-large-diagrams-open-faster.md)). Not measured: resizing a container, a multi-select drag and moving a bend point.

### 0218: Diagnostics shows the size of the diagram

*Done* (2026-11-30, in 0.17.0). A **Size** block at the top of the Diagnostics panel, shown with or without notices: the number of elements the canvas counts for its limit (nodes and edges a visibility set does not hide), a drop-down, closed at first, with the kinds (entities, containers, text, lines, stencils, other, edges), the elements a visibility set hides, and how many edges have bend points or animation and how many elements carry a note, a link, icons or reference images. The tooltip of the Elements row says whether everything is drawn or only the window, and where the limit lies. The count is one pure function, `src/shared/canvas/diagramSize.ts`, which the canvas uses for its own limit, so the two cannot differ. No warning near the limit: the block states the numbers. Where to find it is in [`docs/architecture/performance.md`](../architecture/performance.md).

### 0216: Windows remember their last size and state

*Done* (2026-11-30, in 0.17.0). A window opens the way the last one was left. When the last diagram window closes, its normal (unmaximized) size and whether it was maximized are saved to the preferences file as `windowState` (`src/shared/preferences/windowState.ts`), with a synchronous write so the quit cannot cut it off. The state is read once before the first window opens, and a window opens at that size, never larger than the screen it opens on nor smaller than 480 by 320, and maximized if it was left so; with nothing saved, or a stored value that is not a usable size, it opens maximized as before. Only the size and the maximized flag are kept, not the place: a saved place can be on a screen that is gone, and an app cannot place a window on Wayland. There is no setting for it.

### 0065: Bus/relay node: a pass-through connector with scalable point count

*Cancelled* (2026-11-30). A far-out idea for an upgraded anchor node that lets a connection pass through with a scalable number of points. The direction has gone away from it: portals ([0205](#0205-portals)) cover the crossings of a busy diagram. If the need comes back it is designed again from scratch; the idea is in git history.

### 0194: Improve on the BPMN notation: symbols, colours and shapes

*Done* (2026-11-30, in 0.17.0). The Behaviour kinds (steps, choices, events) are drawn with marks, colours and shapes of the tool's own, chosen where BPMN's were hard to learn or easy to confuse ([ADR 0080](../decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md)). Steps keep the arrow shape with marks for the sub-flow (stacked layers), the automatic step (a robot), the human step (a person) and the repeat; choices are squares with a sideways fork (decision), two overlapping rings (inclusive) and two bars (parallel); events are circles with a play triangle for the start, a tick for the end, a clock, an envelope and a person. One shade per family, evenly spaced in lightness so the families differ in greyscale and for colour-blind readers, and no red. The end has an outcome and a reach, the events a position ([0199](#0199-event-position-starts-a-flow-or-in-the-flow)), `step-user` became `step-human`, and `process-flow-order-to-delivery.chd` shows the kinds. In interviews with eight people the marks that confused were three of BPMN's (the x, the + and the ring), and our replacements were found easier; our look was the best of three, only by a little, and the first-impression favourite. One person with a lot of BPMN experience had the opposite order. A questionnaire reply found the two bars hard to read, which is its own epic ([0221](#0221-a-clearer-mark-for-the-parallel-choice)).

### 0200: Symbol styles: CHD and minimalist

*Cancelled* (2026-11-30): no second style is built. The survey (three styles compared: BPMN, the pre-0194 symbols as "minimalist", and CHD; ten replies, 1 to 5) gave ease of reading 3.1, 3.9 and 4.4, and welcoming 2.1, 3.5 and 4.5. CHD was at least as high as minimalist for nine of ten on both. The five who did not know BPMN gave CHD 4.6 on ease against 3.4 for minimalist; the five who did were close (4.2 and 4.4). So CHD is not worse for people who know the notation and clearly better for people who do not, and a second look would be a standing cost for every later kind. The comparison page and its survey stay in `docs/experiments/` (`symbol-styles-comparison.html`, `build-symbol-styles-comparison.mjs`, `symbol-styles-survey-endpoint.gs`); the rest of the plan (a preference, an export option, a second look table) is in git history.

### 0220: Snapping looks at fewer elements

*Done* (2026-11-30, in 0.17.0). A dragged element lines up only with what is on screen: `computeGroupSnap` compares it with the elements that touch the window (`isInView`, `viewBounds` in `src/renderer/src/alignment/snapTargets.ts`), reading the pane size from React Flow's store because reading it off the element forced a layout on every step. A container, dragged by itself, lines up only with containers (`mayBeSnapTarget`), so the lines of the entities and text around it no longer crowd the guides. The other kinds snap to anything, and that is the point of the rule: entities, text, lines and stencils are all about the same size, so they have to be able to line up with each other, while only containers are larger. Entities and behaviours are often used apart, so no finer rule between them is needed. Measured at 1,043 elements the difference in speed is inside the noise: snapping was never where a drag spends its time, so the change is about how the guides feel. A finer rule between the other kinds was considered and dropped for the reason above.

### 0207: Assistants and people do the same things

*Done* (2026-12-01, in 0.17.0). Every operation and tool that takes a name or a path, or writes a file, was checked against what a person can do in the app, and [ADR 0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md) now says the tool makes every file name and id too. Three things went. `add_new_linked_diagram` takes no `name`: the file is named after the element's label, as the editor does. `add_connection_point` takes no `pointId`: the tool makes it, and a handle (`as`) lets `connect` and `set_edge_handles` use the point in the same call as `fromHandle` or `toHandle`. `link_to_existing_diagram` refuses a path with no file behind it, where it used to warn. A call that still sends `name` or `pointId` is refused with the reason. Three things stay, each with its reason in the ADR: `create_file` and `update_file` (a diagram names itself, supporting documents are the point of the extension, and an update only changes what is there, under the stale-edit check), the `file` of `edit_diagram` and `chd edit` (the diagram itself) and the output path of an export (a copy). The standing rule is a paragraph in `CLAUDE.md` next to the stale-edit rule.

### 0212: Lock and unlock from the assistants' tools

*Done* (2026-12-02, in 0.17.0). One edit operation, `set_locked {ids (or id), locked, inside?}`, in the shared edit core, so the command line and the MCP server have it alike: it locks or unlocks nodes (an edge is refused, it has no lock), and `inside: true` sets the flag on everything inside the named containers at any depth, so a lane is fixed in one operation. A container's lock stays its own and the file still stores one flag per element, so the file format is unchanged. The `add_*` operations do not take `locked`: a lane is locked once its contents are placed, in a call at the end. `inspect` shows `locked: true`, the answer lists what changed, and the help, the field reference and the CLI reference describe it. The maintainer tried it from an assistant.

### 0221: A clearer mark for the parallel choice

*Done* (2026-12-02, in 0.17.0). The mark of *Run in parallel* was two bars, which one reader of the symbol study took for an equals sign. It is now a tuning fork: a short line in (4 of the mark's 24 units), an upright, and two lines out, flush with it, so it reads as a path that divides and sits apart from the decision's slanted fork; the join and *Wait for first* keep their marks. The lead-in was chosen by drawing 3.2, 4 and 4.8 units at 96, 48, 24 and 16 px in both themes. The mark is not stored in a file, so existing diagrams are redrawn and no file changes; the canvas, picker, legend and the SVG, PNG and draw.io exports draw from one table (`STENCIL_MARK_PATHS`, mark `tuning-fork`).

### 0197: Icon pack follow-ups

*Done* (2026-12-03, in 0.17.0). What the first version of installable icon packs left for later. A script built two AWS packs from the vendor download as a test of the workflow (the script is not in the repository). A pack can give each icon a name, search terms, a description and a deprecation note, and the picker searches by several words. The manager offers "Update the pack" when the app comes with a newer Tabler. An SVG export numbers the ids of each drawing of an icon, so none repeats. The command-line SVG and draw.io export draws installed icons with `--icon-packs <folder>`: the cleaning is one function in `src/shared/icons/cleanIcon.ts`, with no DOM, run on every read and used by the app and the command line alike, so an export matches the canvas. It is held against DOMPurify in the tests, and a style-sheet rule with a state, an attribute or a sibling selector is no longer read. No example diagram: the icons are AWS's and cannot ship. The maintainer tried all of it in the app and on the command line. ADR: [0188](../decisions/0188-icons-come-from-installed-packs-drawn-as-cleaned-inline-svg.md).

### 0126: Auto-layout of the elements an assistant adds

*Done* (2026-12-04, in 0.17.0). Started 2026-12-01 as a proof of concept, after a local model could not plan coordinates, and kept on 2026-12-02; the maintainer confirmed it in the app. One pure function (`layeredLayout`, `src/shared/layout/`): layers that follow the edges, cycles broken, a few sweeps to order each layer, separate parts side by side, the direction taken from the edges. One shared `layOutLevel` handles containers: the contents first, deepest first, the container grows to hold them, locked elements and everything inside a locked container never move, text and lines are left as they are. The `layout` operation (`nested`, `all`) is in the edit core, so the command line and the MCP server have it, and Ctrl+A then tidy lays out every level in the app; the edges it moved get facing points. An element added without `x` and `y` waits at the origin until laid out. Left: a dense diagram still comes out with crossings (no stand-in points for edges that skip layers), and a label can land on a container's wall after a tidy (sliding it along its edge is not built). ADR: [0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md) (amended: the tool may lay elements out, only when asked). Example: `examples/tidy-up/tidy-up.chd`.

### 0224: Use the MCP server from Jan with a local Qwen model

*Done as a trial* (2026-12-04; the trial was 2026-12-02 and nothing was built). `chd mcp <folder>` already runs the server over stdio, and Jan's MCP dialog takes the same three fields (command, arguments, environment) that AI, Install the MCP server for, Other apps copies. Qwen3.5-9B on an RTX 3080 executes a build well when it is handed the structure as data and the order of the steps (two calls gave diagrams identical to the same operations run in our tests), and fails at finding the structure in a repository: edges missing or the wrong way, containers for people and outside systems. It reports honestly what the tools said, with loose counts. The trial produced `layout` (0126). Not built, and not decided: a "Jan…" entry in the install menu, a shorter tool profile for a small context (the tools take about 9,000 tokens), an inventory-first step where the model lists and a person groups, hints in the answers that point to `layout`, and guidance lines for small models.

### 0226: Dependabot alerts on the build tools

*Done* (2026-12-04, in 0.17.0). Nine Dependabot alerts, six on `tar` and three on `node-forge`, all in tools that only build the app: neither is in the shipped app or the extension (`npm audit --omit=dev` finds nothing). `tar` 7.5.24 and `node-forge` 1.4.4 are inside the ranges `electron-builder` and `@anthropic-ai/mcpb` ask for, and `npm audit fix` took the rest that is in range (20 findings to 13); only the lock file changed and there is no `overrides`. The extension build and the unpacked installer build were run on Windows. Left: 13 findings in `minimatch`, `tar` (one advisory that only `tar` 8 fixes, while `app-builder-lib` asks for `^7.5.7`), `tmp` and `zod` (no fix yet), which wait for a newer `electron-builder` or an override.

### 0227: Favourites in the recent diagrams

*Done* (2026-12-04, in 0.18.0). A diagram can be starred, and a starred diagram stays in File, Recent Diagrams however many others are opened. Each entry has a star at its end (`MenuBarItem.star`), and File, Star this diagram (also in the command palette) stars the open one. The starred ones are listed first, in the order they were starred, then the rest; they do not count against "Recent diagrams to remember" and Clear Recent leaves them. A starred file that has gone stays listed and opening it says it was not found; its star unstars it. The stars are the `starredDiagrams` preference on the machine (`src/shared/preferences/starredDiagrams.ts`), never in the diagram file, so the file format is unchanged. No example: it is a preference of the app. The renderer tests also got a 20 second timeout, after the largest example timed out at 5 on busy machines.

### 0228: tar 8 for the build tools

*Done* (2026-12-04, in 0.18.0). Dependabot reopened the `tar` alerts the first fix had closed: GitHub widened their range to every `tar` 7, and `electron-builder` and `node-gyp` still ask for `^7.5.7`. An `overrides` entry in `package.json` forces `tar` ^8.1.2; `npm audit` no longer lists `tar` and the alerts closed after the merge. The risk is that `tar` 8 returns a promise from `tar.extract()` without a `file`, where `node-gyp` expects a stream, but that runs only to rebuild a native module (`npmRebuild: false`, and the app has none); the file forms `app-builder-lib` uses work on `tar` 8. Remove the override when the build tools ask for `tar` 8 themselves, and before the app gets a native module. Twelve findings in `minimatch`, `tmp` and `zod` stay, all in tools that only build or lint the app; the `minimatch` alert is dismissed on GitHub as not used (nothing calls `minimatch.escape()`).

### 0145: Read-only HTML export

*Done* (2026-12-05, in 0.18.0). File, Export, HTML page… and `chd export --format html` write one self-contained page of what the app shows, in the theme shown: pan, zoom and fit, click or hover an element or connection for its tags and note, highlights with a toggle-all per key (a single match recolours, two or more put dots, also on a connection without a label), search over labels, tags and notes, and switches for gates and edge animation. The drawing is `renderDiagramSvg` with its `page` option (`PageMarks`); the page script and style are `htmlPageScript.ts` and `htmlPageStyle.ts`, the builder `html.ts`. Notes are Markdown turned into allowlisted HTML at export (`unified` with `remark-parse`, `remark-gfm` and `remark-rehype`, then `htmlNotes.ts`) and read only from inside the diagram's folder (`export:readNotes`, `containedPath`); links show as text. A content security policy allows only the one script, by its SHA-256 (`sha256.ts`). Tests cover the policy hash, a hostile label, tag, id, colour, note and icon, and every example. Left out of the page: following links, stories, visibility sets, the threat matrix, both themes and a theme switch. Decided: no dialog, no size report or limit, and the contents are what the app shows; sharing something sensitive is the person's choice. Tried by the maintainer in the app (menu export, a large diagram, the dark theme, portals); Linux and images in notes were not tried. The example is the Notes block of the features sheet.

### 0229: Say what a tool can change

*Done* (2026-12-05, in 0.18.0). Every MCP tool and `chd` command has a level: `read` (changes nothing), `write` (creates files, or changes a diagram only with the fingerprint of the version the edit was based on; deletes no file) or `delete` (the protocol's "destructive"). One table, `extension/lib/toolLevels.mjs`, is the only way to register a tool, so a tool without a level cannot exist; the server gives the level as the protocol's hints, as the first words of the description and as `chd/level` in `_meta`, and the manifest repeats the words. `edit_diagram` and `create_file` are `write` (the only `rmSync` calls on the write path undo files the same call made; a removal inside a diagram changes the diagram and leaves the note it pointed at), and only `update_file`, which needs `--allow-update`, is `delete`. The command line has a table in `resources/cli/chd.mjs`: `chd --help` groups the commands, each command's help says its level on the second line, and the CLI reference has a column. The level is of the tool, not the call. Tests keep the table, hints, descriptions, `_meta`, manifest, help and sheet in agreement ([what a tool can change](../architecture/ai-integration.md#what-a-tool-can-change)). Not done: what Claude Desktop and the MCP inspector show for the hints, and a test that a `read` tool writes nothing.

### 0189: Where a label goes

*Done* (2026-12-05). Logged 2026-11-16, from using Behaviour in flows. A label sits where the person puts it, so it need not cover an edge. On the small shapes of [Behaviour](#0105-behaviour-the-flow-elements) (start, end, events, choices) the position is below (as before), above, left, right or free; a free label goes anywhere and is tied to its shape by a dotted line once it is not touching, and is dragged on the canvas. A container's label sits on any side (top as before, left, right, bottom), the top of the text pointing at the side, and is lined up along it by the text alignment. Stored per element and additive in `docs/file-format.md`; the canvas, the SVG, PNG and draw.io exports and the compare view draw the same position (a free label goes to draw.io below, with a note); the property panel and the assistant tools take it as a field. The example is the label positions area of the features sheet. Left out, as not worth it: a header band for a lane, and a layout check that names a free side for an element's label (the check covers edge labels). An automatic position was considered and rejected: it moves labels when an edge is added, and the file would not say where the label is.

### 0230: Push and pull required tags

*Done* (2026-12-05, in 0.19.0). Replaces 0059 and 0112. The Required Tags panel has Push and Pull, each with an in-panel preview and a confirm (no native dialog), run from the parent on its own direct links; neither recurses and only required tags move, never a value on an element. Push is authoritative: for each linked node, the tags it holds a value for replace the child's definition (allowed values, default, lock) or create it, then every element of the child is reconciled at once (a value still allowed stays, any other resets to the default, a free tag that held the key moves aside as `key (demoted)`); a tag a node holds None for is not pushed. Pull is aggregative: a missing tag is created and the allowed values of an existing one grow to the union; it never removes or narrows. A link outside the diagram's folder or an unreadable file is left alone and listed ([ADR 0115](../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)). The pure code is in `src/shared/tagging`; the example is `examples/tag-push-pull`. Tried by the maintainer in the app. Not done: checking that a pushed value exists below, and pre-selecting the highest or lowest value on a pull.

### 0109: A debug log in the app and verbose output on the command line

*Done* (2026-12-05, in 0.19.0). Help, Debug log… shows the warnings and errors of the session, each with a "what to do" hint, grouped into numbered incidents (entries within two seconds, 3.1, 3.2), with Copy log and Clear. One ring of 500 entries in the main process, in memory only and never written anywhere (no file, preference, recovery snapshot or network); the window says it should be safe to share but to check before pasting. Every message goes through one scrub (`src/shared/log/scrub.ts`): folders are cut from paths, a URL keeps its host, a parse error becomes a fixed phrase, a stack is cut to a few lines. Main reads every page's console warnings and errors, uncaught errors and rejections included, so nothing is installed in a page and the compare and icon pack windows are covered; DevTools' own pages are skipped. Swallowed catches were audited by one rule (silent for a state the app already shows, a warning with a hint when it changes what the app does unseen): preferences, a failed save, a failed backup or unreadable recovery file, icon packs, a note left out of an export, a refused link, a blocked network request, a crashed, hung or exited window or helper process. F12 stays off in a packaged build. `chd --verbose` or `CHD_LOG=debug` writes to stderr only (stdout is unchanged, and a test pins that); `chd mcp` and the extension's server say each tool call by name and argument names, never values, and always write the stack of an internal error. Tried by the maintainer in the app. Not done: a hint-bearing `reportLog` call from renderer code (the channel exists).

### 0111: User-registered favorite folders for quick navigation

*Retired* (2026-12-04). Starred diagrams in Recent Diagrams ([0227](#0227-favourites-in-the-recent-diagrams)) cover keeping the diagrams a person returns to at hand, and the system file dialog has its own quick access for folders. Not built.

### 0059: Aggregate tags up from a linked child diagram to its parent

*Superseded* (2026-12-05) by 0230, push and pull of required tags between a diagram and its linked diagrams, which settled that pull widens the parent's required tags and moves no values.

### 0112: Per-tag control over whether a required tag applies at linked-child depth

*Superseded* (2026-12-05) by 0230. A node that holds None for a tag now leaves the diagram below it without the tag, and a push goes one level, which covers the case this was raised for without a new field.

### 0231: Stack the bottom-left panels

*Done* (2026-12-13, in 0.19.0). Logged 2026-12-08, found while taking screenshots for the website: the Legend, Highlights and Visibility sets panels were each placed from their own button, so open together they covered each other. They now render inside one stack fixed in the bottom-left corner beside the canvas controls (`flex-direction: column-reverse`: Legend at the bottom, then Highlights, then Visibility sets), all one width, with no placement of their own. Closing one lets the others drop down; opening one moves none. When the panels together are taller than the window each shrinks in proportion to its own height and scrolls inside itself (a flex column's default, no code of its own). The long explanation of Highlights and Visibility sets is one line with a **Read more** that expands it in place. Tests cover the order, no overlap, closing, and the expander. Not done: nothing is closed for the person in a very short window.

### 0223: Deleting notes and files

*Done* (2026-12-13, in 0.19.0). Logged 2026-11-30, from an assistant's feedback and the wish that a deleted element takes its note with it. The folder is assumed to be under version control, so a deletion is hard (no trash). In the editor, the note of an entity or container removed since the last save is deleted when the diagram is saved (`notesOfRemovedElements` in `src/shared/notes/orphanNotes.ts`, run last in `documentSaveExec.ts`), so Ctrl+Z still brings both back; after the save the main process hands back the text it deleted and the next save writes it again. Never a note another element points at, never one outside the folder, never in a Save As. A copy never shares a note: copy and cut put each note's text in the clipboard payload (`notes`, by element id), and paste, Ctrl+D and Alt+drag make an unsaved note of its own per copy, which the next save writes under the copy's own name; identical within and across diagrams. A save neither moves nor deletes a file another diagram in the folder still names. For assistants, `remove` and `remove_note` delete nothing and answer with `leftBehind` and a notice; the extension's `delete_file` (level `delete`, only with `--allow-update`) deletes one `.md` or `.txt` file with the fingerprint of the version read, and refuses a path outside the folder ([ADR 0115](../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)) or a file any diagram in the folder uses; it has no command-line twin, as a shell deletes files. Found by the maintainer's try in the app: a copy shared its original's note and a save then moved or deleted the file (see [known issues](../known-issues.md)). Tried by the maintainer in the app; Linux was not. Left out: a list of unreferenced notes in a folder, and a paste that leaves no trace in Diagnostics when it is undone (its unsaved note text is listed there). Where the duplicate note files of the original report came from was not checked against that case.

### 0192: A view-only mode

*Retired* (2026-12-04), until a need shows. A story with no steps in the presenter already gives a diagram that is read and not edited, and a locked element ([0212](#0212-lock-and-unlock-from-the-assistants-tools)) stays put. If it returns: a node's own `draggable` beats React Flow's global switch, so a lock has to set the per-node switches too, and every edit path that is not a canvas gesture (property fields, palette, paste, delete, undo) goes through one gate.

### 0225: Edge labels that follow the edge

*Done* (2026-12-15, in 0.20.0). Logged 2026-12-02 from the Jan and Qwen trial (0224): in a fan of edges from one box the horizontal labels covered several neighbours. An edge's label can now be set to follow its edge (`style.labelMode: "following"`): the text, one line, bends along the path on a background that wraps the letters (the text stroked thick), reads left to right whatever the edge's direction, and `style.labelOffset` sets its distance from the line as a multiple of the font size (0 on the line, 1.25 above, the default). On a step or smoothstep edge the text flows from one segment to the next, breaking only at spaces and dashes, and its direction is set where it starts (`src/shared/edges/`). The canvas and the SVG and HTML exports draw it from one layout, the PNG capture keeps it because every style is inline, and draw.io gets the label horizontal with a note. Two bugs found on the way were fixed: an entity whose label was emptied can be opened for editing again with a double-click, and an edge no longer stops attaching by itself after its label is slid. Left for [0232](#0232-choose-the-background-of-an-edge-label) (choosing the background) and [0234](epics/later/0234-the-layout-check-and-the-assistants-know-following-labels.md) (the layout check and the assistants' checks).

### 0233: Portal marks come out black in a PNG

*Done* (2026-12-15, in 0.20.0). Found 2026-12-15 in the PNG of `examples/immich-c4/Components.chd`: each mark of a portal had a black disc around it and the hidden part of the edge was a solid line between the marks. html-to-image copies the inside of an `<svg>` as it is, with no computed styles and no `filter`, so a style that comes from a CSS class is lost: the invisible hit circle was painted black and the hidden part lost its `opacity: 0`. The marks are now painted by attributes and inline styles (`PortalMarks.tsx`) and the capture hides the hit circles and the hidden part while it runs (`hideOnScreenAids`). The whole features sheet was captured in the app and shows no other black or missing parts; the tilde mark and the crossing gates were not captured. Known-issues entry: "A PNG showed black discs and a solid line at a portal".

### 0232: Choose the background of an edge label

*Done* (2026-12-15, in 0.20.0). Logged 2026-12-15 from the mock-ups of 0225. A diagram sets in View, Diagram settings what sits behind its edge labels: for horizontal labels a box (the default) or a shrinkwrap round the letters of each line, for labels that follow their edge a shrinkwrap (the default) or no background. Stored in the file as the optional top-level `edgeLabelBackground` (`horizontal`, `following`), not in the preferences, so the exports draw what the author chose; absent means the defaults and an unknown value is read as the default. One component draws both shrinkwraps (`SvgLabel.tsx`; a horizontal shrinkwrap is a run for each line on a straight path), SVG and HTML export draw from the same layout, draw.io keeps its box, and the compare view lists the two settings. The `edge-labels` example shows both non-default looks. No assistant operation sets the fields; that belongs with [0234](epics/later/0234-the-layout-check-and-the-assistants-know-following-labels.md).

### 0235: Redesign the Diagram settings and Preferences panels

*Done* (2026-12-16, in 0.20.0). Raised 2026-12-15: both panels were long, ungrouped and hard to search, and two settings (max connection points, the font) sat in both with different wording. They are now one dock panel with two tabs, Diagram settings and Preferences (`src/renderer/src/settings/`); the canvas stays in view, as a window over it was rejected. The two View menu items stay and each opens the panel on its tab (choosing the open tab's item closes it); a click switches tabs. Settings are grouped under headers, what a row means is its hover text, and the search box in the top bar filters the tab you are on while the other tab shows its match count. The two tabs differ in lightness as well as hue (`--tier-*` in `base.css`, checked by `tierColours.test.mjs`), in icon and in caption, so they read without colour. A setting both tiers have uses the same words in both and is marked as such. No setting moved tier or panel and nothing stored changed: the Style Palette panel, the View → Display switches and the export dialog stay where they are. Left as it was: animate edges is both a Preference and a View → Display switch, and the Required tags block keeps its own paragraphs. A command-palette entry for each setting was not built.

### 0238: Choose what the MCP server may do when installing it

*Done* (2026-12-16, in 0.20.0). Raised 2026-12-16 while designing the export tool. The one `allow_update` setting became two switches, both off by default: *Enable write and update operations?* (create files, replace existing ones, change diagrams with the fingerprint, save an export) and *Enable delete operations?* (`delete_file`). Reading is always on. They are set in the Claude Desktop extension's `user_config` (`allow_write`, `allow_delete`), with `chd mcp --allow-write` / `--allow-delete` (`--allow-update` stays as an alias for both, for one MINOR), and in the app's **Other apps: copy server settings…**, which is one dialog with the folder, the two switches and Cancel / Copy MCP config. The switches are defined once in `src/shared/ai/mcpSwitches.ts` and are separate from the tool levels: every tool is offered, and each checks the switch for the one operation that needs it (`export_diagram` draws with write off and only refuses to save), and `extension/lib/guardedFs.mjs` checks them again under every disk write and delete, so no tool changes the folder with both off. A refusal tells the assistant to ask the person to enable the setting, and the server's instructions name what is off. `update_file` is a write-level tool; only `delete_file` is delete-level. A server installed before starts with both off. ADR: [0110](../decisions/0110-claude-desktop-extension.md), corrected in place.

### 0237: An export tool in the MCP server

*Done* (2026-12-16, in 0.20.0). Raised 2026-12-16 when an assistant reported it could not return a rendered SVG. The MCP server has a 15th tool, `export_diagram`, and `chd export` gains PNG (`--format png`); both are one implementation ([ADR 0138](../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)) with the same options (theme, padding, background, legend and its corner, highlights). By default the tool writes nothing and returns the render: SVG, draw.io or HTML as text, a PNG as an image the assistant can look at to check its layout. With `save` it writes the file beside the diagram, named after it (the assistant never chooses the name), answering with the path. `save` replaces only a file that carries the app's mark (an attribute on the SVG, a generator tag in the HTML, the `host` of the draw.io file, a text chunk in the PNG), so an export is regenerated and a file a person wrote is never touched. The PNG is drawn by `@resvg/resvg-wasm` (about 2.5 MB, no native code) in a bundled Inter font, so a diagram's own font looks different, and a drawing longer than 4096 px is scaled down and says so. The standalone extension finds the built-in icons only when `CHD_ICON_DIR` names them or the app's files sit two folders above the server; otherwise an icon is left out with a warning. The tool is write-level, but which writes it may do is the install's write switch (0238): with it off the tool still draws and only refuses `save`.

### 0239: A diagram of the app

*Done* (2026-12-25). Two diagrams of the app, in `docs/architecture/`, with a note on their elements, built with the `chd` tools and checked by the maintainer: the data flow (`CHD-data-flow.chd`: who reads and writes a diagram, through which parts, past which boundaries) and the capability map (`capabilities.chd`: what the tool does and where each thing is available, filled by that and named on a second line, tagged `app`, `cli`, `mcp`, with a visibility set for each; highlights were tried first and only repeated the colours). Both are linked from the architecture overview, and `CLAUDE.md` and the pull request checklist say to keep them true. Conventions of the data-flow diagram: a security boundary is a red container tagged `boundary: trust`, the guarded way across one has a solid red border and the same tag, the app's own "no network" boundary is thick and orange, and every look has a legend entry. No linked diagrams (the HTML page does not follow links) and no icons from installed packs (`chd export` leaves them out without `--icon-packs`). `chd check --metamodel data-flow-diagram` does not apply: it needs an edge direction set named "Flows To", which `chd edit` cannot create. Left out: the threat matrix and a test that compares the feature folders with the diagrams. The HTML page had no visibility sets, so the map could not be filtered there ([0244](#0244-visibility-sets-in-the-html-export)). No LLM runs in CI in this epic or the three after it; whether one joins the release pipeline is decided after them.

### 0240: The app diagram as HTML on every pull request

*Done* (2026-12-25, for 0.22.0). A job in `ci.yml`, for pull requests only, on Linux, with `contents: read` and no secrets, builds the CLI from the checkout and uploads the data-flow diagram and the capability map (both of 0239) as HTML pages, one artefact each and not zipped; a failed export fails the job. The architecture overview says where to find them. Downloading an artefact needs a signed-in GitHub user, and artefacts expire. The release pipeline is not touched. Seen working on its pull request by the maintainer.

### 0241: A diff as an HTML page, used on pull requests

*Done* (2026-12-25, for 0.22.0). `chd diff --format html -o <file>`, for two files and for `--rev`, and `diff_diagrams` with `save`, write what changed as one self-contained page: the compare window's view (the later version plus the removed elements, with its outlines, badges, line colours, restyle glow and dimming, dark by default) and its change list, the legend, highlights and required tags included. Removed elements have a dashed outline. No Before side: there was no concrete need, and `chd export` of the earlier version gives that picture. A changed note shows its changed lines, not the whole note. Notes and labels of a pull request are untrusted input to the page. CI compares the data-flow diagram with the pull request's base and uploads the page as a second artefact, skipped when the diagram has not changed or the base has none; `chd diff --exit-code` exits 1 for a change and 3 for a version it could not read, and the job tells them apart. `actions/checkout` and `actions/setup-node` moved to v7. The rule behind the look is [ADR 0201](../decisions/0201-the-app-is-the-reference-for-every-view-of-a-diagram.md). Not included: an export from the app's compare window, and reverting. Seen working on its pull request by the maintainer.

### 0242: A diff as SVG and PNG

*Done* (2026-12-26, for 0.22.0). `chd diff --format svg|png`, and `diff_diagrams` with `format` (and `save`), write what changed as a still picture: one marked drawing, as in the compare window, with the legend above it and the change list beside it. Not two versions side by side: the window has one drawing ([ADR 0201](../decisions/0201-the-app-is-the-reference-for-every-view-of-a-diagram.md)), and two would each be half the size; accepted with it, an element replaced by another in the same place is drawn under it. The PNG is drawn from the SVG, so an assistant can look at it. The pull request run uploads both beside the HTML page.

### 0243: Links from notes to elements

*Done* (2026-12-26, for 0.23.0). A note links to an element, a connection or a visibility set of its diagram with ordinary Markdown, `[text](#<id>)`, and `/note` after the id opens that element's note (docs/file-format.md, "Links in notes"). Pointing outlines the target and a click pans to it, keeping zoom and selection; a link that leads nowhere is greyed and `chd validate` warns about it; a hidden target gives a warning and no visibility changes. **Copy link** writes the Markdown, and elements copied together keep their links among themselves. The links work in the HTML page. A linked note opens in the dock: opening it in a window of its own was tried and dropped, so that only Undock makes a window. Notes, and only notes, can be undocked into windows inside the app, several at once and without tabs. OS windows were not tried: Electron lets the page open a blank window and draw into it, which needs the window-open guard to allow that one kind ([ADR 0112](../decisions/0112-electron-hardening-sandbox-and-navigation.md)) and every panel moved there audited for its use of `window` and `document`. A cut and paste gives new ids, so links to the moved elements go dead (accepted). Broken links are not listed in Diagnostics.

### 0244: Visibility sets in the HTML export

*Done* (2026-12-25, for 0.22.0). The exported HTML page lists the visibility sets, ticked as the diagram opens, and hides by the same rule as the app (an element is visible while any of its sets is shown), so the capability map can be filtered without the app ([ADR 0201](../decisions/0201-the-app-is-the-reference-for-every-view-of-a-diagram.md)). What is hidden when the page is made is left out, and highlights that are on then are on in the page. The panel's list of what is in each set is not on the page, only its count; stories are not part of it, and the diff page has no sets, as the compare window has none.

### 0155: End-to-end and undo tests

*Done* (confirmed 2026-12-30, for 0.25.0). One test per row of the undo list in the real `Canvas` in jsdom, and tests that drive the built app with Playwright (a development dependency): a note through two renames, reopening, SVG export in both themes, and each kind of gesture with undo. CI runs them on Linux and Windows. What undo does not do yet is marked so in the tests, which fail the day it works. They found five kinds of drag that took an undo step for every mouse move.

### 0249: Review the architecture

*Done* (2027-01-01). The architecture was judged against the purpose, the design principles and the decisions, from a model of fifteen [subdomains](0249-subdomains.md) agreed first; the [findings](0249-findings.md) came from reading the code, nothing was run. Of twelve, eleven were marked do and one later (how links are followed, [0258](epics/later/0258-one-way-to-follow-links.md)). They became entries in [fixes](fixes.md) and epics 0251 to 0256; no code was changed here. The code pass became an epic of its own ([0257](epics/0257-review-the-code.md)). Settled on the way: the security matrix's hidden rows and columns stay saved, and a text element has no note and no link.

### 0252: One answer to "what have I changed?"

*Done* (2027-01-02, for 0.25.0). The changes side panel and its own comparison are gone. **View → Changes → Changes since last save…** opens the compare window, and the close prompt uses the same engine (`shared/compare`), so neither can say nothing changed when something did. "Review changes on disk" left the menu; the button on the banner stays. An element only moved or restyled is counted, not listed, so it cannot be put back on its own from there.

### 0256: The store decides what a change is

*Done* (2027-01-02, for 0.25.0). One place defines a change and a step to undo: the store that holds the diagram. Scattered calls to mark it unsaved are gone, and a write without an undo step states why. Testing by hand added two things: undoing back to the saved version clears the unsaved mark, and the review of a file changed outside the app offers no revert, which did nothing there (picking what to keep is parked as [0260](epics/later/0260-pick-what-to-keep-from-an-outside-change.md)).
