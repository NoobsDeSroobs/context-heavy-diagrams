# 0227: Favourites in the recent diagrams

## Status
Not Started. Logged 2026-12-04.

## Goal
A diagram can be starred, and a starred diagram is always in the recent diagrams, however many others are opened after it, so the diagrams a person comes back to are never pushed out of File, Recent Diagrams.

## Shape
- **Starring:** a star next to each entry of Recent Diagrams, and a menu item (and a command in the palette) that stars or unstars the open diagram. One of the two may be enough; the menu item is needed for a diagram that is not in the list yet.
- **Keeping:** starred diagrams do not count against the "Recent diagrams to remember" limit and are never dropped from the list, by the limit or by Clear Recent.
- **Storage:** a list of paths in the preferences next to `recentDiagrams` (`src/shared/preferences/preferences.ts`), per machine and never in the diagram file, so no file-format change.

## Open questions
- Where the starred ones sit: a block above the recent ones, or each in its own place in the order with a star mark.
- Whether Clear Recent also removes the stars (proposal: no, a star is removed by unstarring).
- A starred file that is gone: shown greyed with the usual missing-file message, or dropped when it is found missing. Proposal: kept and greyed, so a drive that is not mounted does not lose the star.

## Tasks
- [ ] Preference field and pure helpers (star, unstar, merge with the recent list, normalise), with tests.
- [ ] The menu: the star on each entry, the star or unstar item, Clear Recent keeps the starred.
- [ ] A command-palette entry.
- [ ] Docs and changelog; the features sheet or another example does not apply (a preference of the app, not something a diagram shows).

## Notes
