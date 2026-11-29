# 0212: Lock and unlock from the assistants' tools

## Status
Not Started. Logged 2026-11-28.

## Goal
Let the CLI and the MCP server lock and unlock elements, so an assistant can finish a diagram the way a person does (lanes and boundaries fixed in place) without editing the file by hand.

## What is wrong today
Found while drawing the Immich examples: a node has a `locked` field in the file, and the app locks and unlocks it, but no edit operation sets it. The lanes and the boundary were locked with a script that parses and rewrites the file, which an assistant without a shell cannot do. The `inspect` answer does not say what is locked either.

## Tasks
- [ ] Decide the shape: one operation (`set_locked {id or ids, locked}`) or a pair (`lock`, `unlock`), and whether the `add_*` operations also take `locked`.
- [ ] Decide whether locking a container can lock what is inside it too. The file format says locking a container does not cascade, and a person has to lock each element in the app; an assistant locking a whole lane is the likely case.
- [ ] Shared edit operation and its tests, and `inspect` listing what is locked.
- [ ] The help text, the skill files (and `npm run sync-ai`) and the field reference; the CLI and extension take it from the shared code.
- [ ] Changelog.

## Notes
- Nothing changes in the file format: `locked` is documented already ([docs/file-format.md](../../file-format.md)) and is a UI-only block on drag, resize, rotate and accidental delete, not meaningful on edges.
- An edit by an assistant already carries the stale-edit check ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)); a lock is one more kind of change under it.
