# Progress

Where we are right now: a short pointer, not a log. The backlog is in [docs/planning/](docs/planning/README.md), finished epics in [docs/planning/completed-epics.md](docs/planning/completed-epics.md), decisions in [docs/decisions/](docs/decisions/), hard bugs in [docs/known-issues.md](docs/known-issues.md). History is in `git log`. Last updated 2026-12-03.

## Status

MVP complete (2026-08-20). v0.2.1 was the first open-source release (2026-10-19). **v0.16.0 is the latest tag (2026-11-29); `package.json` says 0.17.0.** v0.4.0 (2026-11-03) was the first release with a Windows installer, built by CI from the tag and published on the releases page (unsigned); see [CHANGELOG.md](CHANGELOG.md). v0.3.0 added the review of changes between versions, conformance checks, SVG export and a default font for a diagram. The repository is public; Linux and macOS users build from source.

## Now

**v0.16.0 is tagged and pushed (2026-11-29)**; 0.17.0 is open. Done in it so far: dragging ([0219](docs/planning/completed-epics.md#0219-dragging-stays-smooth-in-larger-diagrams)), the size in Diagnostics ([0218](docs/planning/completed-epics.md#0218-diagnostics-shows-the-size-of-the-diagram)) windows that remember their size ([0216](docs/planning/completed-epics.md#0216-windows-remember-their-last-size-and-state)), snapping that looks at fewer elements ([0220](docs/planning/completed-epics.md#0220-snapping-looks-at-fewer-elements)), lock and unlock from the assistants' tools ([0212](docs/planning/completed-epics.md#0212-lock-and-unlock-from-the-assistants-tools)), the parallel choice drawn as a tuning fork ([0221](docs/planning/completed-epics.md#0221-a-clearer-mark-for-the-parallel-choice)), assistants and people doing the same things ([0207](docs/planning/completed-epics.md#0207-assistants-and-people-do-the-same-things)), the BPMN-style notation ([0194](docs/planning/completed-epics.md#0194-improve-on-the-bpmn-notation-symbols-colours-and-shapes)) and the symbol study (0200, cancelled: CHD stays). **Now (2026-12-02):** [0126](docs/planning/epics/0126-auto-layout.md) auto-layout is built and kept (Ctrl+A then tidy lays out every level, containers included; the `layout` operation takes `nested`; locked elements never move); the maintainer confirms it in the app. Done (2026-12-03): [0197](docs/planning/completed-epics.md#0197-icon-pack-follow-ups) icon pack follow-ups (the Tabler update offer, numbered ids in exports, `chd export --icon-packs` with one shared cleaner), tried by the maintainer. **Active (2026-11-30):** [0059](docs/planning/epics/0059-aggregate-tags-up-to-parent-diagram.md) and [0112](docs/planning/epics/0112-per-tag-cascade-scope-to-linked-children.md) tags up and down, a new look together; [0109](docs/planning/epics/0109-terminal-console-output-access.md) console output, [0111](docs/planning/epics/0111-favorite-folder-shortcuts.md) favourite folders, [0145](docs/planning/epics/0145-read-only-html-export.md) an interactive HTML export and [0192](docs/planning/epics/0192-view-only-mode.md) a view-only mode, each needing a new look. **Parked:** every other epic, in `docs/planning/epics/later/`. 0065 (the bus node) is cancelled.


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
- **Versioning:** `0.17.0` is the release in progress (heading `0.17.0 (unreleased)` in the changelog); once it is tagged and the tag is pushed, bump to the next ([CLAUDE.md](CLAUDE.md), Releases).
- **Assistant guidance still to do:** (a second trial round after `npm run build:extension`; what to teach about routing).
- **Left open from loosely attached edges** (the completed entry for 0188 lists them): a mark on an automatic edge end, choosing one end from the menu, the connection-line preview.
- The product is **Context-Heavy Diagrams**, the repo `NoobsDeSroobs/context-heavy-diagrams`.
