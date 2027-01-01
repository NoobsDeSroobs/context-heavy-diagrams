# Fixes

Known issues and improvements that stand alone, a few lines each. Delete an entry when it is done (git keeps the history). One that needs a design talk, or more than one pull request, becomes an [epic](README.md). The story behind a hard problem goes in [known-issues](../known-issues.md).

- [ ] **The chd format skill still says pan and zoom are saved.** They are not. See `.claude/skills/chd-diagrams/` (`SKILL.md`, `references/field-reference.md`).
- [ ] **A diagram with a textbox can open with the textbox outside the view.** Seen in the built app during test runs on Windows; Fit view brings it in. Cause not looked into. The compare window had a like fault: React Flow's `fitView` ran before every element was measured, which may be the cause here too.
- [ ] **A text element can have a note and a link to another diagram.** It should have neither: text explains the picture and has no context of its own. Stop offering both in the editor; drop them from a text element when a diagram is read, as is done for a container's link, and say so to the person. The note's file stays on disk. Follows along: `docs/file-format.md` ("Only entities, containers and text have notes"), the validator's list of elements with notes, the changelog.
- [ ] **An undocked note window is drawn over an open menu.** A window near the top left covers the Edit menu's entries. The menu belongs above it. The same window also wraps its close button onto a second line while "Unsaved" shows.
