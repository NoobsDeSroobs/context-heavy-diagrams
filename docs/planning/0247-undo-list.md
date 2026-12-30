# What undo covers (working document for [0247](epics/0247-rethink-undo-and-redo.md))

We fill this in together: write in **Your call** (or under a question), and I answer, adjust and add rows. Empty means not decided. Delete the file once the design is settled.

- A **step** is one press of Ctrl+Z.
- **Today** is read from the code on 2026-12-30, not tried in the app.

## Rules to settle first

They decide most rows below.

| # | Question | Proposal | Your call |
|---|---|---|---|
| R1 | What can be undone at all? | Everything saved in the diagram file | |
| R2 | What is one step? | One thing you did (a gesture, a committed field, a command), however much it changed | |
| R3 | If nothing changed, is there a step? | No. Today, clicking into a number or colour field, or pressing a bend point without moving it, takes a step: the next Ctrl+Z seems to do nothing, Redo is lost and the diagram counts as changed | |
| R4 | When does typing or dragging become a step? | When you finish: Enter or leaving the field, releasing the mouse, closing the picker | |
| R5 | Should undo show you what it changed? | Yes: select it and bring it into view if it is off screen. Today nothing | |
| R6 | What if what it changes is hidden by a visibility set? | Undo it anyway and say so | |
| R7 | What is never undone? | View (pan, zoom), selection, open panels, highlights switched on, sets hidden, preferences | |
| R8 | What about files beside the diagram (notes, linked diagrams, other diagrams)? | Undo changes this diagram only, and never deletes or rewrites a file. Notes follow their element, as today | |
| R9 | When is the history lost? | Closing, opening another diagram. Today also when reloading after an outside change: should that be a step instead? | |
| R10 | How many steps? | 50 today. More is cheap, since unchanged elements are shared between steps | |
| R11 | Can you undo past a save? | Yes, as today, and the diagram then counts as changed | |
| R12 | How are repeated small changes (arrow keys and the like) kept from filling the history? | One step per burst. It holds the state from before the first press; later presses join it until a pause of about a second, another action or another selection. Key release alone is not enough: ten taps are ten releases | There has to be a cooldown, or the state is saved on key release |

## Creating and removing

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| New element from the palette (entity, container, text, behaviour, line) | Yes | One per element | |
| New element, then typing its name | Two steps | One step, or two? | |
| Drag a connection onto empty canvas (element and edge) | Yes, one step | As today | |
| Bulk create | Yes, one step | As today | |
| Duplicate, paste, drag-copy | Yes, one step | As today | |
| Delete or cut (a container's children move up a level) | Yes, one step; notes come back | As today | |
| Order in the layer panel | Yes | One per drag | |

## Position and size

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| Drag an element, also into or out of a container | Yes | One per drag | |
| Move with the arrow keys | **No**. It also does not count as changed, so Ctrl+S alone does not write the move (a bug) | One per burst (R12) | Wait with it: a step per press would fill the 50 at once |
| Resize, rotate | Yes | One per gesture | |
| Type a position, size or angle | Yes | One per field | |
| Align, distribute, tidy | Yes, one step | As today | |
| Attach contained elements, detach from container | Yes | As today | |
| Lock, unlock | Yes | As today. Or is locking not worth a step? | |

## Edges and lines

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| New edge | Yes | One | |
| Reconnect an end | Yes | One | |
| Reverse direction | Yes | One, also for several edges | |
| Attach automatically, attach here | Yes | One | |
| Add, move, remove a bend point or segment; its curve weight | Yes | One per gesture | |
| Reset route | Yes, one step | As today | |
| Slide a label along the edge | Yes | One per drag | |
| Add, move, remove a gap (portal) | Yes | One per action | |
| Points of a freeform line | Yes | One per gesture | |

## Text

| Change | Today | Proposed step | Your call |
|---|---|---|---|
| Label of an element or edge | Yes, when committed and different | As today | |
| Note text | Only the editor's own undo, while you type in it | Stays with the editor, not the diagram's history | |
| Creating a note | No | Undo unlinks it; the file stays | |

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
| Push tags down to linked diagrams | No (writes other files) | Stays outside undo (R8) | |
| Highlights: add, colour, remove, remove group | No | One per action | |
| Legend entries, and which line new edges follow | No | One per action | |
| Visibility set: add, rename | No | One | |
| Visibility set: delete | Partly: membership returns, the set does not | One, all of it | |
| Put elements in a set, take them out | Yes | One | |
| Stories: add, rename, delete, steps, actions | No | One per action | |
| Edge direction sets: add, rename, delete, style | No | One per action | |
| Switch the active direction set | No, and it rewrites the stored steps | A view change, not a step? It does flip edges in the file | |
| Security matrix: threats, scales, adding an entity | No | One per action | |
| Security matrix: remove a threat or an entity | No on purpose, and it rewrites the stored steps | One, with its assessments | |
| Diagram settings: font, label background, connection point limit, gravity presets | No | One per change | |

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
