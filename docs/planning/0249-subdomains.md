# The subdomains of the application

Working note for [epic 0249](epics/0249-review-the-architecture-and-the-code.md). **Agreed with the maintainer 2026-12-31 and 2027-01-01.** The findings are judged against it.

Built from the [purpose and principles](../architecture/overview.md) and the [decisions](../decisions/) first; the code was placed into it afterwards. A subdomain is a purpose the application serves, not a folder, and is named for that purpose. The code was placed by its folders, its imports and a reading of selected files, not by reading every file.

## The model

The names are the maintainer's. The question is how the review checks each one.

| | Subdomain | Was called | The question it answers | Grounded in |
|---|---|---|---|---|
| **What a diagram says** | | | | |
| 1 | Enabling dense diagrams through a small set of clearly defined, carefully chosen foundations | The diagram | Which parts, rules and limits is a diagram made of, are they few and clear, and what does its file mean, now and in other versions? | 0005, 0008, 0012, 0017, 0029, 0080, 0086, 0118, [file format](../file-format.md) |
| 2 | Giving depth on demand | Context behind an element | What more is there to know about this element, and how easily do I get to it? | 0005, 0017, 0022, 0055, 0082 |
| 3 | Keeping linked diagrams consistent | Tags pushed and pulled between diagrams | How do a diagram and the ones it links to come to require the same tags? | 0022, 0115, 0118, [glossary](../architecture/glossary.md) (Required tags) |
| 4 | Getting it across to an audience | Views, Presentation | What does this audience need to see now, to understand it, with or without its author there? | 0025, 0033, 0194, [README](../../README.md), [glossary](../architecture/glossary.md) (Edge direction set) |
| **How it looks** | | | | |
| 5 | Making dense information easy to process | Drawing | How much can the picture say and still be easy to take in? | 0031, 0124, 0188, 0201 |
| 6 | Showing diagrams wherever they're needed | Exports | Can it be seen where it is needed, a wiki or a pipeline included, without the app? | 0124, 0201, [exports](../architecture/export.md) |
| **How it changes** | | | | |
| 7 | Making sure the same action gives the same result | The rules of a change | Does adding, connecting, nesting, removing or laying out do the same to a diagram, whoever asks? | 0012, 0019, 0022, 0138, 0175 |
| 8 | Giving the author control over what the layout means | The editor | Can a person place and shape things to carry a meaning no automatic layout knows, and take it back? | 0016, 0017, 0019, 0054, 0202 |
| 9 | Giving assistants the right tools to work well and safely | The assistant's way in | Do the tools make it easy for an assistant to do it right, and hard to do harm? | 0103, 0106, 0109, 0110, 0138, 0169, 0175 |
| **How it is judged** | | | | |
| 10 | Guiding the author towards quality | Checks | What is wrong, and what is allowed but could be better? | 0131, 0138, 0147 |
| 11 | Understanding what changed | Review of a change | What changed in what it says, and can one change be put back? | 0132, 0142 |
| **How it is kept** | | | | |
| 12 | Keeping the user informed and in control | Work on disk | Does the person always know what happens to their work, in the window and in the files, in time to act? | 0023, 0040, 0109 |
| **Around it** | | | | |
| 13 | Letting the tool adapt to how you work | The person's application | Is only that fixed which guides towards quality or which the design requires? | 0023, 0052, 0053 |
| 14 | Giving you a platform you can trust | The trust boundary | Is the information in the files safe: nothing sent, dangerous content cleaned, access limited to what the person allows? | 0112, 0113, 0115, 0188 |
| 15 | Making the tool useful at every level of skill | (new) | Does it start as boxes and arrows, and give more only to those who go looking for more? | 0054, [principles](../architecture/overview.md) |

Releasing and installing the app ("Delivery") was the fifteenth and was dropped: it is done to the application and is not something the application is for. It is internal engineering, grounded in 0011, 0106, 0111 and 0139, and is still looked at.

**Which way they may depend.** The documents imply this order; none states it, and 0125 leaves imports between features unrestricted. "What a diagram says" depends on nothing else. Drawing (5) depends on it. The rules of a change (7), checks (10), review (11) and exports (6) depend on those two. The editor (8), the assistant's tools (9) and work on disk (12) use all of them, and nothing in them depends back. Trust (14) is a set of rules the others call. Skill level (15) is a rule about the others more than a part with code of its own.

## Where the code is

Folder names are the feature names used in `shared/`, `renderer/src/` and `main/`.

| | Code |
|---|---|
| 1 | `shared/diagram`, every `schema.ts`, `shared/stencils` (kinds), `shared/nodes`, `shared/appVersion.ts`; hierarchy repair in `renderer/canvas/hierarchy.ts`; to and from the file in `renderer/document/diagramConversion.ts` |
| 2 | `notes`, `references`, `links`, `threat-matrix` (the scores summed through links included); `tagging` (metadata, required tags) |
| 3 | `main/tagging/requiredTags.ts`, `shared/tagging/cascade.ts`, `renderer/tagging/useTagCascade.ts` |
| 4 | `legend`, `visibility`, `stories`, `search` (through links included); `tagging` (highlights); edge direction sets in `renderer/edges`; the matrix in `threat-matrix` |
| 5 | `shared/geometry`, `styling`, `icons`, `portals`, `crossings`; `shared/edges` (labels); in `shared/export`: `model`, `appearance`, `textLayout`, `color`, `markerShapes`; the components in `renderer/nodes` and `renderer/edges` |
| 6 | the rest of `export`; `src/cli/pngRender.ts` |
| 7 | `shared/edit`, `shared/layout` (layered and nested), `shared/edges/carryPoints.ts`, `shared/bulk-create`; for the person, `containerRemoval`, `hierarchy`, `clipboard`, `nodeFields` and `resetElement` in `renderer/canvas`, and parts of `Canvas.tsx` |
| 8 | `renderer/canvas` (the store and undo included), `alignment`, `layers`, `palette`, `properties`, `diagram-settings`, `history`, `bulk-create` (dialog) |
| 9 | `extension/`, `src/cli` (each command a thin front door to the subdomain it serves), `resources/cli`, `resources/ai`, `ai` |
| 10 | `conformance`, `diagnostics`, `renderer/layout`, `shared/layout/labelClearance.ts`, `shared/edit/inspect.ts` and `edgeRouting.ts`, the skill's `validate_chd.mjs` |
| 11 | `compare`, `shared/document/changesSinceSave.ts`, `renderer/document/ChangesPanel.tsx`, `renderer/history` (comparing a step) |
| 12 | `document`, `main/windows.ts` (one window per file), `log` |
| 13 | `preferences`, `settings`, `features` (betas), `firstStart` |
| 14 | `src/preload`, `main/offline*.ts`, `navigationGuard.ts`, `containedPath.ts`, `shared/icons/cleanIcon.ts`, `extension/lib/fileRules.mjs` and `guardedFs.mjs`, `removeData` |
| 15 | `glossary`; `examples/`, the tutorial and `docs/getting-started.md`; the command palette |
| Internal | `scripts/`, `build/`, `electron-builder.yml`, `main/firstStart/chdLink.ts`; the frame every feature is put into: `renderer/src/ui`, `MenuBar`, `useMenus`, `commands`, the docks |

`Canvas.tsx` belongs to 8 by its purpose. By its imports it touches nearly every subdomain that has a renderer side.

## What does not fit

Noted only: what each costs, and whether it matters, is for the findings.

1. **Drawing (5) has no home of its own.** The documents describe it as part of the export (0124) or as a principle (0201). In the code its rules are in `shared/export`, and the canvas, the checks, the rules of a change and `shared/edges` import them from there.
2. **The rules of a change (7) exist twice,** against the principle settled below. The editor and the assistant's operations share pieces (connection points, layout, tag seeding, carried bend points), but in the app only the tidy-up imports `shared/edit`. 0138 accepts "a second path for edits that must produce what the editor would", so the decision and the principle have to be brought together too.
3. **Three features follow links, each in its own way:** tags pushed and pulled (one level), security scores and search (the whole tree). 0005 says how a link works, and no document says how the tree is followed.
4. **What makes a diagram valid is kept with the assistant's material.** The validator is a script in the skill. The app does not run it.
5. **Some disk code is shared, but has no shared place.** `containedPath` and the git reader are in `main/`, and the command line and the extension import them from there. `shared/` may not hold them (0125: no Node), and the documents describe `main/` as the Electron process.
6. **The common words stop short of the model.** The glossary has no entry for behaviour, visibility set, story, reference image or security matrix.
7. **The default edge direction set and the one shown are the same field** (`activeEdgeDirectionSetId`), against the rule for views settled below: switching the view changes the default for everyone who opens the file, and marks the diagram as changed (0040). The file format already describes the field as the reading to show on open. Highlights and visibility sets follow the rule (0025, 0194). The rows and columns hidden in the security matrix are saved too, by 0082; whether the rule covers them is not settled.

Features such as portals, reference images, search and creating from a table are grounded in the README, the capability map or the file format and not in an ADR. That is as the [ADR rules](../decisions/README.md) want it, and none of them looks out of place against the purpose.

## What was settled

1. **The names say what a subdomain is for,** not what it is. They are for this model only: the code and the app keep their words, "view" included.
2. **The tree of linked diagrams is part of 2,** and pushing and pulling tags is a subdomain of its own (3), since it is what changes diagrams other than the open one. In the code only the push does: a pull reads the linked diagrams and changes the open one, creating a linked diagram and Save As write new files, and security scores and search only read.
3. **There is one set of rules for a change** (7), as a base principle, with a person and an assistant as two ways in (8, 9). An assistant uses the same code as a person does by hand, so that a rule is written once and a test of it covers both. Where that is not possible a difference is accepted, and kept as small as it can be.
4. **The security scores are context** (2) and the matrix is a view of them (4), for now. A later security view may be something else, and the model changes then.
5. **Edge direction sets are views** (4). A person picks one to see how data flows through an architecture, or who invokes what. A metamodel names the view its rules are read in (0131).
6. **The rule for views,** for highlights, visibility sets and edge direction sets: each has two parts. What defines the view (the tag and how its highlight looks, the set and what is in it, the direction of each edge) is saved in the file. Which one is shown now belongs to the session and is not saved. A diagram opens in the default: no highlight on and no visibility set hidden. Edges always have to be shown in some direction, so for direction sets the author chooses the default, and that choice is saved.
7. **9 gives good tools and 10 gives advice:** 10 is the mentor looking over the author's shoulder, whoever the author is.
