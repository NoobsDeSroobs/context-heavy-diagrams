Icons added to the app.

- A pack is a folder of subfolders holding `.svg` files. The Tabler pack comes with the app; a single SVG or PNG can be added to "Misc icons".
- SVGs are cleaned before they are drawn: scripts and the like are removed.
- `chd export` and `chd diff` read packs only when pointed at them with `--icon-packs`; the MCP server does not.
