# Known issues and challenges

A running log of real bugs and hard problems found during development — not a bug tracker for open work (that's `docs/planning/epics/`), but a lookup table: if something looks familiar, check here first before re-diagnosing it from scratch. Each entry has the symptom, the actual root cause (often not what it looked like at first), and how it was resolved or why it's still open.

Add an entry whenever a bug takes real investigation to track down, or a design turns out to have a real, recurring class of failure — not for routine typos or errors caught immediately. Solved entries are kept short (symptom, cause, fix, lesson); Open and Worked-around entries keep their full reasoning.

## Status legend

- **Solved** — root cause fixed, shouldn't recur.
- **Worked around** — mitigated or narrowly patched, but the underlying cause is still there; a broader version of the problem could resurface.
- **Closed** — investigated and not a defect to fix: not reproducible, explained, or accepted by design. The entry says why and what would reopen it.
- **Open** — known, not blocking, deliberately not fixed yet. Has a documented direction to revisit if it becomes a real complaint.

## Open and worked-around at a glance

- [Dragging got heavier in a diagram of more than about 200 drawn elements](#dragging-got-heavier-in-a-diagram-of-more-than-about-200-drawn-elements) — Solved (every node and edge was drawn again on each move because a prop or a context value changed identity).
- [An edge that names a connection point its node does not have is not drawn](#an-edge-that-names-a-connection-point-its-node-does-not-have-is-not-drawn) — Worked around (the validator reports it; the compare window works around it for its own copy).
- [The installer's PATH step waits for every window that does not answer](#the-installers-path-step-waits-for-every-window-that-does-not-answer) — Open, measured in the test only.
- [Alt+drag duplicate may be swallowed by Linux window managers](#alt-drag-duplicate-may-be-swallowed-by-linux-window-managers) — Open, untested on Linux.
- [A colour typed in light mode comes back changed (the theme flip is not exactly reversible)](#a-colour-typed-in-light-mode-comes-back-changed-the-theme-flip-is-not-exactly-reversible) — Won't fix.
- [A native confirm() dialog left `<select>` elements unresponsive afterward](#a-native-confirm-dialog-left-select-elements-unresponsive-afterward) — Worked around.
- [Clicking a container selects a different container that visually encloses it](#clicking-a-container-selects-a-different-container-that-visually-encloses-it) — Worked around.
- [`validate` and `check` read as the same thing, and are not](#validate-and-check-read-as-the-same-thing-and-are-not) — Worked around (descriptions say which question each answers).
- [An edge with waypoints vanishes while most of it is in view](#an-edge-with-waypoints-vanishes-while-most-of-it-is-in-view) — Open, accepted above 400 elements (a smaller diagram is drawn whole).
- [Files made with the assistant tools open as unsaved](#files-made-with-the-assistant-tools-open-as-unsaved) — Open (each new example needed a script).
- [Dragging inside nested containers moves the element to the outermost one](#dragging-inside-nested-containers-moves-the-element-to-the-outermost-one) — Solved (the innermost container is taken).

---

## An installed Linux build has no icon

**Status:** Solved.

**Symptom:** after installing on Linux the app menu shows no icon, or a generic one.

**Cause:** electron-builder installs a lone `build/icon.png` as it is, at `hicolor/1024x1024/apps/`. The hicolor icon theme lists nothing above 512 px, so the file is never looked up.

**Fix:** `npm run icons` also writes `build/icons/` with one PNG per size up to 512 px, which electron-builder takes first. `desktopName` in `package.json` makes the running window carry the same name as the desktop entry.

## On Linux, `.chd` files open in the app but show a generic document icon

**Status:** Solved (the icon declaration is seen to work on Ubuntu).

**Cause:** a file's icon on Linux comes from its MIME type, and electron-builder declares the type with `<icon name="x-office-document"/>`. The system's database also gives `*.chd` to MAME disk images (`application/x-mame-chd`).

**Fix:** `build/linux/mime.xml` adds to the type: the app's icon, and a content rule that picks our type for a diagram. It must be installed under a name that sorts after electron-builder's file, or the generic icon wins.

## Dragging inside nested containers moves the element to the outermost one

**Symptom:** an element drawn inside an inner container is stored as a child of an outer one, so it reads as outside the inner boundary. Nothing looks different on the canvas; `inspect` and `diff` show the wrong parent.

**Cause (from the code):** `onNodeDragStop` in `src/renderer/src/canvas/Canvas.tsx` takes the first intersecting container, and nodes are sorted parents first, so the first is the outermost.

**Status:** Solved (2026-12-26). Dragging and dropping both take the innermost container that holds the element (`containerHolding` in `src/renderer/src/canvas/hierarchy.ts`); a container the dragged one covers is no longer taken as its parent. A file saved with the wrong parent keeps it until the element is moved again.

---

## Dragging got heavier in a diagram of more than about 200 drawn elements

**Status:** Solved (2026-11-30)
**Found:** 2026-11-29, dragging containers in a generated diagram of 342 elements in the dev server (4 fps; React's development build is much slower than the production one)

**Symptom:** moving a container or an element got less smooth as the diagram grew. In the production build it was 15 to 18 fps at 342 elements and acceptable in an installed app; in the dev server it was unusable. Panning and zooming were fast.

**Cause:** on every step of a drag every node and every edge rendered about twice, not only the ones that moved. React Flow hands some props straight to each node and edge, and a context reaches each of them, so a prop or a context value that is a new function or object on every render of the canvas defeats `memo` for all of them. Four of them were: the two node mouse handlers (inline arrows), the edge context-menu handler (a `useCallback` over `nodes` and `edges`), the delete-key array (a literal) and the `peekBindings` object in `DiagramContext` (a new object on each render of `useNotesPeek`). Counted with a stand-in for the React DevTools hook (which components render per step) and a spy on the `<ReactFlow>` props and the context value (which keys changed identity). Before: about 390 edge and 255 entity renders per step at 342 elements; after: 22 edge renders and a few entities, the ones that moved. Measured with real mouse events on a production build before the fix: Measured with real mouse events on a production build: 211 fps at 92 elements, 193 at 154, 60 at 216, 22 to 33 at 247 and 15 to 18 at 342, a cost that grows faster than the number of elements. About 15% of the time at 342 elements is one selector: every edge's `EdgeLabelRenderer` runs `domNode.querySelector(...)` on every store update. Drawing only the window (30 nodes) drags at 240 fps, but a diagram of up to 400 elements is drawn whole, and the zoomed-out overview mounts everything anyway.

**Resolution:** the handlers are stable (`useEventCallback`, `useCallback`), the delete keys a constant, `useNotesPeek` returns one memoised `bindings` object, and the edge labels are drawn through one shared target (`edges/EdgeLabels.tsx`) instead of one `querySelector` per edge. At 342 elements a drag is now about 200 fps (from 15 to 18), at 533 about 110 to 130, and at 1,043 about 20 to 27 (everything drawn). When a drag gets slow again, look first for a prop or a context value that changes identity on every render.

**References:** `src/renderer/src/canvas/culling.ts`, `src/renderer/src/canvas/Canvas.tsx` (`onNodeDrag`), `docs/architecture/performance.md`; the measurements and the harness are on the branch `perf/0215-harness` (`.perf/drag-results.md`)

---

## Files made with the assistant tools open as unsaved

**Status:** Open (2026-11-28)
**Found:** 2026-11-28, running the example suite on diagrams made with `chd edit`

**Symptom:** a diagram made with the edit operations opens in the app and asks to be saved, with nothing changed; the "opens without needing to be saved" test names what was added ("49 added" on one file).

**Cause:** the app repairs three things on load that the edit operations do not write: a file with a required tag is repaired unless it also has a highlight for the tag's no-value (`null`); a file with two or more edge direction sets unless every edge has a record for each set; a file with one edge direction set unless it also names the active set (`activeEdgeDirectionSetId`).

**Direction:** either the operations write what the app expects (`set_required_tag` adding the no-value highlight, the direction operations writing a record for every edge and the active set), or the load stops treating those as a change to save. Not decided. Until then a new example is checked with the walking test, and the features sheet needed a script for its direction sets and icons.

**References:** `src/renderer/src/canvas/Canvas.test.tsx` (the walk over `examples/`)

---

## A connection point was drawn but could not be connected, and removing points lost edges

**Status:** Solved (2026-11-17)
**Found:** 2026-11-17 by the maintainer, on an element with three points on its left side and four edges

**Symptom:** raising the number of points on a side from three to four, the third point could not be used: the edge skipped to the fourth or sat on the second. Five points worked again. Lowering the count to one removed two of the four edges.

**Cause:** two separate faults in the count change. (1) A new point's id came from a counter that starts at 1 in every session, while a saved diagram already holds `cp-1`, `cp-2`; two points with one id make React Flow keep one handle, so the other is drawn but not connectable. (2) Removing several points handed each one's edges to the point before it, and that point went next; the edges were handed once, so they kept a handle that no longer existed.

**Fix:** a new point takes the lowest `cp-N` nobody on the element has, and a removed point maps to the point that is left at the end. A diagram already saved with two points of one id keeps them; the fix does not repair it.

**Lesson:** an id made by a counter in memory is only unique within a session; take it from what the file holds.

**References:** `src/renderer/src/nodes/connectionPoints.ts` (`freshPointId`, `setSideCustomPointCount`), `connectionPoints.test.ts`

---

## The node tests failed in a batch with EPERM on a CLI bundle (Windows)

**Status:** Solved (2026-11-16)
**Found:** 2026-11-16, when a run of `npm run test:node` failed 19 to 23 tests and passed on the next

**Symptom:** a whole group of CLI tests fail at once with `EPERM: operation not permitted, rename '...check.mjs.<pid>.tmp' -> '...check.mjs'`, and `resources/cli/*.tmp` files are left behind. The next run passes.

**Cause:** several test files rebuild the same bundle in separate processes while others run it. Windows will not rename a file over one another process has open. The rename was atomic on purpose (a reader never sees half a file) but had no answer to being refused.

**Fix:** `scripts/build-cli.mjs` writes nothing when the bundle is byte-identical, tries the rename again for up to two seconds on EPERM, EBUSY or EACCES, and removes its temp file whatever happens. Linux never had the problem, since a rename over an open file is allowed there.

**References:** `scripts/build-cli.mjs` (`buildAtomically`)

---

## The installer's PATH step waits for every window that does not answer

**Status:** Open (found 2026-11-16, measuring why `npm test` took five and a half minutes)

**Symptom:** each test of the installer's PATH functions that wrote the registry took 46 s; the two that wrote nothing took 0.1 s.

**Cause:** after a change the functions broadcast "environment changed" (`SendMessage` to `HWND_BROADCAST`, `/TIMEOUT=5000`). The timeout is per top-level window, so nine windows that did not answer cost 9 × 5 s. In the test the broadcast says nothing (a scratch key), so the test now defines `CHD_NO_BROADCAST`, and the suite runs in about a second.

**Not fixed:** the real installer makes the same call, so on a desktop with unresponsive windows the PATH checkbox may make the install wait up to that long. Not measured there. Direction: a shorter timeout, or `SendMessageTimeout` with `SMTO_ABORTIFHUNG` through the System plug-in, which skips a hung window instead of waiting on it.

**References:** `build/chdPath.nsh` (`ChdBroadcastEnvironment`), `scripts/installerPath.test.mjs`

---

## Adding an element made Undo stop working

**Status:** Solved (2026-11-26). The first symptom was reported on macOS and not reproduced there; the cause of the second was found with a stack trace on every snapshot.

**Symptoms:** (1) On macOS, Undo worked until an element was added; after that it did nothing, for the new element and for everything before it. (2) After renaming an element, the first Undo took the new name away, the second seemed to do nothing, and only the third went further.

**Causes:** (1) React Flow measures a freshly mounted node and reports a `dimensions` change with no `resizing` flag. `onNodesChange` counted that as a discrete edit, so adding a node took a second snapshot, taken before the node was measured. The 500 ms grace window after a load only covered loads and resets. (2) A label commit takes its own snapshot and then calls `updateNodeData`, which React Flow reports to `onNodesChange` as a `replace` change, which takes another. Both held the same graph. The comment saying `updateNodeData` bypasses `onNodesChange` was wrong for React Flow 12.11.

**Fix:** a `dimensions` change without `resizing` is never an edit (`classifyNodeChanges`); only a dragged resize carries the flag, and the grace window is gone. `pushSnapshot` does not push a graph that is already on top of the history. Lesson: classify a change by whether a person made it, not by its shape, and when history has a step that changes nothing, log a stack trace at every push.

**References:** `src/renderer/src/canvas/nodeChangeKind.ts`, `src/renderer/src/canvas/useHistory.ts`

---

## Changing only the capitals in a label deleted the element's note

**Status:** Solved (2026-12-30). Found while fixing a related overwrite; reproduced on Windows.

**Symptoms:** After renaming an element from, say, "api" to "API" and saving, its note file was gone. Windows and macOS only.

**Cause:** The note's file name follows the label, so the save copied the file to the new name and then removed the old one. Where the file system ignores capitals the two names are one file.

**Fix:** a change of capitals only is made by renaming the file, and nothing is removed afterwards. In the same pass, a note no longer replaces a file it was not read from.

**References:** `src/main/document/documentSaveExec.ts`, `documentSaveExec.test.mjs`

---

## A move made with the arrow keys was not saved

**Status:** Solved (2026-12-30). Found by reading the code. Undo still does not cover arrow moves.

**Symptoms:** After moving elements only with the arrow keys, closing did not ask, Save wrote nothing, and Ctrl+Z did not undo the move.

**Cause:** React Flow reports an arrow-key move as a `position` change with `dragging: false`, the same as a drag letting go, not one without the flag as the code and its test assumed. It was read as the end of a gesture, so no snapshot was taken and nothing marked the diagram changed.

**Fix:** any finished move marks the diagram changed. Lesson: a test that feeds a library's events by hand proves nothing about what the library sends; drive the real control.

**References:** `src/renderer/src/canvas/Canvas.tsx` (`onNodesChange`), `Canvas.editing.test.tsx`

---

## Putting nodes back outside a load adds a stray undo step

**Status:** Solved (2026-10-26)
**Found:** 2026-10-26, building "Reset to saved" in the changes panel

**Symptom:** after a reset, Ctrl+Z seemed to do nothing the first time, and Redo stayed off.

**Cause:** nodes built from a file have no measured size. React Flow measures them after they are set, and the editor counted that measuring as a discrete edit (`onNodesChange`), which pushed an extra undo snapshot and cleared Redo. A load silenced this for 500 ms, but nothing else did.

**Fix:** superseded: measuring is never an edit now, see "Adding an element made Undo stop working".

**References:** `src/renderer/src/canvas/nodeChangeKind.ts`

---

## An edge that names a connection point its node does not have is not drawn

**Status:** Worked around (found 2026-10-25, while building the compare window; the validator reports it since 2026-11-04)

**Symptom:** an edge is in the file and in the diagram's data but nothing is drawn, with only a console warning from React Flow (`Couldn't create edge for source handle id: "right"`, error 008). Eight edges in the gallery had this (repaired in the files since). A hand-written or assistant-written edge with no `sourceHandle`/`targetHandle` fails the same way.

**Cause:** every connection point is a handle with an id. A side with no stored points implicitly has one, named after the side (`right`); once a side has stored points (`cp-1`, `cp-2`) that implicit `right` handle is gone. An edge still saying `right` then points at nothing, and React Flow drops it silently. Nothing at load repairs this.

**Reported** as an error by the validator (the skill's script, `chd validate` and the MCP `validate_diagram` share one implementation), for an edge's own handles and for those inside its `directionSets`, so an assistant hears about it before the edge is lost. A trial run of an assistant had written such edges with nothing to say so.

**Worked around** in the compare window: its copy moves such an end to the nearest point the node has (`src/shared/compare/drawable.ts`), and says so, so the review never loses an edge. The editor and the exports still do not draw it.

**If it bites:** repair at load, as the container references are healed ([ADR 0012](decisions/0012-containers-are-connectable-not-rotatable-deletion-promotes-children-and-the-hierarchy-is-kept-honest.md)), reusing `makeEdgesDrawable`; a repair would count as a change to save ([ADR 0040](decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md)).

---

## Opening a diagram with highlight groups asks to save when it is closed

**Status:** Solved (2026-10-22, [ADR 0040](decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md))
**Found:** 2026-10-21 (a save-or-discard dialog after toggling the legend and a highlight)

**Symptom:** open an older diagram that has highlight groups (the gallery examples with highlights did), change nothing, close the window: the app asks whether to save. Toggling the legend, the highlights panel or a highlight was never the cause.

**Cause:** the automatic highlight resync (ADR 0025) runs while `Canvas.tsx` renders and calls `markDirty()` when it changes the catalog; for older files it adds the implicit "None" (`null`) entry or a newly allowed value. Every other repair at load (container references, required tags, security references) was silent, so the same kind of change sometimes asked to save and usually did not.

**Fix:** a diagram the load had to repair now always counts as changed (a comparison of what a save would write with what was read, in `loadDiagramIntoCanvas`), and the four example files that needed repairs were saved in sync. `Canvas.test.tsx` opens every example and fails if one would ask to save.

**References:** `src/renderer/src/canvas/Canvas.tsx` (`repairedOnLoad`), `src/renderer/src/canvas/Canvas.test.tsx`

---

## Alt+drag duplicate may be swallowed by Linux window managers

**Status:** Open, untested on Linux. The same applies to Alt+drag on an edge label; the label's slider in the properties panel does the same job without a modifier.
**Found:** 2026-09-24, while designing the duplicate-drag feature (not yet observed — no Linux machine available)

**Symptom (expected):** on Linux desktops where the window manager grabs Alt+drag to move windows (GNOME/Mutter, KDE/KWin and XFCE by default), the app never receives the Alt mouse-down, so Alt+drag duplicate does nothing and the whole window moves instead.

**Deliberately not fixed yet:** the author would rather not have OS-dependent hotkeys, so Alt ships on all platforms and this is logged as a potential problem to verify on a Linux machine.

**If it bites:** switch `DUPLICATE_DRAG_MODIFIER` in `src/renderer/src/canvas/useModifierDragDuplicate.ts` to `'ctrlKey'` (one line; also update the `create.duplicateDrag` label in `commands.ts`) — Ctrl+drag is not grabbed by those window managers and no click or hover use of it conflicts (but Ctrl+drag now also takes along the bend points nearest the dragged element; the two would need telling apart, for example Ctrl+Shift). Choosing the modifier per OS is the alternative the author wants to avoid. Also verify on Linux that `setMenuBarVisibility(false)` in `src/main/windows.ts` keeps Alt from revealing the native menu.

**References:**, `src/renderer/src/canvas/useModifierDragDuplicate.ts`

---

## A colour typed in light mode comes back changed (the theme flip is not exactly reversible)

**Status:** Won't fix (decided 2026-10-23). Measured 2026-10-17 (pre-existing; found while verifying the default look). It is cosmetic, only slightly off for saturated colours typed in light mode, the panel and the drawing agree, and nobody has been bothered by it; solving for the baseline would add colour-search code for no real gain. Revisit only if someone reports a colour that matters coming back wrong.

**Symptom:** in light mode, select an element, type `#ff0000` into a colour field, and the field settles on `#c83a2d`; the element is drawn that colour, not the red that was typed. Switching to dark mode shows `#9f0000` for the same stored value, and back to light shows `#c83a2d` again, so the panel and the drawing always agree with each other, just not with what was typed.

**Root cause:** an edit stores `themeAdaptiveColor(typed, theme)` (the dark-theme baseline) and the display flips it back. The flip mirrors lightness in Oklab and keeps hue and chroma; for a saturated colour the mirrored lightness falls outside the sRGB gamut and is clamped, so flipping twice does not return the original. Pale or low-chroma colours round-trip almost exactly; strong reds, blues and greens do not.

**Why it matters:** stored values are the dark baseline and light mode is a conversion of it, which is right, but the *edit* path in light mode must then find a baseline whose conversion equals what was typed, and today it only applies the forward flip.

**Direction considered:** solve for the baseline instead of flipping the typed value, e.g. search the stored-form colour whose light-mode conversion is closest to what was typed (hue and chroma fixed, lightness found numerically), or accept the typed value exactly in the current theme and store the nearest baseline. Needs a decision on how close is close enough, and a test over a grid of colours.

**References:** `src/renderer/src/styling/themeAdaptiveColor.ts`, `src/renderer/src/properties/PropertyPanel.tsx` (the `onChange` of each `ColorField`)

---

## A native confirm() dialog left `<select>` elements unresponsive afterward

**Status:** Worked around
**Found:** 2026-08-22, live testing

**Symptom:** after `AllowedValuesEditor`'s in-use warning (`window.confirm(...)`) was dismissed — confirmed or cancelled — every `<select>` in the Required Tags panel stopped opening on click. No console error.

**Root cause:** not understood at the Electron/Chromium level; a focus/interaction state left broken by the native dialog closing. The app uses `confirm()`/`alert()` successfully elsewhere, but none of those is immediately followed by opening a native `<select>` in the same still-open panel, which is probably what exposed it.

**Workaround:** replaced the native `confirm()` with an in-panel confirmation (the row being removed becomes an inline message plus Confirm/Cancel buttons). **Any feature that shows a native `confirm()`/`alert()` and then expects the user to keep using `<select>` elements in the same view should watch for this and prefer an in-app confirmation.**

**References:**, `src/renderer/src/tagging/RequiredTagsSection.tsx`

---

## Clicking a container selects a different container that visually encloses it

**Status:** Worked around, confirmed (2026-10-17). The z-inversion itself is a React Flow invariant and cannot be fixed; it is surfaced instead of silent.
**Found:** 2026-08-29, live use on a real Azure overview diagram

**Symptom:** two containers; the Layers panel shows A above B, but clicking A's visible area selects B.

**Root cause:** in the file, B is a **child** of A (`parentId`) but is the geometrically larger box that fully encloses A, so the data hierarchy is inverted relative to the visual nesting (B was resized past its parent; resizing doesn't un-parent). React Flow forces a child's effective z-index to at least `parentZ + 1` regardless of the explicit `zIndex` (`calculateChildXYZ` in `@xyflow/system`, kept even with `zIndexMode: 'manual'`), so B renders and hit-tests above A while this app's Layers panel, which reads raw `data.zIndex`, correctly says A is on top. Nothing reconciled the two.

**What was done (ADR 0012):** a standing Diagnostics advisory names both containers when a child extends outside its parent; the Layers panel keeps sorting on raw `data.zIndex` (that is what drag-to-restack edits) but marks rows where raw and effective order disagree (`in: <parent>` with a warning icon); a right-click **Detach from parent** is available on any nested node. Auto-un-parenting was declined (the child may overflow deliberately); load-time healing covers only dangling or cyclic `parentId`.

**References:**, [ADR 0012](decisions/0012-containers-are-connectable-not-rotatable-deletion-promotes-children-and-the-hierarchy-is-kept-honest.md), `src/shared/canvas/zIndexOrdering.ts`, `src/renderer/src/layers/LayerPanel.tsx`

---

## Details panel Markdown: tables (and other GFM syntax) rendered as literal text

**Status:** Solved (2026-09-05)

**Symptom:** a pipe table in a node's note `.md` showed as plain text in the preview.

**Cause:** pipe tables, strikethrough and `- [ ]` task lists are GitHub-Flavored Markdown extensions; `react-markdown` is CommonMark-only without `remark-gfm`, which was never wired in.

**Fix:** `remark-gfm` added to the notes panel's `ReactMarkdown`, plus `.notes-panel-preview table/th/td` styling (otherwise a correctly parsed table would have no visible grid and look like the same bug).

**References:** `src/renderer/src/notes/NotesPanel.tsx`, `src/renderer/src/assets/main.css`

---

## File → Recent Diagrams never reused an empty calling window

**Status:** Solved (2026-09-05)

**Symptom:** File → Open and drag-drop reuse an empty window; picking a recent diagram from an empty window opened a separate one.

**Cause:** `windows:openRecent` was modelled on link navigation (which deliberately never reuses the calling window) instead of on File → Open, although it is a top-level "open a diagram" entry point.

**Fix:** it now takes the same `callingWindowEmpty` flag as `windows:pickAndOpen` and passes the calling window as the reuse candidate.

**References:** `src/main/windows.ts` (`openOrFocusWindow`, `windows:openRecent`), [ADR 0023](decisions/0023-multi-window-diagram-model.md)

---

## Text nodes have zero internal padding — label touches the border, and clicking near the start grabs the node instead of placing a text cursor

**Status:** Solved, confirmed live (2026-10-17)

**Symptom:** a text node's label touched its left border, and clicking near the start of the text grabbed the node's edge instead of placing the cursor.

**Cause:** neither `.text-node` nor `.text-node-label` set any padding (entities already had `4px 8px`), and the `.chd` format has no padding field to work around it.

**Fix:** `padding: 8px` on `.text-node-label`; edit mode needed its own `.text-node-label-input` rule placed after the shared `.editable-label-input` (same specificity, source order wins).

---

## Text node content isn't clipped to its own box — a long label bleeds over whatever sits below it on canvas

**Status:** Solved, confirmed live (2026-10-17)

**Symptom:** a long text node label rendered taller than the node and covered shapes below it.

**Cause:** no node type clipped its content. `overflow: hidden` cannot go on `.text-node` itself because `NodeResizer`'s handles are DOM children that sit partly outside the box by design.

**Fix:** `max-height: 100%; overflow: hidden` on `.text-node-label` only (the percentage resolves because React Flow gives the node wrapper a definite height). Entity and container labels have the same latent gap and are left until reported.

---

## Legend line/shape swatches with no explicit `color` rendered completely invisible

**Status:** Solved, confirmed live (2026-10-17)

**Symptom:** a hand-authored legend entry without `color` drew nothing.

**Cause:** `LegendSwatch` set `stroke={entry.color}` / `background: entry.color` with no fallback; `undefined` means no stroke and a transparent background, not "use the default look" like every other styleable surface.

**Fix:** line swatches fall back to `var(--xy-edge-stroke-default)`, shape swatches to `var(--ev-c-gray-1)`.

---

## Default edge stroke (color and width) was React Flow's stock value, unreadable against this app's dark-theme canvas

**Status:** Solved for what was reported (the stroke is readable); the related blank-property-panel gap was fixed later (see "Property panel shows blank fields for style values that are unset")
**Found:** 2026-09-05

**Symptom:** an edge with no explicit `style.stroke` was hard to see, worst in dark theme.

**Cause:** the app never overrode React Flow's `--xy-edge-stroke-default` (`#3e3e3e` dark, `#b1b1b7` light) or its 1px default width.

**Fix:** per-theme overrides of the colour variables in `base.css` (lighter on dark, darker on light). Width could **not** be done with a CSS variable: `LabeledEdge.tsx` sets an inline `strokeWidth` unconditionally, and an inline style beats a custom property every time, so the JS constant went from 1 to 1.5. Later (2026-09-15) `stroke` was also made unconditionally inline (`DEFAULT_STROKE_COLOR`, kept equal to `base.css` by hand) because that asymmetry was also why the PNG arrowhead bug only hit unstyled edges.

**Lesson:** before a "default via CSS variable" change on a component, check whether the property is already set unconditionally inline.

**References:** `src/renderer/src/assets/base.css`, `src/renderer/src/edges/LabeledEdge.tsx`

---

## A hand-authored edge with no `type` field silently rendered as React Flow's built-in default edge, not this app's `LabeledEdge` — no style, no highlights, no custom routing, no error

**Status:** Solved, confirmed live (2026-09-05)

**Symptom:** edges without a `type` (valid per the file format) drew in the right place with a label, but ignored highlights, style edits and custom routing. No console error; opening an app-generated file worked, which made it hard to localise.

**Cause:** `fromDiagramFile` built every edge with `type: e.type` unconditionally, producing an own-property `type: undefined`. React Flow resolves the type with `edge = { ...defaultEdgeOptions, ...edge }`, and spreading copies `undefined` values, so the `'labeled'` default was overwritten, `edge.type || 'default'` picked React Flow's own built-in component, and nothing reported an error.

**Fix:** spread `type` conditionally like every other optional field (`...(e.type ? { type: e.type } : {})`). The skill's examples still declare `"type": "labeled"` explicitly, as insurance for older builds.

**Lesson:** never put an optional key on an object as `key: undefined` when a later spread is meant to fill it from defaults.

**References:** `src/renderer/src/canvas/Canvas.tsx` (`fromDiagramFile`, `DEFAULT_EDGE_OPTIONS`), `@xyflow/react`'s `EdgeWrapper`

---

## Diagnostics "missing files" check didn't flag a reported broken relative path in real diagram data

**Status:** Closed, cannot reproduce (2026-10-17)
**Found:** 2026-09-04

**Symptom:** a user's diagram had icon/details/link paths that looked copy-pasted from a sibling diagram (e.g. `Project Overview/assets/Azure-Cosmos-DB.svg` stored inside a diagram in another folder) and should not resolve, but the Diagnostics "Missing files" section did not list them.

**Status of the investigation:** the scan path (`collectResourceRefs` → `resources:checkExist` → `resolveLinkPath`) was traced twice by reading and no gap was found; the files are not in this repository, so it was never verified against real data. Either there is a false negative somewhere, or the paths were not actually broken.

**Reopen with** the diagram and a listing of its folder; first confirm the path really does not resolve before touching scan code.

**References:**, `src/main/links/linkPaths.ts`

---

## Dragging a new edge from a node inside a locked container can snap to the container itself

**Status:** Closed, no longer reproduces (2026-10-17)
**Found:** 2026-08-24

**Symptom:** dragging a connection from a shape near its container's edge snapped to the (locked) container instead of passing through it.

**Outcome:** the author reports it no longer happens. Nothing was changed for it on purpose; the likely reason is incidental (the anchor placeholder was removed in 2026-10, which changed what a drop on empty space does). The original hypothesis, never confirmed, was that `locked` maps only to `draggable`/`deletable` and leaves a container's connection handles live. Reopen with exact steps.

---

## "Reverse direction" did nothing visible on a styled edge

**Status:** Solved (2026-09-04)

**Symptom:** right-click → Reverse direction appeared to do nothing (or showed arrowheads at both ends on an earlier build).

**Cause:** the helper swapped `startMarker` ↔ `endMarker` by value *and* the caller swapped `source`/`target`. Swapping the endpoints already moves the arrowhead, so doing both cancelled out for any edge with an explicit `endMarker`.

**Fix:** one function, `reverseEdgeDirection(edge)`, swaps endpoints and handles, reverses catmull-rom `points`, mirrors a custom `labelPosition`, and does **not** touch markers. It is a byte-for-byte involution.

**Lesson:** a fragment that callers must compose with a manual step invites exactly this double-apply; make the helper do the whole operation.

**References:** `src/renderer/src/edges/edgeDirectionSets.ts`

---

## Hovering a single edge on a large diagram re-renders every node and edge several times over

**Status:** Solved (2026-08-29), live-confirmed
**Found:** 2026-08-24 on a large diagram (82 nodes, 84 edges)

**Symptom:** marquee-select stuttered; merely hovering an edge produced ~340 `LabeledEdge` and ~280 `EntityNode` renders.

**Cause:** the memoised `DiagramContext` value was stable, but three of the callbacks inside it (`pushSnapshot`, `beginContinuousEdit`, `openDetailsPanel`, and `handleLinkClick`) closed over `nodes`/`edges`, so they changed identity on every array change. Edge hover wrote `edge.data.hovered` into the shared array, which rebuilt those callbacks, which rebuilt the context value, which re-rendered every consumer. Two earlier fixes (stable per-item wrappers, stable `<ReactFlow>` props including `defaultEdgeOptions`, which React Flow reads with an unguarded `useStore`) were real but did not move the numbers.

**Fix:** hover is local `useState` in `LabeledEdge`; the callbacks read a `graphRef` / `rfInstance` / `useEventCallback` instead of closing over state; `onlyRenderVisibleElements` enabled.

**Lesson:** a memoised context value is only as stable as the *callbacks* inside it; look at their dependencies, not just the value's own dependency list. Counting renders from outside has diminishing returns; reading identity chains is faster.

**References:**, `src/renderer/src/canvas/useEventCallback.ts`

---

## A large diagram's edges, selection box, and new-connection dragging all silently failed until node measurement happened to catch up

**Status:** Solved (2026-08-24)

**Symptom:** opening one large file showed no edges, drag-select selected everything, and new connections couldn't be dragged. A blank diagram worked; the console was clean.

**Cause:** React Flow's `EdgeWrapper` silently returns `null` for an edge whose source or target node isn't initialised (`handleBounds` and measured size missing). That measurement normally arrives passively via `ResizeObserver`, and at this scale it sometimes never caught up.

**Fix:** after load, call `updateNodeInternals` for every node, deferred one animation frame so the DOM exists; it measures synchronously.

**References:** `src/renderer/src/canvas/Canvas.tsx` (`loadDiagramIntoCanvas`), `@xyflow/react`'s `EdgeWrapper`

---

## `.react-flow__edgelabel-renderer`'s z-index ceiling went stale, silently breaking edge labels and (new) bend points

**Status:** Solved (2026-08-24)

**Symptom:** a new bend point couldn't be dragged or right-clicked, and edge labels couldn't be added.

**Cause:** the shared label/bend-point portal had `z-index: 5000`, sized against an old ceiling of ~4000. Later work raised real z-indexes to 200,000 (text tier) and added a +1,000,000 boost for a selected edge, so a selected edge painted and hit-tested above the portal and swallowed the clicks.

**Fix:** raised to `2_000_000` with headroom, and the rule's comment now names the source constants (`TEXT_BASE`, `SELECTED_EDGE_Z_BOOST`) and says it is a manually maintained ceiling. First thing to re-check if this class of bug returns.

**References:**, `src/shared/canvas/zIndexOrdering.ts`

---

## `serializeDiagram` silently dropped `locked`, `gravityPresets`, and a line's `points` on every save

**Status:** Solved (2026-08-23; recurred and was fixed again twice)

**Symptom:** a locked shape came back unlocked after save and reload, custom gravity presets reverted, a freeform line lost its points.

**Cause:** `serializeDiagram` rebuilds the object field by field to get a fixed key order, so every field added later has to be added there too, and three were not. The same gap hit `maxConnectionPointsPerSide` (2026-08-31) and `data.references` (2026-09-01, so reference images never survived a save), each found by chance. Live testing missed it because no pass included a save-and-reload round trip.

**Fix:** the missing fields were added. The root cause, the manual picklist, remains; replacing it with spread-and-omit would reorder emitted keys and churn every `.chd` diff, so it needs its own careful pass. A round-trip test over all `examples/*.chd` now guards against losing known fields.

**Lesson:** a new persisted field is not done until a save-and-reload round trip shows it survives.

**References:** `src/shared/diagram/`, `src/shared/savedWith.test.mjs`

---

## A menu bar's hover-switch races its own click handler

**Status:** Solved (2026-08-22)

**Symptom:** clicking a different top-level menu while another was open closed the whole menu bar instead of switching.

**Cause:** the hover-to-switch `onMouseEnter` fires before `click`, so by the time the click handler ran, the clicked menu already looked "open" and its toggle closed it.

**Fix:** a ref remembers the menu that hover just switched to; a click landing on it keeps it open.

**Lesson:** the browser automation's cursor movement did not reproduce real pointer sequences reliably; temporary `console.log` on every `mouseenter`/`click` gave the ground truth.

**References:**, `src/renderer/src/MenuBar.tsx`

---

## Enabling a highlight makes a container look like it shrinks

**Status:** Closed, explained (2026-10-17)

**Symptom:** a highlighted container appears slightly smaller; its actual size is unchanged.

**Explanation (from the code, not measured):** both node types are `box-sizing: border-box` at 100% size, so the outer box cannot change. A highlight raises the border from 1.5px to 3px, and a border-box border grows **inward**, which on a transparent dashed container reads as the box shrinking. If it ever bothers anyone, draw the highlight as an outer ring (`box-shadow`) instead of widening the border.

---

## New-node z-index seeding ignored its own tier scheme

**Status:** Solved (2026-08-22)

**Symptom:** a new container and entity got z-indexes 10 and 20, far below the tier ranges the layer system defines.

**Cause:** `nextZIndex` scoped only containers correctly; entities and text scoped to every node with no tier floor, so a small diagram landed below the tier. The load-time backfill had always been right.

**Fix:** always scope to the node's own type and pass that type's base floor; text now seeds above entities.

**References:** `src/shared/canvas/zIndexOrdering.ts`

---

## React Flow requires `updateNodeInternals()` after dynamically adding a handle

**Status:** Solved (2026-08-20)

**Symptom:** a connection point added at runtime rendered and looked clickable but refused to accept an edge dragged onto it as a target.

**Cause:** React Flow caches handle bounds for connection validation at mount; a handle added later exists in the DOM but not in that cache until `updateNodeInternals(nodeId)` is called.

**Fix:** the add and remove paths call it. **Any feature that adds another kind of dynamic handle must do the same; "it renders" does not mean "it works".**

**References:** `src/renderer/src/nodes/connectionPoints.ts`

---

## Connection point count/spacing model — five-round bug chain

**Status:** Solved (2026-08-21/22)

The richest bug chain so far; the full story is (five dated revisions). In short:

1. **Spacing overlap:** offsets were computed for the custom points only, ignoring the always-present default at 0.5, so even counts overlapped it and odd counts clustered around it.
2. **Wrong-neighbour edge transfers:** the default point was a separate hard-coded concept outside the array the ordering logic reasoned about. Fixed by putting it in the same per-side array as everything else. **Lesson: a "keep this one element fixed to avoid a bigger rework" compromise on something meant to be uniform becomes exactly where the bugs hide.**
3. **Manual add/remove not re-spacing:** a deliberate "precision tool" choice that looked broken in practice; every structural operation now re-spaces the side.
4. **Bottom and left mirrored:** the re-spacing zipped ascending offsets onto a clockwise-sorted array, wrong on the two sides where clockwise is descending.
5. **Max-per-side bypassed:** the limit was enforced only in the property panel field, not the right-click add path. **Lesson: when a limit needs enforcing, check every entry point that can trigger the guarded action.**

---

## A dragged edge endpoint snapped to the wrong side's point after a count change

**Status:** Closed, cannot reproduce (2026-10-17)
**Found:** 2026-08-22

**Symptom:** after changing a shape's left side from 1 to 2 points, dragging an edge end onto the new left point snapped to the last point on the bottom side. Not reproduced on a second attempt.

**Outcome:** the data path was traced by hand and is correct. The leading theory, `updateNodeInternals` running before React commits the new handle, is ruled out: React Flow's own `useUpdateNodeInternals` (v12.11.3) defers measurement to the next animation frame, after the commit. Never seen again. Reopen with exact steps; first capture the handle ids on both sides.

---

## Layer panel drag-and-drop: ambiguous drop target, then a dead zone

**Status:** Solved (2026-08-21)

**Symptom:** dropping onto a row didn't show which side the item would land on; after adding an insertion line, dropping between rows silently failed.

**Fix:** a visible insertion line computed from the cursor position, and drag-over/drop handled on the whole list container with the slot computed geometrically, since the gaps had no handler at all.

**References:**, `src/renderer/src/layers/LayerPanel.tsx`

---

## Edge reconnect-handle "ownership" at a shared connection point isn't decided by z-index

**Status:** Solved (2026-08-22; the first fix on 2026-08-21 was wrong)

**Symptom:** with several edges converging on one connection point, the reconnect handle belonged to the wrong edge regardless of which was selected.

**Cause:** the first theory (DOM order; selected edges moved last in the array) happened to pass one test. Instrumenting `onReconnectStart` and reading React Flow's source showed each edge renders in its **own `<svg style={{ zIndex }}>`**, and `elevateEdgesOnSelect` **defaults to false**, so selection had no effect on z-index. What governed it was the app's own midpoint-of-endpoint-z-index computation.

**Fix:** `zIndexedEdges` adds `SELECTED_EDGE_Z_BOOST = 1_000_000` for a selected edge; the DOM reordering stays as a harmless tie-breaker.

**Lesson:** verify a fix against the real mechanism, not just the one scenario that happened to pass.

**References:** `src/renderer/src/canvas/Canvas.tsx` (`zIndexedEdges`), `@xyflow/react`'s `getElevatedEdgeZIndex`

---

## Theme flip reads as "negative image" on toggle

**Status:** Closed, accepted by design (2026-10-17)

**Explanation:** not a bug. Every explicit colour's lightness is mirrored around one midpoint on each theme change, which reads as a whole-diagram inversion. A contrast-driven approach (adjust only colours with a legibility problem) would avoid it but was rejected as more complexity than wanted. That alternative is the documented direction if it becomes a real complaint.

---

## Theme-mirror mechanism: HSV Value isn't hue-blind-safe

**Status:** Solved (2026-08-21)

**Cause:** the first colour flip mirrored HSV Value, which doesn't track perceived brightness across hues (a saturated red reads darker than its V suggests), so some flipped colours were hard to read.

**Fix:** mirror Oklab Lightness instead (`flip(L) = 1 - L`, hue and chroma held).

**References:**, `src/renderer/src/styling/themeAdaptiveColor.ts`

---

## File → Close leaves a stale "this window shows path X" registration

**Status:** Solved (2026-08-22)

**Symptom:** open a file, File → Close, open it again: nothing happens.

**Cause:** `windowsByPath` is updated on page navigation, but File → Close resets the window in place with no navigation, so the registration stayed and "open" just focused the blank window.

**Fix:** a `windows:clearPath` IPC call right after the in-place reset.

**References:** `src/main/windows.ts`

---

## React Flow's post-load auto-measurement was misclassified as a real edit

**Status:** Solved (2026-08-22)

**Symptom:** Close and Reload always asked "changes will be lost", even with no edits.

**Cause:** `onNodesChange` treated a `dimensions` change with `resizing === undefined` as a discrete edit; React Flow's own post-mount measurement emits exactly that. Harmless until `pushSnapshot()` also marked the diagram dirty.

**Fix:** a 500 ms grace window after any load during which that specific change shape didn't count. Replaced by "Adding an element made Undo stop working": that change shape is never an edit.

**References:** [ADR 0040](decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md)

---

## Unparented native dialog can open behind the app window

**Status:** Solved (2026-08-22)

**Cause:** the startup orphan-recovery `dialog.showMessageBox` had no owner window, so its z-order lost the race against the initial window taking focus.

**Fix:** the already-created initial window is passed as the owner.

**References:** `src/main/document/recovery.ts`

---

## `registerWindowPath` never cleared a window's own previous entry

**Status:** Solved (2026-08-22)

**Symptom:** drop file1, then file2 with "Open Here", then file1 again: silently ignored.

**Cause:** `windowsByPath` is keyed by path and `registerWindowPath` only added entries, so the stale `file1 → window` survived and the app "focused" the already-focused window. Same class as the Close bug above (a registration never replaced instead of never cleared).

**Fix:** `registerWindowPath` first unregisters the target window's existing entries, so a window has at most one path at the one place entries are added.

**References:** `src/main/windows.ts`

---

## Drop-onto-a-dirty-window prompt was misleading and inconsistent with the close-prompt

**Status:** Solved (2026-08-22)

**Cause:** not a logic bug; the "Open Here" button was identical in the clean and dirty branches, the clean branch had no Cancel, and the dirty branch offered no Save, unlike the close prompt.

**Fix:** every button names its consequence ("Save changes, Open Here" / "Discard changes, Open Here" / "New Window" / "Cancel"), both branches have a real Cancel, the message states the dirty state, and Save reuses the close prompt's `performSaveNow`.

**References:** `src/main/windows.ts` (`openDroppedFileForWindow`)

---

## Highlights panel couldn't grow past a flat 320px cap

**Status:** Solved (2026-08-22)

**Cause:** a static `max-height: 320px`, unrelated to the space available; the scrolling CSS was fine but never exercised until a diagram had 37 highlights.

**Fix:** `maxHeight` computed inline from the space above the panel's anchor; the static cap removed.

---

## Setting `style={{ backgroundColor }}` on `<ReactFlow>` does nothing

**Status:** Solved (2026-08-22)

**Cause:** the `style` prop does land on `.react-flow`, but `<Background>` paints a separate absolutely positioned SVG whose rule reads the **custom property** `--xy-background-color`, not the literal `background-color`.

**Fix:** set `style={{ '--xy-background-color': value }}`.

**Lesson:** several React Flow defaults (edge stroke, node background, handle colour) follow a `var(--xy-*-props, var(--xy-*, var(--xy-*-default)))` chain; check for the custom property before assuming a plain style reaches the paint layer.

**References:**

---

## A concave line's bounding box was clickable everywhere inside it, not just on the curve

**Status:** Solved (2026-08-22)

**Cause:** React Flow hit-tests a node's rectangular box, and a sparse or concave freeform line's box includes large empty areas.

**Fix:** `pointerEvents: 'none'` on the line node's wrapper through the node's own `style` field (distinct from this app's `data.style`); the line's invisible hit-stroke and its point handles opt back in.

**Lesson:** for any node whose shape doesn't fill its box, `Node.style` is the escape hatch for default box-based hit-testing.

**References:**, `src/renderer/src/nodes/LineNode.tsx`

---

## `npm run lint` reports ~10,000 CRLF warnings repo-wide

**Status:** Solved (2026-10-17)

**Cause:** Git on Windows has `core.autocrlf=true`, so files are checked out with CRLF, while Prettier's default `endOfLine: lf` flagged every line (21,479 warnings across 103 files).

**Fix:** `endOfLine: auto` in `.prettierrc.yaml`; the 171 genuine formatting differences left were fixed with `eslint --fix` (code only, never the docs) and 8 `react-hooks/exhaustive-deps` warnings by hand. `npm run lint` reports nothing.

---

## Exported PNGs had no visible arrowheads on any edge

**Status:** Solved (2026-08-23)

**Cause:** `EdgeMarkerDefs` renders every `<marker>` in a separate zero-size `<svg>` that is a sibling of `<ReactFlow>`; PNG export clones only `.react-flow__viewport`, so every `marker-end="url(#…)"` pointed at an id that wasn't in the captured content.

**Fix:** the defs svg is tagged `data-export-role="edge-marker-defs"`; `captureDiagramPng` inserts a clone of it into the viewport for the duration of the capture and removes it in a `finally`.

**Lesson:** anything that captures only a subtree must check whether it relies on DOM state that lives outside it.

**References:**, `src/renderer/src/export/exportPng.ts`

---

## "Use canvas color" PNG export always exported plain white

**Status:** Solved (2026-08-23)

**Cause:** the code read the custom property `--xy-background-color` directly, but React Flow only *uses* it inside `var()` fallback chains and never assigns it unless a custom colour is set, so the read returned empty and hit the hard-coded `#ffffff`. In light mode with no override the real colour comes from the app's `body` background several ancestors up.

**Fix:** `resolveEffectiveBackgroundColor()` walks up the ancestors reading each one's computed `backgroundColor` until it finds one that isn't transparent.

**Lesson:** a custom property and the standard property that consumes it via `var()` are not interchangeable to read back.

**References:**, `src/renderer/src/export/exportPng.ts`

---

## Adding a new required tag immediately stamps its placeholder key onto every element, then demotes it to a stray free tag on rename

**Status:** Solved (2026-09-15)

**Symptom:** after "Add required tag" and renaming the key, every element kept a stray free tag called `key` (or `key (demoted)`). Removal of a still-default-named tag did the same.

**Cause:** `addTag()` committed `{ key: 'key', … }` immediately, unlike every other field in the panel, which drafts and commits on blur; `syncElementMetadata` backfilled `"key"` onto every element, and its "demote, don't delete" rule then preserved it.

**Fix:** a new tag starts with a blank key and `seedMetadata`/`syncElementMetadata` skip entries with an empty key, so nothing is stamped until the tag is named. No key-name heuristics.

**References:** [ADR 0022](decisions/0022-unified-tag-and-metadata-system.md), `src/renderer/src/tagging/RequiredTagsSection.tsx`

---

## Pasting a copied child-of-a-container node can land it far off screen

**Status:** Solved (ADR 0012, 2026-08-30)

**Cause:** a child's `position` is relative to its parent, but `remapForPaste` applied absolute centroid math to it and never touched `parentId`: a child pasted without its container kept a dangling reference, and one pasted with it still pointed at the old id.

**Fix:** if the parent is in the payload, `parentId` is remapped through the same id map and the relative position is kept; otherwise `parentId` is stripped and the node pastes top-level. The centroid uses top-level nodes only, and a load-time `healHierarchy` pass drops dangling `parentId`s from files saved in this state. Copy/paste with containers confirmed working by the author (2026-10-17).

**References:** [ADR 0012](decisions/0012-containers-are-connectable-not-rotatable-deletion-promotes-children-and-the-hierarchy-is-kept-honest.md), `src/renderer/src/canvas/clipboard.ts`

---

## "Attach contained entities" can fling a node to the canvas origin

**Status:** Solved, confirmed live (2026-10-17)

**Cause:** the candidate filter could pick a node that is the container's own *parent* (it fully contains the container), creating a parent cycle; React Flow then reads an unpositioned parent as `{0,0}` and collapses the node to the origin. The drag-to-reparent path already had an ancestry check.

**Fix:** reject ancestors of the container and any candidate whose bounds enclose it ([ADR 0012](decisions/0012-containers-are-connectable-not-rotatable-deletion-promotes-children-and-the-hierarchy-is-kept-honest.md)).

---

## Icon picker's grid overflowed horizontally, not just missing a vertical scrollbar gutter

**Status:** Solved (2026-08-25)

**Symptom:** the rightmost icon column looked covered, with a horizontal scrollbar.

**Cause:** a grid item's default `min-width: auto` includes its content's intrinsic size (each button holds a raw SVG), so the six `1fr` columns couldn't shrink below it. With only `overflow-y` set, CSS computes `overflow-x` to `auto` too. A first fix (`scrollbar-gutter: stable`) addressed a plausible cause and was never verified.

**Fix:** `min-width: 0` on `.icon-picker-grid button` and `overflow-x: hidden` on the scroll container.

**Lesson:** grid/flex items holding images or SVGs resist shrinking unless `min-width: 0` is set. When a fix can't be seen in the Electron renderer, a static reproduction served through the dev server (not a bare `file://` URL) gives real measurements.

---

## Deleting / cutting a container + its selected children removes only the container, keeps the children

**Status:** Solved (2026-10-17), pending live test

**Cause:** deleting a container promotes its children (ADR 0012), and the rule filtered out the removal of any descendant of a removed container even when the child was explicitly selected too.

**Fix:** decided with the author: promote when only the container is selected, delete everything selected otherwise (`resolveDeletion` in `onBeforeDelete`, unit-tested). Also fixed in the same cascade: unwrapping a container used to delete the edges of the children it promoted. To check live: delete only a container (children and their edges stay); select everything and delete; `Ctrl+X` the same.

---

## Copy/paste doesn't preserve container relationships

**Status:** Solved (confirmed by the author 2026-10-17)

Fixed by the paste rework described under "Pasting a copied child-of-a-container node can land it far off screen". Not addressed and left as is: selecting a container and copying copies only the container, because `buildClipboardPayload` copies only selected nodes.

---

## PNG-exported arrowheads were invisible on any edge relying on this app's own `context-stroke` markers

**Status:** Solved (2026-09-15)

**Symptom:** an edge without an explicit stroke exported to PNG with an invisible arrowhead; on screen it was fine. A first fix (pointing `markerEnd` at the app's own marker instead of React Flow's grey one) was a real bug but did not fix the report.

**Cause:** `context-fill`/`context-stroke` (so one marker can serve any edge colour) don't survive `html-to-image`, and an unstyled edge's colour comes from a CSS custom-property chain that is also fragile there; an edge with an explicit inline stroke exported correctly, which was the decisive clue.

**Fix:** `resolveMarkersForExport` runs for the duration of the capture: for each element referencing one of the app's markers it reads the element's already-resolved computed `stroke` and repoints it at a clone of the marker with that literal colour, restoring everything in `finally`. Live rendering is untouched.

**Lesson:** in this export path, treat anything resolved indirectly (CSS variables, paint-context keywords) as suspect even when it works on screen; use literal, already-resolved values.

**References:**, `src/renderer/src/export/exportPng.ts`

---

## Search couldn't find text in a note that had never been saved to disk

**Status:** Solved (2026-09-23)

**Cause:** `elementMatchesViaDetails` gates on the node's stored details path, but a brand-new note has no path until its first save even though its text already exists in the renderer's in-memory shadow, so it looked like "no note".

**Fix:** `computeMatchIds` sets a truthy placeholder `details` whenever a live shadow exists for the node. "Deep search" being greyed out in the same session was unrelated and by design (it needs a saved path). Also noted in the same pass: `src/main/details/details.ts` joined paths itself instead of using the shared `resolveLinkPath`; fixed there, with a milder gap in `icons.ts`/`references.ts` left for later.

**References:**, `src/shared/search/search.ts`

---

## Save could copy and delete files outside the diagram's folder, driven by a path in a shared `.chd`

**Status:** Solved (found 2026-10-17, during the pre-release security pass; not exploited anywhere)

**Symptom (found by reading, then reproduced with failing tests):** a node's `details` path is plain text. If it was `../../Documents/report.docx`, the next Save treated the note as "renamed", copied that file into the notes folder, then deleted the original.

**Cause:** the multi-file save executor joined stored paths onto the diagram's folder with `join()`, which resolves `..`; nothing checked containment.

**Fix:** `containedPath()` refuses absolute paths, climbing `..` and drive-relative or stream paths on Windows; `executeSave` uses it for every copy-from, write and delete. Read-only handlers were left alone (they only display content, and the app is offline).

**Precedent:** any code that writes, copies from or deletes a path read out of a file must contain it. Not covered: symbolic links inside the folder that point outside.

**References:** [ADR 0115](decisions/0115-paths-stored-in-diagrams-are-untrusted.md), `src/main/containedPath.ts`

---

## A link in a note navigated the app window to a remote page that had the file-access API

**Status:** Solved (found 2026-10-16, same pass)

**Cause:** the details panel renders Markdown links as plain anchors, and the app window has `window.api` (file access over IPC) exposed by its preload; dropping a file onto the window had the same shape.

**Fix:** a navigation guard cancels any navigation away from the app's page and hands web and mail links to the user's browser; the preload is sandboxed and no longer exposes generic IPC ([ADR 0112](decisions/0112-electron-hardening-sandbox-and-navigation.md)).

---

## The app resolved the host `wpad` on every start, with no request of its own

**Status:** Solved (found 2026-10-16, same pass)

**Cause:** Chromium's proxy auto-detection runs at startup by default; a grep for network calls could never have found it.

**Fix:** the `no-proxy-server` switch, a session policy cancelling every non-local request, and a test that fails if a network API enters the code ([ADR 0113](decisions/0113-enforced-offline-behaviour.md)). To re-measure: run the app with `--log-net-log=<file> --net-log-capture-mode=Everything` and look for `"url"` or `"host"` entries.

---

## Property panel shows blank fields for style values that are unset

**Status:** Solved (2026-10-17), verified in the packaged app

**Symptom:** an element with no explicit style showed empty colour, width and font fields, as if it had no colour or border.

**Cause:** the panel read only the stored style; the built-in default look lived in CSS and in constants inside the edge component, where the panel could not see it.

**Fix:** the built-in default look is now data, read by the panel, by the CSS through generated custom properties, and by the edge and line components. The drawn look is unchanged (51 of 52 measured properties identical, the 52nd a flaw in the old baseline).

---

## A pasted element landed to the right of centre, by roughly half its size plus the dock

**Status:** Solved (2026-10-17), measured in the running app

**Cause, three stacking effects:** `remapForPaste` put the group's top-left corner on the paste point instead of centring it (off by half the element's size); the paste point was the centre of the whole window rather than of the canvas, which is narrower because of the dock; and a paste selects its result, which swaps the narrow palette dock (96 px) for the properties panel (260 px) and shrinks the canvas from the right.

**Fix:** `remapForPaste` centres the group's bounding box; the point is the centre of the canvas as it will be with the properties panel open (`visibleCanvasCenter`, reading the width from `--dock-properties-width`). Measured in the packaged build: offset 0, 0.

**References:** `src/renderer/src/canvas/clipboard.ts`, `src/renderer/src/canvas/Canvas.tsx` (`visibleCanvasCenter`)

---

## The Properties panel was drawn under the menu bar

**Status:** Solved (2026-12-26; reported 2026-10-22)

**Symptom:** the menu bar covered the top of the Properties panel on the right, when the bar was long (a long file name, a notice) or the window narrow. Expected: the panel is drawn above the menu bar.

**Cause:** the toolbar floats over the canvas view, the dock included, with a `z-index`; the dock had none.

**Resolution:** the dock is drawn above the toolbar, and the toolbar above the dock while a menu is open. The right end of a long toolbar is hidden under the panel while it is open.

**References:** `src/renderer/src/app.css`

---

## A new edge showed no arrowhead until the end marker was changed and changed back

**Status:** Solved (reported 2026-10-22, came back 2026-11-04)

**Symptom:** two entities and a new edge between them: the Properties panel said the end marker was a closed arrow, but the edge drew as a plain line. Switching it to the open arrow and back made the head appear.

**Cause:** the default end marker, which an edge uses when its own style names none, was given to React Flow as `url(#chd-marker-arrow-closed)`. React Flow wraps whatever string it is given in `url('#…')` before handing it to the edge, so the edge received `url('#url(#chd-marker-arrow-closed)')`, which names no element, and drew no head. Setting the marker in the panel writes an explicit `style.endMarker`, which the edge draws itself with the correct reference, so that "fixed" it. The panel was right: it shows the default (a closed arrow) when nothing is stored. A comment claimed React Flow passes a string through untouched; it does for its own marker definitions, not for this reference.

**Fix:** the default is the bare marker id (`DEFAULT_EDGE_MARKER_END` in [markerIds.ts](../src/renderer/src/edges/markerIds.ts)), so React Flow's wrapping gives the right reference. A test pins the shape.

**Notes:** the earlier guess (an edge created while the marker defs were replaced by a hot reload) was wrong, and the "fresh start draws it correctly" check had probably used an edge with an explicit marker. It covers any edge with no stored `endMarker`: a new edge drawn with no default style set, a hand-written or assistant-written edge with no `style`, and an edge painted from one that had none.

---

## Connection handles are hard to hit when zoomed far out

**Status:** Solved (2026-10-22)

**Symptom:** on a large diagram zoomed far out, the point to start an edge drag from is too small to click.

**Cause:** the handles are React Flow's default size in flow units, so on screen they shrink with the zoom (at 0.2 a 6 px handle is about 1 px). `connectionRadius` is in flow units too, so the snap radius shrank the same way.

**Resolution:** the handle size is `max(6px, 10px / zoom)` from a `--canvas-zoom` CSS variable, and `connectionRadius` grows in steps as the zoom falls.

---

## Animated edges did not move on a computer that asks for reduced motion

**Status:** Solved (2026-11-04)

**Symptom:** on one computer, edges set to Flow or Pulse never moved, with Animate edges on or off, and holding Ctrl over an edge did nothing. On the maintainer's main computer the same file moved.

**Cause:** the stylesheet switched animation off under `prefers-reduced-motion: reduce`, with no way to override it. Chromium reports that when Windows has "Animation effects" off, and also in a Remote Desktop session and in many virtual machines, where it reflects the environment and not a wish. The Ctrl-hover reveal was behind the same rule. It was found by emulating the media feature in the packaged app: reduced motion on gave no movement whatever the preference said, off gave the expected result.

**Resolution:** the system setting is only the default. The preference is `system`, `on` or `off`, `on` and `off` win over the system, and the Ctrl-hover reveal ignores the system setting. The old boolean is read as `off` for `false` and `system` for `true`.

**Notes:** the first report looked like the Animate edges preference being off (a recent write had set it) and, in the dev app, a stale hot reload after switching branches; both were real possibilities and neither was the cause. A preference that defaults to true is written back with every other preference, so a stored default cannot be told from a choice.

---

## Edges end far from their elements after zooming

**Status:** Solved (2026-11-22), not yet confirmed in the app
**Found:** 2026-11-06, while moving elements in a test diagram to calibrate edge labels; again 2026-11-22 as a gap that grows with every zoom until the element leaves the window and comes back

**Symptom:** after zooming, the line of an edge starts and ends a distance from its element instead of at the connection point, the larger the further the zoom has moved. Panning so the elements leave the window and return draws them right.

**Cause:** an edge ends on the outer rim of its handle, and React Flow measures a handle once, when its node is measured. The handle is sized with the zoom (`max(6px, 10px / zoom)`), so after a zoom the measured rim is stale. A node that leaves the window and mounts again (`onlyRenderVisibleElements`) is measured at the new zoom, which is why that "fixed" it.

**Fix:** `useZoomedConnectionHandles` measures every node again once the zoom has rested for 50 ms and the handle size has changed. During the zoom itself the gap is still off.

**Lesson:** a size that changes with the zoom must not be something React Flow measures only once.

**References:** `src/renderer/src/canvas/useZoomedConnectionHandles.ts`

---

## `validate` and `check` read as the same thing, and are not

**Status:** Worked around (2026-11-16)
**Found:** 2026-11-16, when the maintainer asked why a diagram has both

**Symptom:** `validate_diagram` / `chd validate` and `check_diagram` / `chd check` look interchangeable ("check" and "validate" are near-synonyms), so a person or an assistant picks the wrong one, or thinks one is redundant. They are not: validate asks whether the file is well-formed (duplicate ids, dangling edges, parent order), check asks whether the diagram follows the rules of a metamodel (an architecture). Either can pass while the other fails.

**Cause:** the names were chosen one command at a time; the second one reused a near-synonym of the first.

**Workaround:** the tool descriptions, the server instructions, the command help and `docs/cli-reference.md` each open with the question the command answers and name the other one.

**Direction:** rename on a breaking-change release: `validate_diagram` to `validate_structure` (the maintainer's preference) and `check_diagram` to a name about conformance, with the old names kept as aliases for a release. `validate_metamodel` stays, it validates a metamodel file. Do it if the confusion still shows up in practice, since assistants and pipelines already call the current names.

**References:** `extension/createServer.mjs`, `resources/cli/chd.mjs`, `src/cli/checkCommand.ts`, [ADR 0138](decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)

---

## An edge with waypoints vanishes while most of it is in view

**Status:** Open, accepted for large diagrams (2026-11-29). Small diagrams are not affected.
**Found:** 2026-11-26, on a portalled edge of `examples/life-parallel-selectors.chd`; it is not about portals

**Symptom:** zooming in, or moving the window, makes a whole edge disappear while its middle is still on screen. It happens when the edge runs far from the straight line between its ends, vertically or horizontally, such as an edge bent through a waypoint.

**Cause:** with `onlyRenderVisibleElements` React Flow draws an edge only while the box round its source and target elements overlaps the window (`isEdgeVisible` in `@xyflow/system`). It ignores the path in between, and offers no hook for it. A waypoint 400 units below both ends puts the path outside that box.

**Resolution:** a diagram of up to 400 elements is drawn whole (`culling.ts`), so the edge cannot vanish, and no edge-by-edge check is needed there. Above that the canvas draws only the window, and the edge can vanish as described. An earlier workaround switched the drawing of only the window off while such an edge reached into it. It made panning stutter on the features sheet (a worst frame of 810 ms, everything mounted at once) and froze large diagrams with bend points for seconds (3.6 s at 533 elements, 28 s at 1,043), so it was removed. The measurements are in [docs/architecture/performance.md](architecture/performance.md).

**Still open:** in a diagram above 400 elements, an edge that runs far outside the box round its ends, bent through a waypoint or looping round an element, goes while both ends are off screen. The need is rare: the case found was contrived. If it shows up, the next step is to cull edges in the app with the real path and leave React Flow's culling to the nodes; a padded box round the waypoints (the earlier workaround) is not enough, since everything it does not draw has to be mounted at once.

**References:** `src/renderer/src/canvas/culling.ts`, `src/renderer/src/canvas/Canvas.tsx` (`culling`)

---

## `npm install` left no Electron binary after the upgrade to Electron 42 and later

**Status:** Solved (2026-10)
**Found:** 2026-10, upgrading Electron 39 to 43 to clear an `npm audit` finding in `extract-zip`

**Symptom:** `electron-vite` stopped with `Error: Electron uninstall` after the upgrade; the open and save dialogs also began in the Downloads folder.

**Cause:** Electron 42 dropped its `postinstall` binary download, so the binary is fetched on demand, which `electron-vite` does not trigger. Electron 43 made `showOpenDialog` and `showSaveDialog` default to Downloads when no path is given.

**Fix:** `package.json` runs `install-electron` in its own `postinstall`, and the last opened folder is kept in Preferences (`lastOpenedDirectory`) and passed as `defaultPath`. If the binary is missing after an `npm audit fix` or an Electron update: `node node_modules/electron/install.js`.

**Lesson:** read the breaking-changes notes of every Electron version crossed before running `npm audit fix --force`, not after.

**References:** `package.json` (`postinstall`)

---

## A copy of an element shared its original's note, and a save moved or deleted the file

**Status:** Solved (2026-12)
**Found:** 2026-12-13, by copying an entity with a note from one diagram into the other, in `examples/review`

**Symptom:** after the paste and a save, the copied entity had a note but the original diagram's note file was gone, and the other entity of that name pointed at nothing.

**Cause:** paste, Ctrl+D and Alt+drag copied the node's `data.notes` path, so two elements pointed at one file. A save plans a *move* of each note to the name derived from its label and id, and removes the old name afterwards; the second element's move removed the file the first had just been given. The example also had one diagram naming a note in the other's folder, so any save of it moved that file away from the first diagram.

**Fix:** a copy never carries the path. Copy and cut put the note's text on the clipboard; a paste, Ctrl+D and Alt+drag make an unsaved note of its own for each copy, which the next save writes under the copy's own name (the same path a note typed into a new element takes). A save also leaves an old note name, and does not delete the note of a removed element, while another diagram in the folder still names the file.

**Lesson:** a field that names a file is shared by whoever copies it. A copy of such an element has to make the file, not copy the name; and a save that moves or deletes a file must check who else names it.

**References:** `src/renderer/src/canvas/clipboard.ts` (`remapForPaste`), `src/renderer/src/canvas/Canvas.tsx` (`keepNewNotes`, `carryNotes`), `src/main/document/documentSaveExec.ts` (`namedByAnotherDiagram`)

## An edge stopped attaching by itself after its label was slid

**Status:** Solved (2026-12)
**Found:** 2026-12-15, by the maintainer, with Alt+drag on a label

**Symptom:** after sliding an edge's label, an end that had attached by itself was fixed to the connection point it happened to have.

**Cause:** the canvas hands React Flow each edge with the handle its automatic attachment picked filled in. An edge changes its own data (a label slid, a bend point moved, a label typed) through `updateEdgeData`, and React Flow answers with a `replace` change carrying the edge as it was given, picked handle included; applied as it was, that stored the handle. Every such update did it; Alt+drag was where it showed.

**Fix:** `keepAutoEnds` (applied in `onEdgesChange`) keeps an end empty when the stored edge has it empty.

**Lesson:** anything the canvas derives and puts on an element it gives React Flow comes back in the changes React Flow reports; check what a change carries before applying it.

**References:** `src/renderer/src/canvas/keepAutoEnds.ts`, `src/renderer/src/canvas/Canvas.tsx` (`onEdgesChange`)

## Text in a box of a PNG export was cut at the right edge

**Status:** Solved (2026-12)
**Found:** 2026-12-26, in the PNG of `examples/immich-c4/Components.chd`

**Symptom:** the long lines of a wide text element ended mid-word at its right edge.

**Cause:** the export wraps by estimated widths (`textLayout.ts`), and the font a PNG is drawn in (Inter) is up to 5% wider than the estimate. A text element clips what runs past it.

**Fix:** labels in boxes wrap 5% early, without splitting a word that fits. The estimate itself is unchanged, since the canvas's edge labels and the layout checks use it too.

**Lesson:** anything that must fit by estimate needs room for the widest font it can be drawn in. `textFit.test.mjs` measures the wrapped lines in Inter.

**References:** `src/shared/export/renderDiagram.ts`, `src/shared/export/textFit.test.mjs`

## A PNG showed black discs and a solid line at a portal

**Status:** Solved (2026-12)
**Found:** 2026-12-15, in the PNG of `examples/immich-c4/Components.chd`

**Symptom:** in a PNG export only, each mark of a portal had a black disc around it and the hidden part of the edge was a solid line between the marks.

**Cause:** html-to-image copies the inside of an `<svg>` as it is, with no computed styles and no `filter`, so a style that comes from a CSS class is lost and an element falls back to the SVG defaults. The invisible hit circle (`fill: transparent`) was painted black, and the hidden part (`opacity: 0`) was drawn.

**Fix:** what is drawn is painted by attributes and inline styles (`PortalMarks.tsx`), and the capture hides the hit circles and the hidden part while it runs (`hideOnScreenAids`).

**Lesson:** inside an `<svg>` that has to survive the PNG capture, paint with attributes or inline styles, and hide what is only there for the pointer by attribute; a class and `filter` do not reach it. The same was found for the Following label.

**References:** `src/renderer/src/edges/PortalMarks.tsx`, `src/renderer/src/export/exportPng.ts`

## One drag took an undo step for every mouse move

**Status:** Solved.

**Symptom:** after dragging a bend point, an edge segment, a line point, a rotate handle or a behaviour's free label, Ctrl+Z moved it back only a little at a time, and a long drag had pushed every earlier step out of the history.

**Root cause:** these drags write into an element's data, and React Flow reports each write back as a `replace` change, which takes a snapshot. Edges were skipped only while a continuous edit was open, which three of the drags never opened; elements were not skipped at all, so the rotate handle's continuous edit did nothing. The report also arrives after a render, so closing the step in the same event as the last write can let that report in.

**Fix:** every such drag goes through `useDragStep`: the first write opens the step and each write is flushed. A `replace` of an element takes no snapshot while a step is open.

**Lesson:** a new drag that writes data uses `useDragStep`. Only a real drag in the built app showed this; `e2e/gestures.test.mjs` has one per gesture.

## The compare window opened framed on one element

**Status:** Solved.

**Symptom:** the compare window showed only the first element, zoomed in, until Fit view. A removed element's ghost could be out of sight.

**Root cause:** React Flow's `fitView` prop fits on the first measurement it gets, which was one element (a node's connection points ask to be measured on their own). `onlyRenderVisibleElements` then kept the other elements from being drawn, so they were never measured. `useNodesInitialized` does not help in a flow whose nodes are given without `onNodesChange`: it stayed false.

**Fix:** the window draws everything until every node in the store has `handleBounds`, then calls `fitView` itself.

**Lesson:** only the built app shows this; `e2e/compare.test.mjs` holds it. A textbox opening outside the editor's view ([fixes](planning/fixes.md)) may be the same race.
