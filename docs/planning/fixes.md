# Fixes

Known issues and improvements that stand alone, a few lines each. Delete an entry when it is done (git keeps the history). One that needs a design talk, or more than one pull request, becomes an [epic](README.md). The story behind a hard problem goes in [known-issues](../known-issues.md).

- [ ] **The chd format skill still says pan and zoom are saved.** They are not. See `.claude/skills/chd-diagrams/` (`SKILL.md`, `references/field-reference.md`).
- [ ] **The packaged app holds more than it runs on.** `files` in `electron-builder.yml` only lists exclusions, so releases carry `docs/`, `examples/`, `scripts/`, `extension/` and `.claude/`, and a local build also packs git-ignored files. List what goes in instead.
