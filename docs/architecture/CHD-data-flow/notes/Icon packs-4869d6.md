Icons added to the [app](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3).

- A pack is a folder of subfolders holding `.svg` files. The Tabler pack comes with the app; a single SVG or PNG can be added to "Misc icons".
- SVGs are cleaned before they are drawn: scripts and the like are removed.
- [`chd export`](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) and `chd diff` read packs only when pointed at them with `--icon-packs`; the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3) does not.
