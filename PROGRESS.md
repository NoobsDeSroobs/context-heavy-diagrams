# Progress

Where we are right now: a short pointer, not a log. The backlog is in [docs/planning/](docs/planning/README.md), finished epics in [docs/planning/completed-epics.md](docs/planning/completed-epics.md), decisions in [docs/decisions/](docs/decisions/), hard bugs in [docs/known-issues.md](docs/known-issues.md). History is in `git log`. Last updated 2026-12-13.

## Status

MVP complete (2026-08-20). v0.2.1 was the first open-source release (2026-10-19). **v0.19.0 is the latest tag (2026-12-13); `package.json` says 0.20.0.** v0.4.0 (2026-11-03) was the first release with a Windows installer, built by CI from the tag and published on the releases page (unsigned); see [CHANGELOG.md](CHANGELOG.md). v0.3.0 added the review of changes between versions, conformance checks, SVG export and a default font for a diagram. The repository is public; Linux and macOS builds are attached to each release and have been tried by users on real hardware (reported as working as intended).

## Now

**v0.19.0 is tagged (2026-12-13)** and holds: push and pull of required tags between a diagram and its linked diagrams ([0230](docs/planning/completed-epics.md#0230-push-and-pull-required-tags)), a debug log under Help and `--verbose` on the command line ([0109](docs/planning/completed-epics.md#0109-a-debug-log-in-the-app-and-verbose-output-on-the-command-line)), the Legend, Highlights and Visibility sets panels stacked in the bottom-left corner ([0231](docs/planning/completed-epics.md#0231-stack-the-bottom-left-panels)), deleting notes and files ([0223](docs/planning/completed-epics.md#0223-deleting-notes-and-files): a deleted element takes its note, a copy gets a note of its own, `delete_file`) and dompurify 3.5.1. 0.20.0 is open and holds edge labels that follow their edge ([0225](docs/planning/completed-epics.md#0225-edge-labels-that-follow-the-edge)), the choice of what sits behind them ([0232](docs/planning/completed-epics.md#0232-choose-the-background-of-an-edge-label)), portals in a PNG ([0233](docs/planning/completed-epics.md#0233-portal-marks-come-out-black-in-a-png)) and the Diagram settings and Preferences as one panel ([0235](docs/planning/completed-epics.md#0235-redesign-the-diagram-settings-and-preferences-panels)). **In progress:** [0237](docs/planning/epics/0237-an-export-tool-in-the-mcp-server.md), an export tool in the MCP server (and PNG in `chd export`): built and tested, waiting for the maintainer to try it. The last three, 0235, 0233 and 0232, are done. [0238](docs/planning/epics/0238-choose-what-the-mcp-server-may-do-when-installing-it.md) (the write and delete switches of the MCP server) is built and tested, on its own branch; the Claude Desktop install works, and the Other apps dialog was redone as one window, waiting for the maintainer to try it. **Open, not started:** [0236](docs/planning/epics/0236-remap-keys-and-hotkeys.md) (remap keys and hotkeys). Retired 2026-12-04: favourite folders (0111) and a view-only mode (0192). **Parked:** every other epic, in `docs/planning/epics/later/`. 0065 (the bus node) is cancelled.


Merging, pushing, tagging and anything else on the remote is the maintainer's own action.

## Notes for the next task

- **Stories (0203):** tests cover the pure state at a step, the file round trip, the story operations (the start state is step 0) and the editor and presenter on the canvas (jsdom). The extension and CLI bundles are generated: `npm run build:extension` and `npm run build:cli` pick up the new operations. Words: an element is visible or hidden, a set is shown or hidden.
- **Live-testing the compare window:** copy an example into the session scratchpad, run `npx electron-vite dev -- --remote-debugging-port=9222`, drive the pages over the DevTools protocol (the helper scripts were throwaway; the page order changes, so find the window by its URL). Stopping the background task does not stop Electron: kill the process whose command line has the debugging-port flag. A reload with unsaved edits opens a leave-page prompt that blocks the page.
- **Editing in a shell:** a heredoc loses backslashes (`\n` became a real newline and broke two files); use the Edit or Write tools for text with escapes. Prettier breaks the line after `window.api`, so searches for `window.api.method` need to allow whitespace.

- **Dev server after a refactor:** hot reload can leave stale state after hook or module moves (copy style, a missing arrowhead). Restart the dev server cleanly, once or twice, before trusting a failed manual test.

- **Verifying the packaged app:** `npm run build:unpack`, launch `dist/win-unpacked/context-heavy-diagrams.exe <file.chd> --remote-debugging-port=<port>`, then drive it over the Chrome DevTools protocol (`http://127.0.0.1:<port>/json` lists pages; `Runtime.evaluate`, `Input.dispatchKeyEvent` for Ctrl+S, `Page.captureScreenshot`). Toggle the theme through `localStorage` plus a `StorageEvent`. Net activity: `--log-net-log`. The helper scripts are throwaway.
- **Dependencies:** after adding or updating one, run `npm run notices` (a test fails otherwise) and, if it has an install script, `npm approve-scripts --allow-scripts-pending` on npm 11.16+. Dependabot PRs arrive on the repository.
- **After `npm audit fix` or an Electron update**, the Electron binary can be missing: `node node_modules/electron/install.js`.
- **Icons:** edit `build/icon.svg` and run `npm run icons`; commit the regenerated files only once the SVG is final.
- **Comments** cite ADRs, never epics, and state the reason, not who asked ([CLAUDE.md](CLAUDE.md)). A comment-only change can be proven by compiling the changed files before and after with comments stripped.
- **Editing examples and other `.chd` files:** read and write them with `parseDiagram` and `serializeDiagram` (`src/shared/diagram`), which gives the app's exact format; do not rewrite them with a shell. Check that every note and link path resolves. Several files are CRLF in the working tree and some LF: keep each file's own endings (Prettier's `endOfLine: auto` warns on a mixed file), and use the Edit tool or a pattern that tolerates `
?
`. `grep` over `$(git ls-files)` breaks on file names with spaces.
- **Versioning:** `0.20.0` is the release in progress (heading `0.20.0 (unreleased)` in the changelog); once it is tagged and the tag is pushed, bump to the next ([CLAUDE.md](CLAUDE.md), Releases).
- **Assistant guidance still to do:** (a second trial round after `npm run build:extension`; what to teach about routing).
- **Left open from loosely attached edges** (the completed entry for 0188 lists them): a mark on an automatic edge end, choosing one end from the menu, the connection-line preview.
- The product is **Context-Heavy Diagrams**, the repo `NoobsDeSroobs/context-heavy-diagrams`.
