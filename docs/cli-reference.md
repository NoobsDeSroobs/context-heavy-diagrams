# The `chd` command line: reference

`chd` is the app's command-line companion. It needs no display and no separate Node, and it never changes a diagram unless you run `chd edit`. `chd help <command>` (or `chd <command> --help`) prints one command's options; this page shows how the commands fit together. Nothing here is a network call: the tool stays offline ([ADR 0113](decisions/0113-enforced-offline-behaviour.md)).

| Command | Level | What it does |
|---|---|---|
| [`spec`](#chd-spec) | read | Print the `.chd` file format reference |
| [`validate`](#chd-validate) | read | Is a diagram or metamodel well-formed? (its structure) |
| [`hash`](#chd-hash) | read | Print a file's fingerprint (SHA-256 of its bytes) |
| [`export`](#chd-export) | write | Draw a diagram as an SVG or PNG image, a draw.io file or an HTML page |
| [`check`](#chd-check) | read | Does a diagram follow the rules of a diagram metamodel? (its architecture) |
| [`diff`](#chd-diff) | write | What changed between two versions of a diagram, as text, a page or a picture |
| [`edit`](#chd-edit) | write | Build or change a diagram with a list of operations |
| [`ask`](#chd-ask) | read | Ask about a diagram's layout while you build it |
| [`mcp`](#chd-mcp) | write | Run the MCP server for one folder, for an app to start |

**Level** says what a command can change, and every command says it in its own help too. `read` changes nothing. `write` creates files, or changes a diagram only with the fingerprint of the version the edit was based on ([ADR 0109](decisions/0109-stale-edit-check-for-every-ai-write-path.md)); no command deletes a file. `export` creates or replaces the file it writes and never a diagram, and `edit` never replaces a note file. `mcp` offers every tool, but without `--allow-write` the operations that write refuse (creating and replacing files, changing a diagram, saving an export) and without `--allow-delete` `delete_file` refuses. The MCP server says the same for each of its tools, in the protocol's hints (`readOnlyHint`, `destructiveHint`), in the first words of the description and in `_meta` under `chd/level` (`read`, `write` or `delete`, meaning destructive: it replaces or deletes existing content); only `delete_file`, which needs `--allow-delete`, is `delete`; replacing a file with `update_file` is a `write`. The removal of an element inside a diagram, which `edit` and `edit_diagram` can do, is a change to that diagram, not a deleted file; a note it pointed at stays on disk.

**`--verbose`** (or `CHD_LOG=debug` in the environment) goes with any command and writes what it is doing to standard error: which file, how many operations, what was refused, how long a tool call took. Standard output is unchanged, so a pipeline still reads the result alone, and no label, note or other content of a diagram is repeated. For `chd mcp` it is the tool calls (the names of the arguments, never their values).

**Exit codes** are the same everywhere: `0` ok, `1` the command found something or could not finish (an error in a diagram, a refused edit, an unreadable file), `2` it was used wrongly. Each command lists the exceptions. A pipeline can rely on them.

## Getting `chd`

**`chd` is not available on macOS:** the macOS build has no launcher. The Windows and Linux builds carry a launcher next to the app's executable: `chd.cmd` on Windows, `chd` on Linux. On Windows the installer can add it to your `PATH`: tick **Add the chd command to your PATH** on its options page (unticked by default; open a new terminal afterwards), and uninstalling removes it again ([ADR 0139](decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md)). On Linux with the deb, the app asks on its first start and, if you say yes, links `chd` from `~/.local/bin` (open a new terminal; log out and in again if the folder is new). Otherwise it is **not on your `PATH`** ([ADR 0106](decisions/0106-chd-command-line-tool.md)): call it by its full path, or link or add it yourself. The AppImage has no lasting path to link to. **AI → Enable AI assistance in a folder…** writes the launcher's full path into that folder's `AGENTS.md`. From a source checkout, on any system, run `node resources/cli/chd.mjs` in place of `chd` (after `npm run build`, which builds the commands that live in their own bundles).

On **Windows PowerShell 5.1**, text piped to a program is re-encoded and can damage non-ASCII labels. Give the operations as a file (`--ops ops.json`) rather than a pipe, or use PowerShell 7 or bash.

## `chd spec`

`chd spec [build|fields|authoring|layout|conformance|all]` prints the file format reference an assistant needs. With no topic it prints the core rules and traps; the others are opt-in, because together they are large. Exit codes: `0`, `2` for an unknown topic.

## `chd validate`

`chd validate <file.chd|file.chdmeta|->... [--recursive]`

Reports duplicate ids, dangling edge endpoints, parent-before-child ordering and relative paths that do not resolve, and warns where an edge label does not fit in the gap between its two elements. A `.chdmeta` file is checked against the metamodel format. `--recursive` also follows linked diagrams. Warnings alone do not fail. Exit codes: `0`, `1` if any error was found, `2`.

A single `-` reads one diagram from standard input, so a draft can be validated before it exists as a file. It has no folder, so the paths to icons, notes and linked diagrams are not checked and a `NOTE` line says so; every other check runs ([ADR 0138](decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)).

```
$ chd validate shop.chd
[shop.chd] OK
```

## `chd hash`

`chd hash <file.chd>` prints the lowercase hex SHA-256 of the file's raw bytes. That is the fingerprint of the stale-edit check ([ADR 0109](decisions/0109-stale-edit-check-for-every-ai-write-path.md)): note it when you read a file, and `chd edit` refuses to write if it has changed since. Exit codes: `0`, `1` if the file cannot be read, `2`.

```
$ chd hash shop.chd
273d1f7d58ae12b1b3bf7d6d554e904dadc9e503da988d608defc7ff67b6ee05
```

## `chd export`

`chd export <file.chd> [options]` writes the diagram as an SVG, so an image in a README or wiki can be regenerated whenever the diagram changes, as a PNG, as a draw.io (diagrams.net) file, or as one self-contained HTML page to read the diagram in a browser. It only reads the diagram and never overwrites one.

| Option | Meaning |
|---|---|
| `--format svg\|png\|drawio\|html` | What to write; the default follows the `-o` extension (`.png` is a picture, `.drawio` draw.io, `.html` the page), else SVG |
| `-o`, `--output <file>` | Where to write (an `.svg`, `.png`, `.drawio` or `.html` file); the default is next to the diagram, `-` is standard output |
| `--theme light\|dark` | The look to draw (default dark) |
| `--highlight <key[=value]>` | Draw a highlight as if it were switched on; repeatable. `key` alone switches on every value of that key |
| `--icon-packs <folder>` | The icon packs folder (the icon manager shows its path), so the icons of installed packs are drawn as the app draws them; without it they are left out, with a warning |
| `--padding <px>` | SVG and PNG: margin around the drawing (default 24) |
| `--background <value>` | SVG and PNG: `theme` (default), `transparent` or a colour such as `#ffffff` |
| `--no-legend` | SVG and PNG: leave the legend out |
| `--legend-corner <corner>` | SVG and PNG: `bottom-left` (default), `bottom-right`, `top-left` or `top-right` |

A PNG is the SVG drawn by a renderer that needs no display (WebAssembly, bundled). Its text is drawn in the bundled Inter font, not in the diagram's own font, and a drawing longer than 4096 px on its longest side is scaled down; both are said on standard error. The MCP server's `export_diagram` tool draws the same pictures.

Every export carries a mark (an attribute on the SVG, a generator tag in the HTML, the `host` of the draw.io file, a text chunk in the PNG) so a later `export_diagram` with `save` can tell its own file from one a person wrote.

A draw.io file is plain XML with one cell per line. Containers, connections with their attachment points and waypoints, labels, colours, fonts, arrowheads, icons and tags (as draw.io data) come across (an icon of an installed pack needs `--icon-packs`, as above); what draw.io has no place for, such as the legend, notes and the threat matrix, or can only approximate, such as curved routing, is listed on standard error as `chd: note: ...` and the exit code stays `0`.

An HTML page is one file with the drawing, the icons and the notes, in the theme asked for and with the `--highlight` switches on. Click or hover an element or a connection for its tags and note; highlights, visibility sets, search, gates and edge animation can be switched in the page. The notes are the files beside the diagram (inside its folder only; others are left out with a warning) turned into cleaned HTML. The page makes no network request and runs only its own script, so it can be opened from disk or hosted as it is. Following links, stories and the threat matrix are not in it, and the SVG-only options above do not apply.

Exit codes: `0`, `1` if the file cannot be read or written, `2`.

```
$ chd export shop.chd --theme light --highlight owner=team-a -o docs/shop-light.svg
$ chd export shop.chd -o shop.drawio
$ chd export shop.chd -o shop.html
```

## `chd check`

`chd check <file.chd>... --metamodel <metamodel> [--json]` reports where a diagram breaks the rules of a diagram metamodel ([format](metamodel-format.md)). `--metamodel` is a `.chdmeta` file or a built-in name (`hexagonal`, `data-flow-diagram`); `--profile` is its old name and still works. A single `-` reads the diagram from standard input, to check a draft before it is written, or a committed version out of git. `--json` prints the result as JSON. Errors fail the check; warnings and information do not. Exit codes: `0` every diagram conforms, `1` a diagram has an error or cannot be read, `2` the command or the metamodel cannot be used.

```
$ chd check shop.chd --metamodel hexagonal
shop.chd: does not conform to Hexagonal architecture (ports and adapters) (1 error, 2 warnings, 0 info)
  error   edge-set: Missing required edge set: the diagram needs an edge direction set named "dependsOn" (spaces and capitals do not matter).
  warning entity-has-role: Set the "role" tag so the element is checked. ["Web"]
  warning entity-has-role: Set the "role" tag so the element is checked. ["Orders API"]
  not evaluated (they need the edge set): no-adapter-to-adapter, domain-not-on-adapter, port-not-on-adapter, adapter-uses-port, port-has-adapter
$ echo $?
1
```

The committed version of a diagram, from git, on standard input:

```
$ git show HEAD:docs/arch.chd | chd check - --metamodel hexagonal
```

## `chd diff`

`chd diff <old.chd> <new.chd>` or `chd diff <file.chd> [--rev <revision>]` shows what changed, in the order a reviewer should look: security assessments, links and notes, modified elements, restyled elements, removed, added. Moving or resizing an element is not a change; a changed note, link, label, tag or connection is, and so is a look that carries meaning (colour, line style, markers, animation, icons: "restyled"). A change of font, text alignment or routing is only counted under `cosmeticLook` in `--json`. It never changes a diagram; the only thing it writes is the drawing of `--format html`, `svg` or `png`.

| Option | Meaning |
|---|---|
| `--rev <revision>` | With one file: compare with git at a branch, tag, commit or `HEAD~2` (default `HEAD`). Needs git |
| `--match` | The ids were replaced (an assistant rewrote the diagram): pair removed and added elements with the same type and a similar name and place, so they show as edited. A guess; it says how many it paired |
| `--format <format>` | `text` (default), `json`, or a drawing of the changes: `html` (a page), `svg` or `png` (a still picture), below |
| `--json` | The same as `--format json` |
| `-o, --output <file>` | Where to write the drawing (default: beside the diagram, as `<name>.diff.html`, `.diff.svg` or `.diff.png`); `-` is standard output. An output ending in `.html`, `.svg` or `.png` means that format |
| `--theme light\|dark` | The look of the drawing (default `dark`) |
| `--icon-packs <folder>` | Draws the icons of installed packs, as for `export` |
| `--exit-code` | Exit `1` when anything changed, like `git diff --exit-code` |

A single `-` stands for one of the two files, read from standard input, to review a draft before it is written (notes are not compared for it). Exit codes: `0`, `1` something changed (only with `--exit-code`), `2`, `3` a version could not be read.

```
$ chd diff before.chd shop.chd
shop.chd against before.chd
1 element changed

MODIFIED
  element "Orders API"
    + owner: "team-a"
    label: "API" → "Orders API"
```

Against git, and as a pipeline step that fails while the diagram has changes that are not committed:

```
$ chd diff docs/arch.chd --rev origin/main
$ chd diff docs/arch.chd --exit-code
```

The page of `--format html` is for someone without the app. It shows the later version with the removed elements in it, marked as the app's compare window marks them, a legend with counts, the diagram-wide changes, and a list of the changes to step through (`N` and `P` or the arrows, `Space` to tick one off). Hovering an element says what changed; a changed note shows its changed lines, not the whole note. It is one file that makes no network request.

`--format svg` and `--format png` are the same comparison as a still picture, to put where a page cannot go: the legend with counts and the diagram-wide changes on top, the marked diagram, and the list of changes beside it. There is nothing to hover or step through, so the list names every change. What changed in each is written under its name, one line each, as far as there is room beside the drawing; the page or the text output has all of it. The PNG is drawn from the SVG as in `export`: its text is in the bundled Inter font, and a picture more than 4096 pixels wide or tall is scaled down, which `chd` says on standard error. An element replaced by another in the same place is drawn under it, as in the compare window.

`-o`, `--theme` and `--icon-packs` belong to these three formats.

```
$ chd diff docs/arch.chd --rev origin/main -o arch.diff.html
$ chd diff docs/arch.chd --rev origin/main -o arch.diff.png
```

## `chd edit`

`chd edit <file.chd> [--ops <file>] [--base <fingerprint>]` applies a list of operations to a diagram, all or nothing (at most 200), and prints what each made, the new fingerprint and what is wrong with the layout so far, as JSON. The file is created if it does not exist. It works inside the current folder, and a note or linked diagram an operation makes is written beside the diagram, in a folder named after it.

| Option | Meaning |
|---|---|
| `--ops <file>` | The operations as JSON: a list of `{"op": ...}` objects or `{"operations": [...]}`. `-`, also the default, reads standard input |
| `--base <fingerprint>` | Required for a diagram that exists: the fingerprint (`chd hash`, or the last answer) of the version the edit is based on. The edit is refused if the file changed since. Leave it out to create a new file |

Exit codes: `0` done, `1` not done (an operation was refused, the file changed, the result would be invalid), `2`. `chd help edit` lists every operation with its fields; they are the same as the Claude Desktop extension's `edit_diagram`:

`add_entity` `add_container` `add_text` `add_behaviour` `set_behaviour_kind` `set_behaviour_ending` `set_behaviour_position` `set_label_position` `add_line` `add_connection_point` `connect` `move` `resize` `set_label` `set_style` `reparent` `remove` `set_locked` `set_edge_points` `set_edge_handles` `layout` `route_edges` `set_tag` `remove_tag` `set_diagram_tag` `remove_diagram_tag` `set_required_tag` `remove_required_tag` `set_highlight` `remove_highlight` `add_legend_entry` `set_legend_entry` `set_new_edge_line` `remove_legend_entry` `add_visibility_set` `rename_visibility_set` `remove_visibility_set` `add_to_visibility_set` `remove_from_visibility_set` `add_story` `rename_story` `remove_story` `add_story_step` `rename_story_step` `remove_story_step` `add_story_action` `remove_story_action` `link_to_existing_diagram` `add_new_linked_diagram` `remove_link` `set_note` `remove_note`

Create a diagram, then change it with the fingerprint of the answer before:

```
$ chd edit shop.chd --ops ops.json
{
  "path": "shop.chd",
  "fingerprint": "273d1f7d58ae12b1b3bf7d6d554e904dadc9e503da988d608defc7ff67b6ee05",
  "results": [
    {"op":"add_entity","element":{"id":"web","x":0,"y":0,"width":120,"height":80}},
    {"op":"add_entity","element":{"id":"api","x":320,"y":0,"width":120,"height":80}},
    {"op":"connect","element":{"id":"calls","from":"web","to":"api","fromHandle":"right","toHandle":"left"}}
  ],
  "issues": [],
  "warnings": []
}
$ echo '[{"op":"set_label","id":"api","label":"Orders API"}]' | chd edit shop.chd --base 273d1f7d58ae12b1b3bf7d6d554e904dadc9e503da988d608defc7ff67b6ee05
```

An edit to an existing file without `--base` is refused with exit `2`, and one whose `--base` no longer matches is refused with exit `1`; read the file again and redo the edit. Review what an assistant changed with `chd diff <file>` afterwards.

## `chd ask`

Questions about a diagram while you build it. Both only read, and the answer is JSON.

`chd ask inspect <file.chd> [--styles] [--issues-only] [--ids <a,b,...>] [--container <id>]` lists the elements as they stand, with absolute positions and the connection points an edge may name, the tags, links, notes, required tags, highlights and legend, the fingerprint, and what is wrong with the layout so far. `--styles` adds the style fields each element sets. The last three make the answer short, which is what is needed after an edit: `--issues-only` gives only the layout problems and the fingerprint; `--ids` gives those elements (nodes and edges) and the problems that involve them; `--container` gives that container, everything inside it at any depth, the edges that touch them and their problems. The legend, highlights, required tags and diagram tags are left out of a narrowed answer, and an id that is not in the diagram is listed as `unknown`.

`chd ask room --label <text> --direction horizontal|vertical [options]` says how much space two connected elements need for an edge label. `--direction` is `horizontal` (side by side) or `vertical` (one above the other). Options: `--font-size <n>`, `--bold`, `--font-family <name>`, `--start-marker <m>` and `--end-marker <m>` (the graphics at the ends of the edge), `--position <0..1>` (how far along the edge the label sits; the default is the middle). Exit codes: `0`, `1` the diagram cannot be read, `2`.

```
$ chd ask room --label requests --direction horizontal
{
  "minimum": 87,
  "target": 103,
  "chip": {"width":62.2,"height":23.2}
}
```

## `chd mcp`

`chd mcp <folder> [--allow-write] [--allow-delete]` runs the MCP server, the one the Claude Desktop extension runs, over standard input and output, for the one folder you give. It is not meant to be run by hand: an app that speaks MCP starts it from its settings. The assistant can read the files in the folder, search them, and check and diff diagrams, and nothing more until you switch on more. `--allow-write` lets it create files, replace files, change diagrams (an existing one too, only with the fingerprint of the version it read) and save an export of a diagram or a page of what changed; drawing one to look at always works. `--allow-delete` lets it delete a note no diagram uses, which can lose data. Each is off unless you add it: an operation a switch leaves off is refused with a message that names the setting, so the assistant can tell you. `--allow-update`, what both switches together were called before there were two, is still accepted. Exit codes: `0` when the app closes the connection, `1` if the folder does not exist or the server is not built here, `2` for wrong use.

The app's AI menu makes the settings for you: **AI → Install the MCP server for → Other apps: copy server settings…** opens a dialog for the folder and the two switches (both off) and, with **Copy MCP config**, puts a block like this on the clipboard, with the paths of your installation:

```json
{
  "mcpServers": {
    "context-heavy-diagrams": {
      "command": "C:\\Users\\you\\AppData\\Local\\Programs\\context-heavy-diagrams\\context-heavy-diagrams.exe",
      "args": ["C:\\Users\\you\\AppData\\Local\\Programs\\context-heavy-diagrams\\resources\\app.asar.unpacked\\resources\\cli\\chd.mjs", "mcp", "D:\\diagrams"],
      "env": { "ELECTRON_RUN_AS_NODE": "1" }
    }
  }
}
```

It starts the app's executable as plain Node instead of calling the `chd` launcher, because an app starts a program without a shell and a `.cmd` file needs one. From a checkout, `node resources/cli/chd.mjs mcp <folder>` does the same once `npm run build:extension` has run. Everything the assistant reads is sent to its provider.

## Using the commands together

A build step that fails when a diagram is invalid, breaks its metamodel, or an image is out of date:

```
chd validate docs/*.chd
chd check docs/arch.chd --metamodel hexagonal
chd export docs/arch.chd -o docs/arch.svg
git diff --exit-code docs/arch.svg
```

An assistant working on a diagram follows the same loop a person does: `chd spec`, then `chd edit` (with `chd ask` for layout questions), `chd validate`, and `chd diff` to tell the person what changed. The `chd-diagrams` skill and `AGENTS.md` say this to the assistant ([AI integration](architecture/ai-integration.md)).
