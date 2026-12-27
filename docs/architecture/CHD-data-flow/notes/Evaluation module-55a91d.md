Compare and check, used by the [app](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3), [`chd diff`](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) and `chd check`, and the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3)'s `diff_diagrams` and `check_diagram`. Neither changes a diagram.

## Compare

- Elements are matched by id. Moving or resizing is not a change; a changed note, link, label, tag or connection is.
- Lists security assessments, links and notes, modified, removed and added elements.
- `--match` (command line) pairs removed and added elements by type, name and place, for a diagram whose ids were replaced.
- The older version is another file, a draft as text, or the file at a [git revision](#entity-c29b79d6-5837-44e1-b8cb-130412a87818).
- The changes can be [drawn](#entity-f8716f18-dd4d-44b3-8401-18d62918c9de) as a page or a still picture (`chd diff --format html|svg|png`, `diff_diagrams` with `format`).

## Check

- Checks a diagram against a diagram metamodel (`.chdmeta`): which elements exist and how they may connect.
- Built in: `data-flow-diagram` and `hexagonal`.
- Errors fail the check; warnings and information are listed only.

Whether a file is well-formed is a different question, answered by `validate`.
