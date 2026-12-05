# 0109: Show a person what is going wrong: a debug log in the app, and verbose output on the command line

## Status
In Progress (2026-12-05). Logged 2026-09-04 from a user aside that a technical user should be able to see the output.

## Goal
When something fails, a person can see that it did, and what to do about it, without a debugger or a terminal. Today they are blind: F12 opens DevTools only in a development build, the main process reports almost nothing, and about 54 `catch` blocks swallow errors silently.

## Design
- **A Debug log under Help**, always visible (revisit if the Help menu gets crowded). A dialog with a read-only list of entries (time, level, message, hint), Copy and Clear. Named "Debug log": "Diagnostics" already means the health of one diagram.
- **One buffer in the main process**, a ring of 500 entries, **in memory only and never written anywhere** (no file, no preference, no recovery snapshot, nothing sent). Warnings and errors only. Main reads every page's `console` warnings and errors, uncaught errors and unhandled rejections included, from the `console-message` event, so nothing is installed in a page and the compare and icon pack windows are covered too. A page that wants to add a hint calls `window.api.reportLog`, one way. The window therefore shows both processes ([ADR 0112](../../decisions/0112-electron-hardening-sandbox-and-navigation.md)). A repeat of the same entry counts up instead of filling the ring. Entries within two seconds of each other are one numbered incident (3, 3.1, 3.2), in the window and in the copy, since one failure usually writes several lines; a long message is cut to two lines until its entry is opened.
- **Every entry carries a hint** saying what to do ("icon not found: link it again in the entity's properties"). Worth the upkeep: it is what makes the log useful to someone who is not technical.
- **Confidential.** An entry holds a file name and a reason, never the content of a diagram or a note. Every message goes through one scrub (`src/shared/log/scrub.ts`) on its way into the buffer: folders are cut from paths (a user name is often in them), a URL keeps its host only, a parse error is reduced to a fixed phrase (Node quotes the start of the text it could not parse), and a stack is cut to a few lines. It is best effort, so the window says the log should be safe to share but to check it before pasting.
- **Audit the swallowed catches** by one rule: silent when the failure is an expected state the app already shows (a broken link marker, an absent optional file, "nothing to restore"); a warning with a hint when it changes what the app does and the person cannot see it. Done: unreadable preferences, a failed save, a failed backup of unsaved changes, an unreadable backup, icon pack failures, a note left out of an export, a link refused by the navigation guard, a blocked network request, a crashed, hung or exited window or helper process.
- **F12 stays off in a packaged build.** The Debug log covers the need without a console that exposes `window.api`.
- **The command line:** `--verbose` (or `CHD_LOG=debug`) writes to stderr only, so the JSON on stdout that pipelines read does not change, and a test pins that. `chd mcp` and the extension's server say each tool call the same way (the tool and the names of its arguments, never their values) and always write the stack of an internal error to stderr. The line format is in `src/shared/log/stderrLog.ts`, in line with [ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md).
- **No log file, now or planned.** The Copy log button is the way a log leaves the app, which keeps "in memory only" true without exceptions. Debug logging on hot paths such as drag and render is not done.

## Tasks
- [x] The shared scrub, buffer and stderr logger, with tests
- [x] The main-process buffer and its handlers, the Debug log dialog under Help, with tests
- [x] Audit the swallowed catches: silent, or a warning with a hint
- [x] `--verbose` on the CLI and the MCP server, tests that stdout is unchanged
- [x] Docs, changelog
- [ ] Try it in the app: provoke a few (an unreadable preferences file, a missing note on export) and read the window

## Notes
- The Diagnostics "missing files" section of a diagram surfaces one class of error; this is the general version, and a missing icon is the model for an entry with a hint.
- The CLI and extension bundles are generated: `npm run build:cli` and `npm run build:extension`.
- A launch-from-a-terminal path needs nothing here: a packaged GUI app on Windows has no console, which is why the log lives in the app.
