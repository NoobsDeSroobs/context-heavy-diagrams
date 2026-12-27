Draws a diagram, for the [app](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3), [`chd export`](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) and the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3)'s `export_diagram`.

## Formats

- **SVG** and **PNG**: a picture, with options for theme, highlights, padding, background and legend
- **HTML**: one self-contained page with tags, notes, highlights, visibility sets and search. Links in notes work there. It makes no network request
- **draw.io**: for editing in draw.io / diagrams.net. What draw.io cannot hold is listed
- **Diff page**: the [changes](#entity-f159fc89-5dd4-4425-b9c5-3593af55a91d) between two versions on one self-contained page, looking as the app's [compare window](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3) does, made by `chd diff --format html` and `diff_diagrams` with `format`
- **Diff picture**: the same as one SVG or PNG, the marked drawing with the list of changes beside it, made by `chd diff --format svg|png` and `diff_diagrams` with `format`

## Differences

- The command line and the MCP server draw PNG text in the bundled Inter font and scale down a drawing longer than 4096 px.
- Icons from [installed packs](#entity-65fa886b-c630-4557-a4ef-4f71014869d6) need `--icon-packs` on the command line; the MCP server leaves them out.
- [Notes](#entity-fc5c5445-5d7f-4d54-9561-0e436f6094b1) in the HTML page are read only from inside the [diagram's folder](#container-8c67b797-19ef-496b-8dff-b3c4d8bf7a76).
