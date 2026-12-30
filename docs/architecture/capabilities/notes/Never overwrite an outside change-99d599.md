A write to an existing file is checked against the version it was based on (ADR 0040, ADR 0109).

- App: warns and offers a [review](#entity-ea2d9ff6-8071-486f-8adc-64a81696800b) when the file changed on disk.
- App: saving never puts a note over a file it did not come from. A new note whose name is taken asks to load or overwrite it; a renamed one takes the next free number.
- Command line: `chd edit --base`, with the fingerprint `chd hash` prints.
- MCP: `update_file` and `edit_diagram` need the fingerprint of the version read; `create_file` never overwrites.
