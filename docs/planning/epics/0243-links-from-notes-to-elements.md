# 0243: Links from notes to elements

## Status
Built 2026-12-26, for 0.23.0; to be tried in the app.

## Goal
A note can link to something else in the same diagram, so that reading it leads you around the canvas. A linked note opens in the dock; a note you want to keep on screen is undocked first.

## Decided

### Links
- Ordinary Markdown with the id. `[Main process](#<id>)` shows the target; `[Main process](#<id>/note)` shows it and opens its note.
- Targets: an element, a connection, a visibility set. Only entities, containers and text have notes, so `/note` means something on those alone.
- Hover highlights, a click pans. The canvas moves only on a click; zoom and selection stay as they are.
- A `/note` link opens the note in the dock, in place of the one there (changed 2026-12-26 after trying it: no window pops up by itself).
- A target that is hidden or gone, or `/note` on something with no note, gives a warning in the app's alert dialog, naming the reason (for a hidden one, the set). The link changes no visibility. A dead link is greyed in the note.
- Links stay text in the Ctrl+hover card, and stay inside one diagram.

### Note windows
- Notes only: every other panel stays fixed in the dock.
- Windows inside the app, not OS windows. No tabs.
- The Notes panel and a floating window are one note view in two frames, both editable, with Dock and Undock.
- A floating window closes with its own ✕, without docking first.
- A note is open in one place only: a link to it brings its window to the front, or flashes the dock.
- The dock holds one note. Docking a second swaps them: the docked one takes the window's place.
- A click raises a window (reference images too), and Esc closes the front one.
- Windows close with the diagram or with their element; positions are not saved.
- An undocked note stays open when another panel takes the dock.

### Other
- HTML export: the links work in the page, only for ids that are in the diagram.
- Not a beta.
- Links go dead when their target is cut and pasted (a paste gives new ids). Accepted for now.

## Tasks
- [x] Parse `#<id>` and `#<id>/note` and resolve the target
- [x] Highlight on hover, pan on click, without changing the selection
- [x] The warnings, and the greyed dead link
- [x] One note view, docked or floating, with a window stack shared with the reference images
- [x] More than one note open: loading, saving, outside changes, dropping clean copies
- [x] "Copy link" on an element, a connection and a visibility set
- [x] Rewrite the links between elements that are copied and pasted together
- [x] HTML export: the links work in the page
- [x] `docs/file-format.md` and what assistants are told describe the link form
- [x] Tests, an example diagram, `CHANGELOG.md`, the app's own diagrams
- [x] `inspect` gives the id of a visibility set, and `chd validate` warns about a link that leads nowhere

Not in this version: broken links in Diagnostics.

## Notes

### Challenges
- Nobody types ids, so without "Copy link" a person cannot write a link. An assistant takes the id from `inspect_diagram`.
- The link text does not follow a rename.
- The code assumes one open note in several places (`usePanels`, `useOutsideChanges`, the note load in `Canvas`).
- The HTML export writes a link as its text followed by the address. Its note writer writes no attributes, on purpose (`src/shared/export/htmlNotes.ts`): an in-page link has to be a checked exception.
- A click is handled in the app and never navigates the window ([ADR 0112](../../decisions/0112-electron-hardening-sandbox-and-navigation.md)).
- Outside the app (GitHub, another editor) these links go nowhere. Linking the other note's file would work there but break on a rename.

### OS windows, if wanted later
Not tried. Electron lets the page open a blank window and draw into it, so state is shared with no messaging. It needs the window-open guard to allow that one kind (ADR 0112), styles and theme copied, keys forwarded, and each panel moved there audited for its use of `window` and `document`.

### Already there
- The Notes panel can be opened for any element by id (`openNotesPanel`).
- Reference images have a floating, resizable window (`ReferenceWindow.tsx`).
