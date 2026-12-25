Draws a diagram, for the app, `chd export` and the MCP server's `export_diagram`.

## Formats

- **SVG** and **PNG**: a picture, with options for theme, highlights, padding, background and legend
- **HTML**: one self-contained page with tags, notes, highlights, visibility sets and search. It makes no network request
- **draw.io**: for editing in draw.io / diagrams.net. What draw.io cannot hold is listed
- **Diff page**: the changes between two versions on one self-contained page, looking as the app's compare window does, made by `chd diff --format html` and `diff_diagrams` with `format`
- **Diff picture**: the same as one SVG or PNG, the marked drawing with the list of changes beside it, made by `chd diff --format svg|png` and `diff_diagrams` with `format`

## Differences

- The command line and the MCP server draw PNG text in the bundled Inter font and scale down a drawing longer than 4096 px.
- Icons from installed packs need `--icon-packs` on the command line; the MCP server leaves them out.
- Notes in the HTML page are read only from inside the diagram's folder.
