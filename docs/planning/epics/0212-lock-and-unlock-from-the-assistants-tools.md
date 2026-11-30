# 0212: Lock and unlock from the assistants' tools

## Status
In Progress. Logged 2026-11-28; started 2026-11-30. The operation, the inspect answer, the help and the skill are built.

## Goal
Let the CLI and the MCP server lock and unlock elements, so an assistant can finish a diagram the way a person does (lanes and boundaries fixed in place) without editing the file by hand.

## What is wrong today
Found while drawing the Immich examples: a node has a `locked` field in the file, and the app locks and unlocks it, but no edit operation sets it. The lanes and the boundary were locked with a script that parses and rewrites the file, which an assistant without a shell cannot do. The `inspect` answer does not say what is locked either.

## Tasks
- [x] Shape: one operation, `set_locked {ids (or id), locked, inside?}`. A pair would double the help text for one flag, and `locked: false` reads as clearly as `unlock`. The `add_*` operations do not take `locked`: a lane is locked once its contents are placed, in one call at the end, and a lock on a new element would only get in the way of the moves that follow (it blocks a person, not an operation).
- [x] A container's lock stays its own, as the file format says; `inside: true` sets the flag on everything inside the named containers, at any depth, so a lane is fixed in one operation. The file still stores one flag per element.
- [x] Shared edit operation (`setLocked` in `operations.ts`) and its tests; `inspect` shows `locked: true` on a locked element (`summarizeNode`). An edge is refused: it has no lock. The answer lists the elements that changed.
- [x] The help text and the field reference (and `npm run sync-ai`), and the CLI reference; the CLI and extension take the operation from the shared code.
- [x] Changelog.

## Notes
- Nothing changes in the file format: `locked` is documented already ([docs/file-format.md](../../file-format.md)) and is a UI-only block on drag, resize, rotate and accidental delete, not meaningful on edges.
- An edit by an assistant already carries the stale-edit check ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)); a lock is one more kind of change under it.
