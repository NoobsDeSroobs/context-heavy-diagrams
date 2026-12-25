# 0243: Links from notes to elements

## Status
Not Started

## Goal
A note can link to something else in the same diagram, so that reading it leads you around the canvas. A linked note opens in a window of its own, and the note you were reading stays where you left it.

## Tasks
- [ ] Decide the open questions below
- [ ] Link form in the Notes panel: show an element, a connection or a visibility set; open an element's note
- [ ] Highlight on hover and pan on click, without changing the selection
- [ ] A window for a linked note, beside the one being read
- [ ] "Copy link" on an element, a connection and a visibility set
- [ ] Rewrite the links between elements that are copied and pasted together
- [ ] Diagnostics lists links whose target is gone
- [ ] HTML export: the links work in the page
- [ ] `docs/file-format.md` and what assistants are told describe the link form
- [ ] Tests, an example diagram, `CHANGELOG.md`

## Notes

### Wanted
- Link targets: an element, its note, a visibility set.
- On hover or click, the camera goes to the target and highlights it.
- A linked note gets a new window: you often go on reading the first note, or read it while referring to the linked one. A Back button in one panel does not do this.

### Proposed, not yet decided
- Ordinary Markdown with the id: `[Main process](#<id>)` shows the target, `[Main process](#<id>/note)` also opens its note. Elsewhere it is only a link that goes nowhere. Connections and sets have no notes.
- Hover highlights, click pans. Panning on hover would move the canvas each time the pointer crosses a link.
- A link to a set highlights its members and does not show or hide the set.
- The linked note is read-only at first, and shows unsaved edits as the Ctrl+hover card does.
- Links stay text in the Ctrl+hover card, which cannot take the pointer.
- Links stay inside one diagram; linked diagrams are not covered in the first version.

### Open
- Which window? Floating inside the app (as reference images are; the leaning) or a desktop window that can go on a second screen. Unsaved note text and the canvas live in the main window, so a desktop window needs new messages between windows, and so a design pass ([ADR 0112](../../decisions/0112-electron-hardening-sandbox-and-navigation.md)).
- What does a link to a hidden element do: say it is hidden, or show its set?
- Should `chd validate` report broken links? Notes are separate files from the diagram.
- Does it ship as a beta?

### Challenges
- Nobody types ids, so without "Copy link" a person cannot write a link. An assistant takes the id from `inspect_diagram`.
- A deleted target leaves a dead link. The link text does not follow a rename.
- Pasted elements get new ids.
- A floating window covers part of the canvas, so a pan has to put the target in the part left uncovered.
- A hover on a target outside the view shows nothing.
- The HTML export writes a link as its text followed by the address, so each link would show an id. Its note writer writes no attributes at all, on purpose (`src/shared/export/htmlNotes.ts`): an in-page link has to be a checked exception, to an id that is in the diagram.
- A click must be handled in the app and never navigate the window (ADR 0112).

### Already there
- The Notes panel can be opened for any element by id (`openNotesPanel`).
- Search and Diagnostics already frame an element (`revealNode`).
- Reference images have a floating, resizable window (`ReferenceWindow.tsx`).
