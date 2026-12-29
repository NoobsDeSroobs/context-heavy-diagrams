Electron's preload scripts, one for each kind of window. Each offers its page a fixed list of named calls to the [main process](#entity-505060d3-56fd-4127-988f-acc7a5ac74f3), and nothing else (ADR 0112).

## Why Electron has them

A window is a web page. [Sandboxed](#container-643f73fc-0698-4829-8fb0-948806f021f7), it cannot open a file or start a program; the main process can. A preload script is the one place where the two meet: it runs before the page, kept apart from the page's own scripts, and hands the page only the functions it names.

**What that gives.** A script that got into the page, from a hostile [diagram](#entity-40e2de6a-0ca9-437c-835e-c508a760e4dd) or [note](#entity-fc5c5445-5d7f-4d54-9561-0e436f6094b1) say, could make only those calls, not read the disk or send any message it likes to the main process. Some calls do read and write files, so the main process still checks each request.

## Calls by window

- [**Editor**](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3): documents and saving, [notes](#entity-fc5c5445-5d7f-4d54-9561-0e436f6094b1), supporting files, linked diagrams, icons and [icon packs](#entity-65fa886b-c630-4557-a4ef-4f71014869d6), [export](#entity-f8716f18-dd4d-44b3-8401-18d62918c9de), [compare](#entity-f159fc89-5dd4-4425-b9c5-3593af55a91d), [metamodels](#entity-a522091d-5ee1-4b97-a37b-1bce40f3e7e0), [preferences](#entity-bc59114f-564a-459f-8668-7f7d1e363600) and style palettes, [recovery](#entity-af746a40-4889-468e-8c1f-b3b880118c6d), windows, AI setup, search, security, required tags, clipboard, the log, the first-start questions and removing all app data
- **Compare**: read the two versions, report a revert, read preferences and icons
- **Icon pack manager**: list, add, install and remove packs
