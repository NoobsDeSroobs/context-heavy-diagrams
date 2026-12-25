Compare and check, used by the app, `chd diff` and `chd check`, and the MCP server's `diff_diagrams` and `check_diagram`. Neither changes a diagram.

## Compare

- Elements are matched by id. Moving or resizing is not a change; a changed note, link, label, tag or connection is.
- Lists security assessments, links and notes, modified, removed and added elements.
- `--match` (command line) pairs removed and added elements by type, name and place, for a diagram whose ids were replaced.
- The older version is another file, a draft as text, or the file at a git revision.
- The changes can be drawn as a page or a still picture (`chd diff --format html|svg|png`, `diff_diagrams` with `format`).

## Check

- Checks a diagram against a diagram metamodel (`.chdmeta`): which elements exist and how they may connect.
- Built in: `data-flow-diagram` and `hexagonal`.
- Errors fail the check; warnings and information are listed only.

Whether a file is well-formed is a different question, answered by `validate`.
