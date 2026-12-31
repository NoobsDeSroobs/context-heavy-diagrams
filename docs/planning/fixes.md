# Fixes

Known issues and improvements that stand alone, a few lines each. Delete an entry when it is done (git keeps the history). One that needs a design talk, or more than one pull request, becomes an [epic](README.md). The story behind a hard problem goes in [known-issues](../known-issues.md).

- [ ] **The chd format skill still says pan and zoom are saved.** They are not. See `.claude/skills/chd-diagrams/` (`SKILL.md`, `references/field-reference.md`).
- [ ] **A diagram with a textbox can open with the textbox outside the view.** Seen in the built app during test runs on Windows; Fit view brings it in. Cause not looked into. The compare window does the same on opening: with two elements side by side, only the first was in view (also with nothing removed or added), so a removed element's ghost is not seen until Fit view.
- [ ] **An undocked note window is drawn over an open menu.** A window near the top left covers the Edit menu's entries. The menu belongs above it. The same window also wraps its close button onto a second line while "Unsaved" shows.
