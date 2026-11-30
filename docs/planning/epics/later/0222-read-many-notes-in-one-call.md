# 0222: Read many notes in one call

## Status
Not Started. Logged 2026-11-30, from an assistant's feedback on the MCP server. Parked.

## Goal
An assistant can read the text of all the notes of a diagram, or of several files, in one call, with the text exact. Today `read_file` takes one file and `inspect_diagram` lists only the note paths, so an assistant that wants every note reads them one by one or falls back on `search_files` with the pattern `.`, which returns the text but drops blank lines.

## What there is today
- `read_file` reads one file and returns its fingerprint.
- `inspect_diagram` lists the elements and the paths of their notes, not the text.
- `search_files` finds lines across the folder; used with `.` it is a bulk read that loses the blank lines, so a note's paragraphs run together.
- Without a tool, an assistant reaches for `cat` in a shell, which its client may refuse.

## Ideas
- `read_file` takes a list of paths (up to a limit) and answers one block per file, each with its fingerprint, so nothing is lost and an edit can still be based on the right version.
- `inspect_diagram` takes an option to include the text of the notes (with a size limit and a note when it is cut off).
- Either way the result is bounded: a total size, and a clear line when something was left out.

## Open questions
- Which of the two, or both. The first is general; the second answers the common case ("what do the notes of this diagram say") without the assistant knowing the paths.
- The limits, since everything read is sent to the AI provider.
- Whether the command line gets the same, so the two stay one implementation behind both ([ADR 0138](../../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).

## Tasks
- [ ] Decide the shape with the maintainer.
- [ ] Build it once, in the shared code behind the command line and the MCP server, with tests (blank lines kept, the limit, a missing file).
- [ ] Tool descriptions, the skill and the assistant guidance; changelog.
