# 0227: Favourites in the recent diagrams

## Status
Built 2026-12-04, with the choices under Decided; the maintainer tries it in the app.

## Goal
A diagram can be starred, and a starred diagram is always in the recent diagrams, however many others are opened after it, so the diagrams a person comes back to are never pushed out of File, Recent Diagrams.

## Shape
- **Starring:** a star next to each entry of Recent Diagrams, and a menu item (and a command in the palette) that stars or unstars the open diagram. One of the two may be enough; the menu item is needed for a diagram that is not in the list yet.
- **Keeping:** starred diagrams do not count against the "Recent diagrams to remember" limit and are never dropped from the list, by the limit or by Clear Recent.
- **Storage:** a list of paths in the preferences next to `recentDiagrams` (`src/shared/preferences/preferences.ts`), per machine and never in the diagram file, so no file-format change.

## Decided
- The starred sit in a block above the recent ones, in the order they were starred, each with a lit star; the others follow with an unlit star, after a rule.
- Clear Recent leaves the stars. A star goes only when the person unstars it.
- A starred file that is gone stays listed and opening it says it was not found; the entry's star unstars it. (Not greyed: the menu does not look at the disk.)
- The "Recent diagrams to remember" limit counts only the unstarred ones.

## Tasks
- [x] Preference field `starredDiagrams` and pure helpers (`src/shared/preferences/starredDiagrams.ts`), with tests.
- [x] The menu: a star button on each entry (`MenuBarItem.star`), File, Star this diagram (it is in the command palette with the other File items), Clear Recent keeps the starred.
- [x] Changelog and the README line; no example (a preference of the app, not something a diagram shows).
- [ ] The maintainer tries it in the app: star from an entry and from the File item, open more than ten others, Clear Recent, unstar, and a starred file that has been moved.

## Notes
