# 0236: Remap keys and hotkeys

## Status
Not Started. Raised 2026-12-15 by the maintainer.

## Goal
Let a person change the key or hotkey of a command to suit their hands, their keyboard or another program's habits, and set it back to the default.

## Why
The defaults are fixed. A person whose keyboard layout lacks a key, who has a conflicting shortcut in their window manager, or who is used to another editor cannot change them.

What exists (2026-12-15):
- One registry, [`commands.ts`](../../../src/renderer/src/commands.ts). A command may carry a `binding` (a key, whether Ctrl or Cmd is held, whether Shift is held); the menus' key labels, the Help → Keyboard shortcuts page ([0120](../completed-epics.md#0120-help--keyboard-shortcuts--gestures-page)) and the command palette all read it, and one function matches a key press to a command.
- Gestures with a modifier (Alt+drag, Ctrl or Cmd and hover, Shift) are display-only text in the registry. They are handled directly in `Canvas.tsx` and in several panels, and so are some plain keys, outside the registry.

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
- [ ] An inventory: every key handled in the renderer (registry or not), its context (global, canvas, text field, dialog) and whether it can be a binding.
- [ ] Move the plain keys that sit outside the registry into it.
- [ ] Mock-ups of the editing screen, with the conflict and reset cases.
- [ ] The design pass with the maintainer: scope, conflicts, storage, where it is set.
- [ ] Build it: the stored bindings (additive in the preferences), the matcher reading them, the editor, Reset.
- [ ] Tests: the matcher with a remapped key, a conflict, a reset, an unknown id; and the page and the palette showing the person's keys. Linux and Windows both, and Cmd versus Ctrl, since only one can be tried here.

## Notes
- Nothing here touches the file format.
