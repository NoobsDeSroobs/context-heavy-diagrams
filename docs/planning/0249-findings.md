# What the review found

Working note of the architecture review (epic 0249, [completed](completed-epics.md)), kept while the work that came out of it is open. The architecture pass, 2027-01-01, judged against the agreed [subdomains](0249-subdomains.md); numbers in brackets below are theirs.

Everything here was found by reading the code. Nothing was run: no failure below has been reproduced, and no test, lint or typecheck was part of this. Not every file was read.

## Findings, in rank order

The last two columns are the maintainer's: Mark is do, later or drop, and Notes is for comments. Size is small (one sitting), medium (a pull request of its own) or large (several).

| | Finding | Size | Kind | Mark | Notes |
|---|---|---|---|---|---|
| 1 | A save that is cut off destroys the file, and the recovery copy is not offered | Small | Bug | Do | |
| 2 | The rules of a change are written twice | Large, in steps | Structure | Do | One shared library of actions (create, connect, move, ...), called by the editor and by the assistant's tools, each with only its own way in. The same action gives the same result, so differences such as the fill are removed. Review them first: there can be good reasons for some |
| 3 | Two answers to "what have I changed?", and the one shown on closing misses most of it | Medium | Bug | Do | Drop the side panel. The menu item "Changes since last save" stays and opens the compare window, with the saved file as the base and the working version as the later one. "Review changes on disk" leaves the menu; the button on the banner for a file changed outside stays |
| 4 | Looking at another direction set changes the file | Small | Bug | Do | |
| 5 | Pushing tags writes other files without saying what that can cost | Small to medium | Behaviour | Do, but I thought it did say that | |
| 6 | An assistant is told of eleven layout problems, a person of one | Medium | Structure | Do | The assisstant needs more help than humans, most of the time. Still, the same issues should show up in the diagnostics panel |
| 7 | The rules for what makes a diagram valid exist twice, in the app and in the checker | Medium | Structure, with a bug | Do | Tentative: only if it does not cause major problems |
| 8 | Three features follow links, each by its own rules | Medium | Structure | Later | Not seen as a problem: the three need to follow links in quite different ways. Small helpers can be shared, but it is no task of its own now |
| 9 | A diagram is passed around as fifteen loose arguments | Small | Structure | Do | What is passed must be read-only or a copy, so that no part of the system can change the diagram in a way it should not |
| 10 | Drawing has no home, and part of it exists twice | Small, then medium | Structure | Do | The source of truth moves out of the export. An export is a stateless processor: it takes a read-only diagram, what is being shown (the highlight that is on, for example) and the drawing rules, and gives the output |
| 11 | Every side panel has to name all the others | Small | Structure | Do | It has to account for notes undocked into windows of their own. The dock holds one panel or nothing, and is hidden when empty; undocking hands the note to a window, and docking it or opening another panel sets what the dock holds |
| 12 | "Unsaved" is set by hand in some thirty places | Small | Structure | Do | Every change goes through the store, and the store decides what counts as unsaved and what becomes a step to undo: one place that defines a change, and one that defines a step |

The maintainer's notes are where each design starts, not where it has to end: something may come up on the way that makes the plan less good than it looked, and the design is then taken up again.

### 1. A save that is cut off destroys the file, and the recovery copy is not offered (12, 14)

- **Now:** the `.chd` is written over itself (`main/document/documentSaveExec.ts:302`), and so are notes (`:267`). A crash, a power cut or a full disk during the write leaves half a file. On the next open, `useWindowLifecycle.ts:98` reads the file first; that fails, and the check for a recovery copy, which comes after it, never runs. It would not help if it did: `recovery.ts:138` ignores a copy older than the file, and the broken file is the newer one.
- **Cost:** the person's diagram is gone while an intact copy, at most some seconds old, lies unmentioned in the app's own folder. 0040 promises the opposite. A diagram left with git conflict markers in it gets no offer either.
- **The same in the preferences:** they are also written over themselves, and a settings file that cannot be read is taken as the defaults, which the next small update writes back (`appPreferences.ts:89`). Palettes, default styles and starred diagrams are then lost.
- **Change:** write beside, flush, rename, as the recovery copy and the command line already do, in one shared helper; look for a recovery copy also when a file does not open.
- **Gain:** the worst loss the app can cause goes away.
- **Watch for:** a rename replaces a symbolic link, and Windows can refuse it while another program holds the file, so it needs a fallback. To be tried on both systems.

### 2. The rules of a change are written twice (7, 8, 9)

- **Now:** the editor and the assistant's operations each have their own code for adding a connection point, changing a behaviour's kind and states, nesting and un-nesting, removing, and creating elements and edges. The editor uses almost nothing from `shared/edit`. Tag seeding, geometry and carried bend points are shared already, which shows the way.
- **Cost:** they have already drifted apart, against the principle of one set of rules:
  - the assistant always stops at 12 connection points on a side; the editor follows the diagram's own limit;
  - a new container gets a faint fill in the editor and none from an assistant, and new elements get a default label only in the editor;
  - with two or more direction sets, the editor records a new edge's direction in each and an assistant does not;
  - an assistant can draw the same edge twice; the editor drops the second;
  - a text element takes a note and a link in the editor, and the file format allows both; the operations refuse them, rightly (see To discuss, 2).

  Each new rule has to be written and tested twice, and no test compares the two: the parity test compares the command line with the MCP server, which share the code anyway.
- **Change:** first a test that makes the same change both ways and compares the results, listing the differences that are accepted (a person's own default styles are one, since a shared rule cannot know them). Then move one rule at a time to `shared/`, called by both, starting with connection points and a behaviour's kind.
- **Gain:** one rule, one test. It is also the sound way to make `Canvas.tsx` (5,132 lines) smaller: what should leave it is the rules, and the gestures stay.
- **Watch for:** the editor works on React Flow's nodes and the operations on the file's, so each shared rule needs a small form both can use. Each step can change what an assistant produces, so each belongs in the changelog.

### 3. Two answers to "what have I changed?" (11, 12)

- **Now:** the panel of changes since the last save (`Canvas.tsx:1204`) and the close prompt (`useWindowLifecycle.ts:268`) use an older comparison that sees only elements and edges. The compare window and `chd diff` use `shared/compare`. 0132 says there is one engine and that the panel uses it.
- **Cost:** change a highlight, the legend, a required tag, a story, a threat or a setting, and the diagram is marked unsaved while the panel says "No changes since the file was last saved." The close prompt then gives no detail. A person may throw the change away on that answer. Each new diagram-level field is missed the same way.
- **Change:** the side panel and its comparison are deleted. "Changes since last save" opens the compare window, from the saved file to the working version, and the close prompt uses `shared/compare`.
- **Watch for:** what the panel shows and the compare window would not. Elements that were only moved or resized are left out of the comparison, so after nothing but a move it would seem that nothing has changed: it has to say how many. Unsaved note text has to be handed to it, as the comparison with a history step does. A diagram that was never saved cannot have a change put back there.
- **Gain:** one answer everywhere, and 0132 becomes true.

### 4. Looking at another direction set changes the file (4)

- **Now:** switching the direction set writes `activeEdgeDirectionSetId` and marks the diagram unsaved (`useEdgeDirectionSets.ts:44`).
- **Cost:** a reader who only looks is asked to save, and saving changes the default for everyone who opens the file. It breaks the agreed rule for views.
- **Change:** the switch stays in the session, and choosing the default becomes an action of its own. The field, the format and the command line stay as they are.
- **Gain:** all views follow one rule.
- **To decide on the way:** whether an export from the app draws the set on screen or the default. By 0201 it is the one on screen.

### 5. Pushing tags writes other files without saying what that can cost (3, 12)

- **Now:** a push writes each linked diagram at once (`main/tagging/requiredTags.ts:163`). The preview tells what will change in them.
- **Cost:** it does not say that undo will not take it back, or that one of them is open with unsaved work, which then meets a conflict at its next save (0040 catches it, so the work is not silently lost). If the second of three files cannot be written, the first is already changed, and the person is told "The change was not made" (`useTagCascade.ts:154`), which is then untrue. A linked diagram saved by a newer version loses what this version does not know; the warning for that (0118) is only given on opening.
- **Change:** say these in the preview, report per file what was written, and use the helper from finding 1.
- **Gain:** the one action that reaches outside the open diagram holds no surprises.

### 6. An assistant is told of eleven layout problems, a person of one (10)

- **Now:** `shared/edit/inspect.ts` and `edgeRouting.ts` know eleven kinds: overlaps, edges through elements, crossings, labels over things, elements outside their container and more. The app's Diagnostics shows only labels without room, and does not check the file the way `chd validate` does.
- **Cost:** the mentor over the author's shoulder talks mainly to assistants. A new check has to be connected to the app by hand, and nothing notices when it is not.
- **Change:** move the checks out of `shared/edit` and let Diagnostics read the same list.
- **Gain:** a check is written once and reaches both.
- **Watch for:** a person places things on purpose, so eleven kinds can nag. Which ones to show is the maintainer's choice; it must also be quick enough on a large diagram.

### 7. The rules for what makes a diagram valid exist twice, in the app and in the checker (1, 10)

- **Now:** the validator is a script in the skill, `validate_chd.mjs`, that restates rules from `src/shared` (connection points, icon paths, kinds). Two of its checks are instead generated from the shared code (0147).
- **Cost:** it has drifted: its list of elements with connection points leaves out behaviours, so an edge that names a point its behaviour does not have passes as valid and is not drawn. Each new kind or field must be remembered in a second place.
- **Change:** generate the rest the same way. The missing kind is a small fix that need not wait.
- **Gain:** "valid" means the same for the app, an assistant and a pipeline.
- **Watch for:** the script is installed with the skill and has to run on its own, without the app's code beside it. If sharing the rules makes that hard, stop: keep the two copies and add a test that they agree.
- **Aside:** the file contains NUL characters, so search tools take it for a binary file and skip it.

### 8. Three features follow links, each by its own rules (2, 3)

- **Now:** security scores, search and tags each have their own walk. They differ in how they stop at a loop, whether a diagram linked twice is read twice, and whether capitals matter on Windows. The path comparison itself is written four times.
- **Cost:** the same tree can be seen differently by two features. A view of the tree, a push through several levels or the repair of a moved diagram would each need a fourth walk.
- **Change:** one walk that the three use, with its rules written down.
- **Gain:** those later features become cheap, and drill-down is what sets this tool apart.
- **Watch for:** the security scores follow only the entities in the matrix, and the same diagram may have to count twice in a sum. That difference has to survive.

### 9. A diagram is passed around as fifteen loose arguments (1)

- **Now:** `toDiagramFile` takes fifteen arguments in order and is called in eight places. The last is optional.
- **Cost:** a new diagram-level field means editing all eight calls and the lists around them. Forgetting an optional one compiles and drops the field from that path; tests guard the main ones. Nearly every planned feature adds such a field.
- **Change:** pass the store's state, which already holds exactly these fields, as one object.
- **Gain:** a new field is added in one place, and the compiler finds what is missing.
- **Watch for:** the object is the live diagram, and the steps of the undo history share its elements, so a receiver that changed it would change both past the store. This is already so: the function passes the inner objects on as they are, and nothing stops a write. Make the parameter and the result read-only types, which the compiler checks at no cost while running. Copy only where the receiver has to change it. The caller says which version it means: the present one, or a step of the history.

### 10. Drawing has no home, and part of it exists twice (5, 6)

- **Now:** the rules for how things look are in `shared/export`, and the canvas, the layout, the edges and the operations import them from there. Padding, corner sizes, the legend box and the page colours are typed once in the CSS and once in the export (0124 accepts this). One colour has a test that the two agree.
- **Cost:** changing the look of the canvas can make exports wrong without anything failing, against 0201. Someone changing "the export" may not see that it changes the app.
- **Change:** move the drawing rules to a folder of their own, which the screen and the exports both read. Where a value has to stay in the CSS as well, a test compares the two, as the test for that one colour does.
- **Gain:** the folder says what the code is, and a drift is caught.

### 11. Every side panel has to name all the others (8)

- **Now:** one panel shows at a time, kept so by eleven separate settings. Thirteen functions in `canvas/usePanels.ts` each turn off the other ten.
- **Cost:** a new panel means editing all of them, and one forgotten leaves two panels open at once. Nothing tests it.
- **Change:** one value that says which panel is open.
- **Gain:** about 200 lines fewer, and the fault cannot happen.

### 12. "Unsaved" is set by hand in some thirty places (12)

- **Now:** the store marks the diagram unsaved on every ordinary edit, and the features call `markDirty()` as well. Most of those calls are redundant. The ones after a quiet write are needed, and only a comment says which are which.
- **Cost:** a new quiet write without the call is lost on closing, without a question. 0040 and 0202 both say that nothing checks it.
- **Change:** the store decides both, for every write: whether it makes the diagram unsaved, and whether it is a step to undo. The features no longer call `markDirty()`. Best done with finding 4, which removes one of the real cases.
- **Gain:** the rule no longer rests on memory.

## Each subdomain, checked off

| | Subdomain | Conclusion |
|---|---|---|
| 1 | Enabling dense diagrams through a small set of foundations | Findings 7 and 9. The format, its defaults and reading older files are sound and tested. |
| 2 | Giving depth on demand | Finding 8. |
| 3 | Keeping linked diagrams consistent | Findings 5 and 8. |
| 4 | Getting it across to an audience | Finding 4; the question on the security matrix below. |
| 5 | Making dense information easy to process | Finding 10. |
| 6 | Showing diagrams wherever they're needed | Finding 10. One renderer for the app and the command line is right. |
| 7 | Making sure the same action gives the same result | Finding 2. |
| 8 | Giving the author control over what the layout means | Findings 2 and 11. One store with one undo history (0202) is right, and makes later features easy. |
| 9 | Giving assistants the right tools to work well and safely | Findings 2 and 7. Nothing to change in the front doors: one implementation, a parity test and guarded writes. |
| 10 | Guiding the author towards quality | Findings 6 and 7. |
| 11 | Understanding what changed | Finding 3. The engine itself is sound. |
| 12 | Keeping the user informed and in control | Findings 1, 3, 5 and 12. |
| 13 | Letting the tool adapt to how you work | Finding 1, for the settings file. Otherwise nothing to change: one object, defaults filled in at every entry. |
| 14 | Giving you a platform you can trust | Finding 1. Otherwise left to the adversarial review. |
| 15 | Making the tool useful at every level of skill | Nothing to change in the structure: unused fields stay out of the file. Whether the app feels simple to a beginner cannot be read from code. |
| | Internal | Nothing to change. The command line and the extension import a few files from `main/`. It reads oddly, but the parity test builds and runs both, so an Electron import there should make it fail. |

**What the structure makes easy:** new kinds of behaviour, new checks for assistants, new commands that reach both front doors, anything built on undo or comparison. **What it makes hard:** a new diagram-level field (9), a new rule for editing (2), anything that works on the tree of linked diagrams (8).

## To discuss

1. **The matrix's hidden rows and columns** are saved (0082). By the rule for views, what is shown now belongs to the session. Against that, 0082 makes hiding the gentle alternative to removing, and someone who hides a row for good would have to redo it at each opening. **Settled: stays saved, nothing changes.** Like the default direction set, it says what is shown by default. The file keeps track of every risk; those judged irrelevant or negligible are hidden so they make no noise, and stay there for whoever wants the complete picture later.
2. **May a text element have a note and a link?** The editor and the file format say yes, the operations no. **Settled: no, the editor is wrong.** Text is a help in the picture, an explanation laid on top. It is not part of the architecture and has no context of its own. The editor stops offering both, and a note or a link a text element already has is dropped when the diagram is read, with a word to the person that it was. It is on the list of [fixes](fixes.md).
3. **0138 accepts "a second path"** for edits that must produce what the editor would. **Settled: it can be read the wrong way, and is put clearly when finding 2 is done.** What was meant is two ways in: a person drags and changes things continuously, an assistant sends one whole operation at a time. Both end in the same rules and the same result, and the code is not to be written twice. The maintainer checks the new wording before it goes into the ADR.

## Documents that are missing or out of date

Not gone through with the maintainer yet. That happens after the [code review](epics/0257-review-the-code.md), together with the other small fixes.

**A decision the code does not keep.** Settled by the finding, if it is picked; otherwise the document has to change.
- 0132: says the changes panel uses the one engine (finding 3).
- 0040: calls the save crash-safe (finding 1), and describes switching the direction set as a saved change (finding 4).

**Missing.**
- The rule for views, for all views at once.
- How the tree of linked diagrams is followed.
- Which way the subdomains may depend on each other.
- Glossary: behaviour, visibility set, story, reference image, security matrix.

**Out of date.**
- Glossary: a link is "kept inside" the diagram's folder; 0115 lets reading and opening follow one outside it.
- `architecture/overview.md`: the feature table lacks `visibility`, `stories`, `edit`, `layout`, `stencils`, `portals`, `crossings` and others, and calls one level of tag copying a "link-tree walk".
- `architecture/ai-integration.md`: "there is no automatic layout"; there is a `layout` operation.
- `architecture/export.md`: links to `decisions/…` should be `../decisions/…`.
- 0082, 0103 and 0124 name old places or fields (0124: `src/shared/svg/`). 0126 names `pushSnapshot` and lists a store as rejected, which 0202 reversed.
- Comments: `useDirtyState.ts:5` (the undo stack covers only nodes and edges), `usePanels.ts:90` (the matrix is a prototype without data), `shared/tagging/cascade.ts:10` (cites an epic), `nodeFields.ts:70` (broken sentence). The message in `parse.ts` says "diagram.json".
