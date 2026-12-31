What was added, removed and changed, between two files, since a git revision or between two steps of the undo history.

- App: View, Changes. Two history steps are compared in the app only, note text included, without revert.
- Command line: `chd diff`; `--format html` writes it as a page, `svg` or `png` as a still picture, for someone without the app.
- MCP: `diff_diagrams`; `format` draws it, a PNG the assistant can look at; `save` writes it, which needs the [write switch](#entity-755a14ce-eadc-4f99-8cf4-8d0074afbd85).
