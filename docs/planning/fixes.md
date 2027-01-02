# Fixes

Known issues and improvements that stand alone, a few lines each. Delete an entry when it is done (git keeps the history). One that needs a design talk, or more than one pull request, becomes an [epic](README.md). The story behind a hard problem goes in [known-issues](../known-issues.md).

- **`chd edit` and the Claude Desktop extension do not keep a file's owner or permissions.** They write beside and rename, so on Linux and macOS a shared diagram ends up owned by whoever wrote it, with default permissions. The app keeps both (`src/main/writeWhole.ts`).

- **The About link colour and the macOS build note never reached master.** Both are on the branch `fix/about-link-colour`. Bring them in with the next fix batch, after the code review; the one conflict is in `CHANGELOG.md`, where the line moves under the release being prepared.

- **Three decision records are partly out of date.** Reword them once the changes to how edits are handled are done ([epic 0251](epics/0251-one-set-of-rules-for-a-change.md)), so it is done once. The maintainer writes the wording. Line numbers are as of 2027-01-02.
  - [0040](../decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md), line 28: a change without an undo step is no longer marked where it is made.
  - 0040, lines 12 and 20: an undo or a redo that arrives at the saved version now clears the unsaved mark.
  - [0126](../decisions/0126-code-is-organised-by-feature-and-what-features-share-is-explicit.md), line 7: names `pushSnapshot` and `markDirty`, which are gone.
  - 0126, lines 10 and 19: `Canvas` no longer holds the only copy of the state.
  - 0126, line 11: the store also sets the unsaved mark.
  - 0126, line 12: saved data is no longer read and set through a hook.
  - 0126, line 16: rejects a store, and there is one now.
  - [0132](../decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md), line 12: moved or restyled elements are now counted.
  - 0132, lines 15 and 23: there are four things to compare, not two, and they show different note changes.
  - 0132, line 25: there is no panel, and no revert where only a note's text changed.
  - 0132, line 38: a move is counted, except by `chd diff`.
  - The word "store" in 0040, 0126 and [0202](../decisions/0202-one-store-records-the-undo-history-for-what-the-diagram-says.md), when it is renamed to diagram state manager.
