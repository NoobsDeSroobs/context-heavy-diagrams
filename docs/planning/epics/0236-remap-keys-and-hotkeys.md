# 0236: Remap keys and hotkeys

## Status
In Progress. Raised 2026-12-15 by the maintainer. The inventory is done (2026-12-16); the design pass is next.

## Goal
Let a person change the key or hotkey of a command to suit their hands, their keyboard or another program's habits, and set it back to the default.

## Why
The defaults are fixed. A person whose keyboard layout lacks a key, who has a conflicting shortcut in their window manager, or who is used to another editor cannot change them.

What exists (2026-12-15):
- One registry, [`commands.ts`](../../../src/renderer/src/commands.ts). A command may carry a `binding` (a key, whether Ctrl or Cmd is held, whether Shift is held); the menus' key labels, the Help → Keyboard shortcuts page ([0120](../completed-epics.md#0120-help--keyboard-shortcuts--gestures-page)) and the command palette all read it, and one function matches a key press to a command.
- Gestures with a modifier (Alt+drag, Ctrl or Cmd and hover, Shift) are display-only text in the registry. They are handled directly in `Canvas.tsx` and in several panels, and so are some plain keys, outside the registry.

## Inventory (2026-12-16)
Where a key press is handled today, and whether it can be a binding.

**1. In the registry, dispatched by one `window` keydown handler in `Canvas.tsx` (`findKeyCommand`): 20 commands.** File: new, open, save, save as, close. Edit: undo, redo, cut, copy, paste, duplicate. Style: copy, paste. Selection: select all, tidy up, Escape. View: fit, command palette, present (F5), animate edges. Search: toggle. These can be bindings as they are. Three notes:
- `selection.escape` is not one action: it closes the topmost of about 25 panels and popups, else deselects. Its binding can move; the chain stays.
- A binding is `key` (lower-cased `event.key`), `mod` (Ctrl *or* Cmd, never told apart) and `shift`. It has no Alt, and Alt is ignored, so Ctrl+Alt+N runs *New*; on Windows AltGr arrives as Ctrl+Alt.
- Matching on `event.key` breaks where a key needs Shift to type: Ctrl+0 (*Fit*) cannot be pressed on an AZERTY keyboard, and `shift: true` with a symbol would never match. A person remapping is the cure for the first; the matcher decides the second (`event.code` is by position, `event.key` by what is printed).

**2. In the registry as display-only text, handled elsewhere.** *Delete / Backspace* and *Arrow keys* (React Flow: `DELETE_KEYS` in `flowTypes.ts`, its own arrow nudge), *Enter / Shift+Enter* in search and in a label, *Esc* in a label, *Mod+Enter* in the bulk-create dialog. React Flow's `deleteKeyCode` accepts a list, so Delete can be remapped; its arrow nudge cannot without a replacement (see the comment in `Canvas.tsx` on why a second handler double-moved).

**3. Not in the registry at all, plain keys with their own `keydown` listener.**
- The presenter (`handlePresenterKey` in `useStories.ts`): arrows, PageUp/PageDown, Space, Enter, Backspace, Home, End, Esc. While presenting, these are the only shortcuts.
- The comparison review (`useCompareReview.ts`): N or Down, P or Up, Space; plain keys, off when a field has focus. Not on the Help page.
- Not on the Help page either: the Escape and Enter of each popup and field (about 30 places), Up, Down and Enter in the command palette and in `ComboSelect`, Left and Right on a resizable panel edge (`useEdgeResize.tsx`), Space and arrows in the menu bar.
These are keys of a focused widget and of a mode, so they should not be remappable one by one; a mode's keys (the presenter's) are the one case worth a decision.

**4. Modifier gestures with the mouse (display-only, in `Canvas.tsx` and the nodes).** Shift+click and Shift+drag (selection; `multiSelectionKeyCode="Shift"`), Ctrl/Cmd+click (follow a link), holding Ctrl/Cmd (peek at a note, move an edge), Alt+drag (duplicate; slide a label), Ctrl+drag (take bend points along). `useModifierDragDuplicate.ts` already names its modifier in one constant. Keys only; the page lists them.

**5. Outside the renderer.** The menu bar is the app's own (the native one is hidden), so its accelerators are only labels from the registry and there is nothing native to remap. `electron-toolkit` handles F12 (development builds) and ignores Ctrl+R (production), in `main/index.ts`. Keys the operating system keeps (Alt+F4, Cmd+Q, Cmd+H) never reach the page.

**Not touched by the registry today:** the Help page and the palette read it, and no command is stored in a preference. Tests: `commands.test.mjs` (the matcher), `paletteActions.test.mjs`.

## Questions for the design pass
- What can be remapped: only the keys in the registry, or the gestures too? A modifier-drag cannot be rebound the way a key can; the likely answer is keys only, with the gestures listed.
- Keys that are handled outside the registry have to move into it first. How many are there?
- One chord per command, or several? A key that means two things depending on focus (a text field, a dialog, a panel).
- Conflicts: refuse, warn, or take the key from the other command. Keys the operating system or Electron keeps (Ctrl+W, Cmd+Q).
- Layout and platform: bindings are by `event.key` today. A layout where the key is missing, Cmd on a Mac and Ctrl elsewhere (a person's own binding follows the same rule or is per platform).
- Where it is stored: the person's preferences, never the diagram (and the command line and the assistants have no keys). Stored by command id, so a renamed command keeps its binding, and an unknown id is dropped.
- Where it is set: a screen in Preferences, or editable rows on the Help → Keyboard shortcuts page, with a search box and Reset. It builds on the one settings panel with two tabs ([0235](../completed-epics.md#0235-redesign-the-diagram-settings-and-preferences-panels)).
- Does the page and the palette show the person's keys, and the default beside it when it differs?

## Tasks
- [x] An inventory: every key handled in the renderer (registry or not), its context (global, canvas, text field, dialog) and whether it can be a binding.
- [ ] Move the plain keys that sit outside the registry into it.
- [ ] Mock-ups of the editing screen, with the conflict and reset cases.
- [ ] The design pass with the maintainer: scope, conflicts, storage, where it is set.
- [ ] Build it: the stored bindings (additive in the preferences), the matcher reading them, the editor, Reset.
- [ ] Tests: the matcher with a remapped key, a conflict, a reset, an unknown id; and the page and the palette showing the person's keys. Linux and Windows both, and Cmd versus Ctrl, since only one can be tried here.

## Notes
- Nothing here touches the file format.
