Electron's preload scripts, one for each kind of window. Each offers its page a fixed list of named calls to the main process, and nothing else (ADR 0112).

## Why Electron has them

A window is a web page. Sandboxed, it cannot open a file or start a program; the main process can. A preload script is the one place where the two meet: it runs before the page, kept apart from the page's own scripts, and hands the page only the functions it names.

**What that gives.** A script that got into the page, from a hostile diagram or note say, could make only those calls, not read the disk or send any message it likes to the main process. Some calls do read and write files, so the main process still checks each request.

## Calls by window

- **Editor**: documents and saving, notes, supporting files, linked diagrams, icons and icon packs, export, compare, metamodels, preferences and style palettes, recovery, windows, AI setup, search, security, required tags, clipboard and the log
- **Compare**: read the two versions, report a revert, read preferences and icons
- **Icon pack manager**: list, add, install and remove packs
