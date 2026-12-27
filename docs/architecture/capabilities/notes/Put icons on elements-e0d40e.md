Up to four icons on an entity, from [installed packs](#entity-aab0d254-a19b-4383-aaad-bb46d61b83ce) of SVG files (ADR 0188).

- App: the icon picker.
- MCP: no operation; written into the file with `create_file` or `update_file`, as the [format reference](#entity-d4df222e-dfdd-4beb-b247-18623750d340) describes (an installed pack's icon, or a built-in one). The server cannot list which packs are installed.
- Command line: `chd edit` has no operation for icons.

[Exports](#container-ae4bab9a-4147-49e2-bfdb-de587487c0ec) draw them; the command line needs `--icon-packs` for icons of installed packs.
