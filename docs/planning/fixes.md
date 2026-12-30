# Fixes

Known issues and improvements that stand alone, a few lines each. Delete an entry when it is done (git keeps the history). One that needs a design talk, or more than one pull request, becomes an [epic](README.md). The story behind a hard problem goes in [known-issues](../known-issues.md).

- [ ] **Creating a note can replace an old note file without asking.** It happens when an element lost the link to its note but the file stayed. A new note is written with no check for an existing file (`src/main/document/documentSaveExec.ts`). Read from the code, not tried. Loses data.
- [ ] **The chd format skill still says pan and zoom are saved.** They are not. See `.claude/skills/chd-diagrams/` (`SKILL.md`, `references/field-reference.md`).
