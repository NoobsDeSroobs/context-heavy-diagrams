# What undo covers (working document for [0247](epics/0247-rethink-undo-and-redo.md))

We fill this in together: write in **Your call** (or under a question), and I answer, adjust and add rows. An empty call means you agree with the proposal. **Nothing is decided yet:** we argue it out first and then decide. Delete the file once the design is settled.

- A **step** is one press of Ctrl+Z.
- **Today** is read from the code on 2026-12-30, not tried in the app.

## Rules to settle first

They decide most rows below.

| # | Question | Proposal | Your call |
|---|---|---|---|
| R1 | What can be undone at all? | Everything saved in the diagram file | Ideally everything saved in the diagram, but with practical limitations if we hit major hurdles.|
| R2 | What is one step? | One thing you did (a gesture, a committed field, a command), however much it changed | One complete change the user performed, for example 60 left arrow nudges is one complete change if it was done in one go. It also has to cover a meaningful amount of work, so restricting it to once every x seconds is defensible.|
| R3 | If nothing changed, is there a step? | No. Today, clicking into a number or colour field, or pressing a bend point without moving it, takes a step: the next Ctrl+Z seems to do nothing, Redo is lost and the diagram counts as changed | No change, in which I also include no meaningful change, should not consume a step.|
| R4 | When does typing or dragging become a step? | When you finish: Enter or leaving the field, releasing the mouse, closing the picker | Agreed. We have to go through each interaction to define and verify what closing the change means, but the examples mentioned are all correct.|
| R5 | Should undo show you what it changed? | Yes: select it and bring it into view if it is off screen. Today nothing | Let me defer this one for later consideration.|
| R6 | What if what it changes is hidden by a visibility set? | Undo it anyway and say so | This opens an interesting question. Should we make undo also undo hiding and showing visibility sets, toggling highlights, etc.? What about selecting elements? It is a pain to misclick once and lose all your selections, but is that a good enough reason? <br>In any case, an actual change should be undone even if hidden, and I think both telling and showing the hidden set are valid solutions.|
| R7 | What is never undone? | View (pan, zoom), selection, open panels, highlights switched on, sets hidden, preferences | See above, but I agree on view, GUI changes like opening panels, and preferences. Diagram settings not included in preferences here.|
| R8 | What about files beside the diagram (notes, linked diagrams, other diagrams)? | Undo changes this diagram only, and never deletes or rewrites a file. Notes follow their element, as today | We edit just that file, so any linked diagram is unchanged, but the link to the linked diagram can be undone, for example. Notes should change to the old version, but that is only in memory. First when the user saves is the in memory version written to disk. That said, I think we should look into how we handle editing notes. Is it the same undo system or a separate one for that note until focus is lost or the note is closed?|
| R9 | When is the history lost? | Closing, opening another diagram. Today also when reloading after an outside change: should that be a step instead? | Closing the diagram, for sure. With multiple diagrams open none have been closed so each have their own undo history. Reloading should be a step, I think, to let people undo a reload to save work they had or to go back and forth to see what changed. If it is very expensive I can back down on this.|
| R10 | How many steps? | 50 today. More is cheap, since unchanged elements are shared between steps | This should be a preference setting, but lets defer this for a later discussion. It can easily be changed at some point.|
| R11 | Can you undo past a save? | Yes, as today, and the diagram then counts as changed | Agreed. You can also undo past any saved states, if we implement that, which means we can jump forward to that state again as the next step. Still, leave that for later.|
| R12 | How are repeated small changes (arrow keys and the like) kept from filling the history? | One step per burst. It holds the state from before the first press; later presses join it until a pause of about a second, another action or another selection. Key release alone is not enough: ten taps are ten releases | There has to be a cooldown for minimum time taken, but also a maximum time taken. If I make edits continuously without leaving a second gap, then it can take arbitrary long before a step is registered. |

## Under discussion, round 2

My answers to your calls. Argue back in **Your answer**.

| # | Topic | My argument | Your answer |
|---|---|---|---|
| D1 | The rule itself (R1, R7, direction sets) | **What the diagram says is undoable; how you are looking at it is not**, even when the file remembers it. Pan and zoom are not saved (I was wrong about that), so this is about the active edge direction set: switching it flips edges in the file, and is not a step | Pan and zoom should not be in the file at all |
| D2 | Hiding sets and highlights as steps (R6, R7) | Against. Undo three edits to look at something, click a highlight, and Redo is gone: the three edits are lost. And after showing a story, Ctrl+Z would replay every show and hide before it reached your edit. A change to a hidden element is still undone, and the app says so | We agree: showing and hiding sets and highlights are not steps |
| D3 | Selection as steps (R6, R7) | The lost selection is a real pain, but as steps it has the Redo problem of D2 on every click. I would add a separate **Reselect** command, and let a step remember what was selected, so undo selects it again. Against me: Photoshop and Blender do undo selections | We agree |
| D4 | A maximum time (R12) | I think it protects nothing: the step holds the state from before the first press, so it exists at once and Ctrl+Z works at any moment. A maximum only adds a stop halfway through one move, somewhere you never meant to stop | No maximum needed. A minimum, say 5 seconds: you often move many boxes and arrows in quick succession while trying layouts |
| D5 | "Once every x seconds" (R2) | Only for repeats of the same action on the same things. A limit across all actions would merge a delete and a move made within x seconds, and one Ctrl+Z would undo both | We agree (see D4, round 3) |
| D6 | "No meaningful change" (R3) | Meaningful should mean that what would be saved differs, never a size limit: a one-pixel move counts. Nudging right and then left in one burst leaves no step | We agree |
| D7 | Note checkpoints | One Ctrl+Z on the canvas could then take away an hour of writing, with the note closed so you do not see it go. If checkpoints are steps, undo has to open or name the note. The other choice: notes keep their own history and never enter this one | |
| D8 | Creating a note where a file exists | Worse than a missing warning: from the code, Save replaces the old file without asking. It happens when an element lost its note link but the file stayed (not tried) | |
| D9 | Reload as a step (R9) | Cheap for the diagram. But after undoing a reload, saving overwrites what the other program wrote. I would allow it and ask at that save | We agree |
| D10 | "Fetch tags from children is undone" | I read it as: pulling tags up can be undone, pushing them down cannot. Is that what you meant? | Yes|

## Round 3

| # | Topic | My argument | Your answer |
|---|---|---|---|
| D4 | The 5-second minimum | Yes for going on with the same things: move one box, adjust it twice more, one step. Not across different boxes: while trying layouts you often want only the last move back, and what Ctrl+Z does would depend on how fast you worked. To get back to before the whole experiment, lock a point; to reach further, raise the limit of 50 | We agree: limited to the same element. Only back to back (A, B, A is three steps), and a selection moved together counts as one thing |
| D7 | Note checkpoints, an example | Move a box. Write in a note for twenty minutes and close it. Press Ctrl+Z to take back the move: the writing disappears first, with nothing to see on the canvas. Press again, the box moves. Make any change and Redo is gone, and the writing with it. The note editor's own undo ends when the note is closed or previewed | |
| D7 | Two ways out | **A:** note text never enters the diagram's history; each note keeps its own while the diagram is open. **B:** it is a step, and undoing it opens the note and says what came back and how to redo. I lean to B | |
| D8 | A list of fixes beside the epics | For it: one file, a few lines per fix, removed when done. A fix that needs a design talk or more than one pull request becomes an epic. The note that replaces a file would be on it | Yes: its own list, beside the epics folder ([fixes.md](fixes.md)) |

## Creating and removing

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| New element from the palette (entity, container, text, behaviour, line) | Yes | One per element | |
| New element, then typing its name | Two steps | One step, or two? | Two|
| Drag a connection onto empty canvas (element and edge) | Yes, one step | As today | |
| Bulk create | Yes, one step | As today | |
| Duplicate, paste, drag-copy | Yes, one step | As today | |
| Delete or cut (a container's children move up a level) | Yes, one step; notes come back | As today | |
| Order in the layer panel | Yes | One per drag | |

## Position and size

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| Drag an element, also into or out of a container | Yes | One per drag | |
| Move with the arrow keys | **No**. It now counts as changed and is saved (fixed 2026-12-30) | One per burst (R12) |  |
| Resize, rotate | Yes, but rotating takes a step per mouse move | One per gesture | |
| Type a position, size or angle | Yes | One per field | |
| Align, distribute, tidy | Yes, one step | As today | |
| Attach contained elements, detach from container | Yes | As today | |
| Lock, unlock | Yes | As today. Or is locking not worth a step? | It is worth a step, I think. The cost of being overprotective is hitting Z twice.|

## Edges and lines

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| New edge | Yes | One | |
| Reconnect an end | Yes | One | |
| Reverse direction | Yes | One, also for several edges | |
| Attach automatically, attach here | Yes | One | |
| Add, move, remove a bend point or segment; its curve weight | Yes, but dragging takes a step per mouse move | One per gesture | |
| Reset route | Yes, one step | As today | |
| Slide a label along the edge | Yes | One per drag | |
| Add, move, remove a gap (portal) | Yes | One per action | |
| Points of a freeform line | Yes, but dragging takes a step per mouse move | One per gesture | |

## Text

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| Label of an element or edge | Yes, when committed and different | As today | |
| Note text | Only the editor's own undo, while you type in it | Stays with the editor, not the diagram's history | This relates to the answer I gave above, but if the note editor has its own text undo, then that is fine. We save a step to the diagram undo history when the note is checkpointed through closing, saving, or losing focus.|
| Creating a note | No | Undo unlinks it; the file stays | Agreed, but this leads to a potential bug we might have to fix. What happens if a user creates a note, then unlinks or undoes the link, then create the same note again? The file already exists, so the editor should warn the user to either load the existing one, or overwrite it.|

## Looks and element data

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| Dropdowns and checkboxes in Properties | Yes | One per choice | |
| Number and colour fields, dragging a number | Yes (see R3) | One per visit to the field | |
| Style brush | Yes, one step | As today | |
| Add or remove an icon | Yes | One | |
| Connection points | Yes | One per action | |
| Behaviour kind, state, label side; container label side | Yes | One per choice | |
| Tags on an element | Yes | One per committed change | |
| A cell in the security matrix | Yes | One | |
| References | Yes | One | |
| Link to a new or existing diagram | **No**: it is saved at once, with no step | One; a new diagram file stays | |
| Remove a link | Yes | As today | |

## Whole-diagram things

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| Required tags (the template) | **No**, although it rewrites elements | One, template and elements together | |
| Pull tags up from linked diagrams | No | As the row above | |
| Push tags down to linked diagrams | No (writes other files) | Stays outside undo (R8) | Fetch tags from children is undone.|
| Highlights: add, colour, remove, remove group | No | One per action | |
| Legend entries, and which line new edges follow | No | One per action | |
| Visibility set: add, rename | No | One | |
| Visibility set: delete | Partly: membership returns, the set does not | One, all of it | |
| Put elements in a set, take them out | Yes | One | |
| Stories: add, rename, delete, steps, actions | No | One per action | |
| Edge direction sets: add, rename, delete, style | No | One per action | |
| Switch the active direction set | No, and it rewrites the stored steps | A view change, not a step? It does flip edges in the file | This relates to the big question at the top of all this. Changes that affect the file should be steps, but what about changes that only effect the in app view you work with? It has to be settled before I can answer.|
| Security matrix: threats, scales, adding an entity | No | One per action | |
| Security matrix: remove a threat or an entity | No on purpose, and it rewrites the stored steps | One, with its assessments | |
| Diagram settings: font, label background, connection point limit, gravity presets | No | One per change | |
| Remove a missing file's reference from Diagnostics (waits for Save) | No, but it can be taken back there until saved | One | |

## Changes from elsewhere

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| Put one element back from a comparison, or from the Changes panel | Yes | As today | |
| Reload after another program changed the file | Clears the history | One step (R9)? | |
| Repairs made while opening a file | No step, counts as changed | As today | |

## Locked versions (parked until the list is done)

A possible feature: in a new undo history window, lock a point so it stays however many changes follow. Working memory only, lost when the diagram or app is closed.

## Anything missing?

Add rows or questions here.
