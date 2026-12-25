# 0236: Remap keys and hotkeys

## Status
Parked (2026-12-17), in `epics/later/`. Raised 2026-12-15 by the maintainer. The inventory is done (2026-12-16); the design pass reached a smaller scope (below) and stopped there, to release 0.20.0 first.

## Goal
Let a person change the key or hotkey of a command, and the modifier key of a mouse gesture (Alt in Alt+drag, say, but not the drag), to suit their hands, their keyboard or another program's habits, and set it back to the default.

## Why
The defaults are fixed. A person whose keyboard layout lacks a key, who has a conflicting shortcut in their window manager, or who is used to another editor cannot change them.

What exists (2026-12-15):
- One registry, [`commands.ts`](../../../../src/renderer/src/commands.ts). A command may carry a `binding` (a key, whether Ctrl or Cmd is held, whether Shift is held); the menus' key labels, the Help → Keyboard shortcuts page ([0120](../../completed-epics.md#0120-help--keyboard-shortcuts--gestures-page)) and the command palette all read it, and one function matches a key press to a command.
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
- Not on the Help page either: the Escape and Enter of each popup and field (about 30 places), Up, Down and Enter in the command palette and in `ComboSelect`, Left and Right on a resizable panel edge (`useEdgeResize.tsx`), and Escape in the menu bar.
These are keys of a focused widget and of a mode, so they should not be remappable one by one; a mode's keys (the presenter's) are the one case worth a decision.

**4. Modifier gestures with the mouse.** Each is a modifier key held during a mouse action; the modifier is read in the place named. One modifier can serve several mouse actions on different targets, so a role is the pair, not the key.
- *Shift*: multi-select click (`multiSelectionKeyCode="Shift"` in `Canvas.tsx`, a React Flow prop); box-select drag (React Flow's default `selectionKeyCode`, Shift); a Shift+click is also kept out of the style brush and the legend line pick. In a number field, Shift scrubs finely (`ui/scrubValue.ts`). Shift+arrows nudge by 4 px (React Flow, inside the library).
- *Ctrl or Cmd (either)*: open a note on click, and with Shift a linked diagram (`nodes/useOpenOnClick.ts`); peek at a note while held over an element (`notes/useNotesPeek.ts`); an edge moves while held (`edges/useModifierHeldClass.ts`); take bend points along on a drag (`Canvas.tsx`, `carryPoints`); coarse scrub in a number field. Also React Flow's zoom-activation key.
- *Alt*: duplicate on drag (`canvas/useModifierDragDuplicate.ts`, one constant `DUPLICATE_DRAG_MODIFIER`, already ignoring Ctrl+Alt from AltGr); slide an edge label along its line (`edges/LabeledEdge.tsx`, two places).
Every site tests `event.altKey` or `ctrlKey`/`metaKey`/`shiftKey` and excludes the other modifiers by hand (`!event.shiftKey && !event.ctrlKey…`), which is the only thing keeping two gestures on one mouse action apart.

**5. Outside the renderer.** The menu bar is the app's own (the native one is hidden), so its accelerators are only labels from the registry and there is nothing native to remap. `electron-toolkit` handles F12 (development builds) and ignores Ctrl+R (production), in `main/index.ts`. Keys the operating system keeps (Alt+F4, Cmd+Q, Cmd+H) never reach the page.

**Not touched by the registry today:** the Help page and the palette read it, and no command is stored in a preference. Tests: `commands.test.mjs` (the matcher), `paletteActions.test.mjs`.

## Decided with the maintainer (2026-12-16)
- Widget-local keys (Enter in a field, arrows in a list, Esc in a popup, the keys of a mode like the comparison review) are not remappable.
- **Gestures are remappable in their modifier, not in the mouse part.** Alt+drag can become C+drag: the person changes what is held, the drag stays a drag. So the modifier of a gesture is any key, not only Shift, Ctrl, Alt or Cmd.

## Simplified scope (2026-12-17), the direction to resume from
The maintainer's reason for the epic is mainly that another program (a Linux window manager taking Alt+drag, say) can make a gesture unusable. That needs only the three modifiers, not letters and not every command.
- **Remap Shift, Ctrl and Alt, as gestures only.** Hotkeys (Ctrl+S and the rest) stay as they are; none uses Alt. A letter as a modifier is dropped for now, which removes the held-key tracker, the typing-in-a-field rule and the printed-letter or key-position question. Each gesture site asks one function "is this role's modifier held?" instead of testing `altKey` and kin.
- **The unit is the whole modifier** (three settings, not one per gesture): moving Alt moves duplicate-drag and label sliding together. Per gesture (eight settings) was the alternative; not chosen, because the problem is the key, not one gesture.
- **A modifier maps to a set**, such as Ctrl+Shift, not only to one key. A plain swap only moves the problem: Alt's roles on Ctrl collide with carrying bend points on a node drag, and Alt+click is grabbed by many window managers too, so a click gesture on Alt fails the same way. A set gives a free choice, and fits the sites, which already exclude the other modifiers by hand ("exactly this set").
- **Conflicts are refused.** Two roles on the same mouse action and target cannot share a set; the editor names the gesture that has it.
- **Stays fixed, listed as such:** Shift+arrow nudge and the zoom-activation key (inside React Flow), and the AltGr rule (Windows reports it as Ctrl+Alt, so "Ctrl+Alt is not a duplicate-drag" has to follow the remap).
- **Stored in Preferences**, never the diagram, by role id; an unknown id is dropped. **Edited on Help → Keyboard shortcuts**, beside what each modifier does, with Reset.
- Open: whether Ctrl and Cmd stay one "mod" (as today) or a person can split them; mock-ups of the editing screen and the conflict message.

## What a letter as a modifier needs
Kept for the day letters are wanted (the maintainer's first example was C+drag). Not part of the simplified scope; each of these is a design decision before building.
- **Held-key tracking.** `event.altKey` and its kin say nothing about a letter. A global tracker keeps the set of keys held (keydown adds, keyup removes), cleared when the window loses focus or is hidden, since a keyup that happens elsewhere never arrives. Auto-repeat is ignored. Every site above asks the tracker, by role, instead of testing a flag.
- **Typing is not a modifier.** A letter pressed while a text field has focus is typed, not held: otherwise typing "c" in a label would flash the note peek of whatever is under the mouse. The tracker ignores keydowns from a field.
- **Roles, not keys.** A gesture role (`gesture.duplicate`, `gesture.slideLabel`, `gesture.followLink`, `gesture.peekNote`, `gesture.multiSelect`, `gesture.boxSelect`, `gesture.carryPoints`, and the scrub speeds) sits in the registry beside the commands, with its default modifier, its mouse part as fixed text for the Help page, and the same stored override by id. The default "Ctrl or Cmd" stays a single value that means either, as today; a person's own choice is one specific key.
- **Which role wins on one mouse action.** Today the other modifiers are excluded by hand at each site. With remapping, the rule is in one place: the role whose modifier is held wins, no other role on the same action and target may also have its modifier held (or the gesture is ignored, as Shift+Alt+drag is today), and two roles on one action and target may not be given the same key (refused, as a conflict).
- **React Flow's own props.** Multi-select and box-select are props (`multiSelectionKeyCode`, `selectionKeyCode`) that take a key, so they can follow the person's choice. The Shift+arrow nudge and the zoom-activation key are inside the library and stay as they are, listed as fixed.
- **Layout.** A letter is matched by position (`event.code`, so C is where C is on a QWERTY keyboard) or by what is printed on it? A person with another layout expects what is printed; `navigator.keyboard.getLayoutMap()` gives the printed name for display. Decide together with the command bindings, so both work the same way.
- **Keys the system keeps.** On Linux many window managers take Alt+drag to move the window, which is a real reason for this epic. A person can then pick another key; the app cannot detect the clash and says nothing.
- A role bound to a key that is also a plain-key command (a future plain-letter command, or the comparison review's N and P) is refused while that mode is on, or the commands never use a bare letter. To decide.

## Questions for the design pass
- What can be remapped: **decided above**: the keys in the registry, and the modifier of each gesture.
- Keys that are handled outside the registry have to move into it first. How many are there?
- One chord per command, or several? A key that means two things depending on focus (a text field, a dialog, a panel).
- Conflicts: refuse, warn, or take the key from the other command. Keys the operating system or Electron keeps (Ctrl+W, Cmd+Q).
- Layout and platform: bindings are by `event.key` today. A layout where the key is missing, Cmd on a Mac and Ctrl elsewhere (a person's own binding follows the same rule or is per platform).
- Where it is stored: the person's preferences, never the diagram (and the command line and the assistants have no keys). Stored by command id, so a renamed command keeps its binding, and an unknown id is dropped.
- Where it is set: a screen in Preferences, or editable rows on the Help → Keyboard shortcuts page, with a search box and Reset. It builds on the one settings panel with two tabs ([0235](../../completed-epics.md#0235-redesign-the-diagram-settings-and-preferences-panels)).
- Does the page and the palette show the person's keys, and the default beside it when it differs?

## Tasks
- [x] An inventory: every key handled in the renderer (registry or not), its context (global, canvas, text field, dialog) and whether it can be a binding.
- [x] Design pass, first round: gestures only, three modifiers, whole-modifier unit, sets, conflicts refused (see Simplified scope).
- [ ] Put the gesture roles in the registry (role id, default modifier set, fixed mouse text); the plain keys outside it stay where they are in the simplified scope.
- [ ] Mock-ups of the editing screen, with the conflict and reset cases.
- [ ] The design pass with the maintainer: scope, conflicts, storage, where it is set.
- [ ] Build it: the stored bindings (additive in the preferences), the matcher reading them, the held-key tracker and the gesture sites reading it, the editor, Reset.
- [ ] Tests: the matcher with a remapped key, a conflict, a reset, an unknown id; and the page and the palette showing the person's keys. Linux and Windows both, and Cmd versus Ctrl, since only one can be tried here.

## Notes
- Nothing here touches the file format.
