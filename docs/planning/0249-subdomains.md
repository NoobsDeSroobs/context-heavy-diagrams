# The subdomains of the application

Working note for [epic 0249](epics/0249-review-the-architecture-and-the-code.md). **Agreed with the maintainer 2026-12-31, except the list and its names, which are still open.** The findings come after that.

Built from the [purpose and principles](../architecture/overview.md) and the [decisions](../decisions/) first; the code was placed into it afterwards. A subdomain is a question the application has to answer, not a folder. The code was placed by its folders, its imports and a reading of selected files, not by reading every file.

## The model

| | Subdomain | The question it answers | Grounded in |
|---|---|---|---|
| **What a diagram says** | | | |
| 1 | The diagram | What is a diagram made of, and what does its file mean, now and in other versions? | 0005, 0008, 0012, 0017, 0029, 0080, 0086, 0118, [file format](../file-format.md) |
| 2 | Context behind an element | What is known about this element that the picture does not show, the diagram it links to included? | 0005, 0017, 0022, 0055, 0082 |
| 3 | Tags pushed and pulled between diagrams | How do a diagram and the ones it links to come to require the same tags? | 0022, 0115, 0118, [glossary](../architecture/glossary.md) (Required tags) |
| 4 | Presentation | What does this audience need to see now, to understand it, with or without its author there? | 0025, 0033, 0194, [README](../../README.md), [glossary](../architecture/glossary.md) (Edge direction set) |
| **How it looks** | | | |
| 5 | Drawing | Where is everything, and what does it look like? | 0031, 0124, 0188, 0201 |
| 6 | Exports | How does the drawing leave the app? | 0124, 0201, [exports](../architecture/export.md) |
| **How it changes** | | | |
| 7 | The rules of a change | What does adding, connecting, nesting, removing or laying out do to a diagram, whoever asks? | 0012, 0019, 0022, 0138, 0175 |
| 8 | The editor | How does a person make a change, and take it back? | 0016, 0017, 0019, 0054, 0202 |
| 9 | The assistant's way in | How does an assistant or a script make the same change, and learn how? | 0103, 0106, 0109, 0110, 0138, 0169, 0175 |
| **How it is judged** | | | |
| 10 | Checks | Is it well-formed, does it follow its rules, can it be read? | 0131, 0138, 0147 |
| 11 | Review of a change | What changed in what it says, and can one change be put back? | 0132, 0142 |
| **How it is kept** | | | |
| 12 | Work on disk | Is the person's work safe, in the window and in the files? | 0023, 0040, 0109 |
| **Around it** | | | |
| 13 | The person's application | What does this person's app look like, offer and remember? | 0023, 0052, 0053, 0054 |
| 14 | The trust boundary | What may a file, a note, an icon or a window never do? | 0112, 0113, 0115, 0188 |
| 15 | Delivery | How does it reach a machine, and leave it? | 0011, 0106, 0111, 0139 |

**Which way they may depend.** The documents imply this order; none states it, and 0125 leaves imports between features unrestricted. "What a diagram says" depends on nothing else. Drawing depends on it. Rules of a change, checks, review and exports depend on those two. The editor, the assistant's way in and work on disk use all of them, and nothing in them depends back. The trust boundary is a set of rules the others call.

## Where the code is

Folder names are the feature names used in `shared/`, `renderer/src/` and `main/`.

| | Subdomain | Code |
|---|---|---|
| 1 | The diagram | `shared/diagram`, every `schema.ts`, `shared/stencils` (kinds), `shared/nodes`, `shared/appVersion.ts`; hierarchy repair in `renderer/canvas/hierarchy.ts`; to and from the file in `renderer/document/diagramConversion.ts` |
| 2 | Context | `notes`, `references`, `links`, `threat-matrix` (the scores summed through links included); `tagging` (metadata, required tags) |
| 3 | Tags between diagrams | `main/tagging/requiredTags.ts`, `shared/tagging/cascade.ts`, `renderer/tagging/useTagCascade.ts` |
| 4 | Presentation | `legend`, `visibility`, `stories`, `search` (through links included); `tagging` (highlights); edge direction sets in `renderer/edges`; the matrix in `threat-matrix` |
| 5 | Drawing | `shared/geometry`, `styling`, `icons`, `portals`, `crossings`; `shared/edges` (labels); in `shared/export`: `model`, `appearance`, `textLayout`, `color`, `markerShapes`; the components in `renderer/nodes` and `renderer/edges` |
| 6 | Exports | the rest of `export`; `src/cli/pngRender.ts` |
| 7 | Rules of a change | `shared/edit`, `shared/layout` (layered and nested), `shared/edges/carryPoints.ts`, `shared/bulk-create`; for the person, `containerRemoval`, `hierarchy`, `clipboard`, `nodeFields` and `resetElement` in `renderer/canvas`, and parts of `Canvas.tsx` |
| 8 | The editor | `renderer/canvas` (the store and undo included), `alignment`, `layers`, `palette`, `properties`, `diagram-settings`, `history`, `bulk-create` (dialog) |
| 9 | The assistant's way in | `extension/`, `src/cli` (each command a thin front door to the subdomain it serves), `resources/cli`, `resources/ai`, `ai` |
| 10 | Checks | `conformance`, `diagnostics`, `renderer/layout`, `shared/layout/labelClearance.ts`, `shared/edit/inspect.ts` and `edgeRouting.ts`, the skill's `validate_chd.mjs` |
| 11 | Review | `compare`, `shared/document/changesSinceSave.ts`, `renderer/document/ChangesPanel.tsx`, `renderer/history` (comparing a step) |
| 12 | Work on disk | `document`, `main/windows.ts` (one window per file) |
| 13 | The person's application | `preferences`, `settings`, `features` (betas), `glossary`, `log`, `firstStart`, `renderer/src/ui`, the root files (`MenuBar`, `useMenus`, `commands`, `CommandPalette`, the docks, the dialogs) |
| 14 | Trust boundary | `src/preload`, `main/offline*.ts`, `navigationGuard.ts`, `containedPath.ts`, `shared/icons/cleanIcon.ts`, `extension/lib/fileRules.mjs` and `guardedFs.mjs` |
| 15 | Delivery | `scripts/`, `build/`, `electron-builder.yml`, `removeData`, `main/firstStart/chdLink.ts` |

`Canvas.tsx` belongs to the editor by its purpose. By its imports it touches nearly every subdomain that has a renderer side.

## What does not fit

Noted only: what each costs, and whether it matters, is for the findings.

1. **Drawing has no home of its own.** The documents describe it as part of the export (0124) or as a principle (0201). In the code its rules are in `shared/export`, and the canvas, the checks, the rules of a change and `shared/edges` import them from there.
2. **The rules of a change exist twice,** against the principle settled below. The editor and the assistant's operations share pieces (connection points, layout, tag seeding, carried bend points), but in the app only the tidy-up imports `shared/edit`. 0138 accepts "a second path for edits that must produce what the editor would", so the decision and the principle have to be brought together too.
3. **Three features follow links, each in its own way:** tags pushed and pulled (one level), security scores and search (the whole tree). 0005 says how a link works, and no document says how the tree is followed.
4. **What makes a diagram valid is kept with the assistant's material.** The validator is a script in the skill. The app does not run it.
5. **Some disk code is shared, but has no shared place.** `containedPath` and the git reader are in `main/`, and the command line and the extension import them from there. `shared/` may not hold them (0125: no Node), and the documents describe `main/` as the Electron process.
6. **The common words stop short of the model.** The glossary has no entry for behaviour, visibility set, story, reference image or security matrix.
7. **The default edge direction set and the one shown are the same field** (`activeEdgeDirectionSetId`), against the rule for views settled below: switching the view changes the default for everyone who opens the file, and marks the diagram as changed (0040). The file format already describes the field as the reading to show on open. Highlights and visibility sets follow the rule (0025, 0194). The rows and columns hidden in the security matrix are saved too, by 0082; whether the rule covers them is not settled.

Features such as portals, reference images, search and creating from a table are grounded in the README, the capability map or the file format and not in an ADR. That is as the [ADR rules](../decisions/README.md) want it, and none of them looks out of place against the purpose.

## To agree

1. **Are these the right fifteen,** with the right names? The fourth was called Views; the maintainer named it Presentation 2026-12-31, for its purpose: giving an audience what it needs to understand the diagram. A story that shows an architecture evolve does that and is not a view. The name is for this model only, and the code keeps "view". The rest of the list is still open.
2. **Is the tree of linked diagrams a subdomain,** or a part of context (2)? Settled 2026-12-31: the tree is context, and pushing and pulling tags is a subdomain of its own (3), since it is what changes diagrams other than the open one. In the code only the push does: a pull reads the linked diagrams and changes the open one, creating a linked diagram and Save As write new files, and security scores and search only read.
3. **Is there one set of rules for a change** (7), with a person and an assistant as two ways in (8, 9)? Settled 2026-12-31: yes, as a base principle. An assistant uses the same code as a person does by hand, so that a rule is written once and a test of it covers both. Where that is not possible a difference is accepted, and kept as small as it can be.
4. **Is the security matrix context** (2), with the matrix as a view of it? Settled 2026-12-31: yes, for now. A later security view may be something else, and the model changes then.
5. **Are edge direction sets part of what the diagram says** (1), or a view, so presentation (4)? Settled 2026-12-31: a view. A person picks one to see how data flows through an architecture, or who invokes what. A metamodel names the view its rules are read in (0131).

   **The rule for views,** settled the same day for highlights, visibility sets and edge direction sets: each has two parts. What defines the view (the tag and how its highlight looks, the set and what is in it, the direction of each edge) is saved in the file. Which one is shown now belongs to the session and is not saved. A diagram opens in the default: no highlight on and no visibility set hidden. Edges always have to be shown in some direction, so for direction sets the author chooses the default, and that choice is saved.
