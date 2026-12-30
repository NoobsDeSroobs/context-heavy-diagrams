# Fixes

Known issues and improvements that stand alone, a few lines each. Delete an entry when it is done (git keeps the history). One that needs a design talk, or more than one pull request, becomes an [epic](README.md). The story behind a hard problem goes in [known-issues](../known-issues.md).

- [ ] **The chd format skill still says pan and zoom are saved.** They are not. See `.claude/skills/chd-diagrams/` (`SKILL.md`, `references/field-reference.md`).
- [ ] **Some drags take an undo step for every mouse move.** A bend point or a segment of an edge, a point of a line, and a textbox's rotate handle. One drag can push the whole history of 50 steps out. `e2e/gestures.test.mjs` marks them.
- [ ] **A diagram with a textbox can open with the textbox outside the view.** Seen in the built app during test runs on Windows; Fit view brings it in. Cause not looked into.
