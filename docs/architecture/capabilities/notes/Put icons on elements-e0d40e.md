Up to four icons on an entity, from installed packs of SVG files (ADR 0188).

- App: the icon picker.
- MCP: no operation; written into the file with `create_file` or `update_file`, as the format reference describes (an installed pack's icon, or a built-in one). The server cannot list which packs are installed.
- Command line: `chd edit` has no operation for icons.

Exports draw them; the command line needs `--icon-packs` for icons of installed packs.
