# Fixes

Known issues and improvements that stand alone, a few lines each. Delete an entry when it is done (git keeps the history). One that needs a design talk, or more than one pull request, becomes an [epic](README.md). The story behind a hard problem goes in [known-issues](../known-issues.md).

- **`chd edit` and the Claude Desktop extension do not keep a file's owner or permissions.** They write beside and rename, so on Linux and macOS a shared diagram ends up owned by whoever wrote it, with default permissions. The app keeps both (`src/main/writeWhole.ts`).

- **The About link colour and the macOS build note never reached master.** Both are on the branch `fix/about-link-colour`. Bring them in with the next fix batch, after the code review; the one conflict is in `CHANGELOG.md`, where the line moves under the release being prepared.
