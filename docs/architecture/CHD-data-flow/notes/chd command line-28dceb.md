The `chd` command, for a [person](#entity-76af7762-76c5-4636-9800-4339332860c4), a [script](#entity-34b532bd-e43a-4ad7-878a-8a5ba9df7676) or a pipeline.

## Permissions

`chd` has no install switches: every command can run, with the rights of whoever runs it. The `--allow-write` and `--allow-delete` switches limit only the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3). No command deletes a file.

## Commands that change nothing

- `spec [topic]`: the format reference (`build`, `fields`, `authoring`, `layout`, `conformance`, `all`)
- `validate <file|->... [--recursive]`: is a diagram or [metamodel](#entity-a522091d-5ee1-4b97-a37b-1bce40f3e7e0) well-formed? `--recursive` follows linked diagrams. For a diagram it also warns about links in notes that lead nowhere
- `hash <file>`: the file's fingerprint (SHA-256 of its bytes)
- `check <file>... --metamodel <file or built-in name> [--json]`: does a diagram follow the rules?
- `diff <old> <new>`, or `diff <file> [--rev <revision>]` against [git](#entity-c29b79d6-5837-44e1-b8cb-130412a87818); `--match`, `--json`, `--exit-code`. As text or JSON only: drawn as a file it writes, see below
- `ask inspect <file>` (`--styles`, `--issues-only`, `--ids`, `--container`): the elements and layout problems, with the ids a note links to
- `ask room --label <text> --direction horizontal|vertical`: before two elements are placed, how many pixels to leave between them so that the connection's label does not hide its line or arrowhead

## Commands that write

- `export <file>`: [draws](#entity-f8716f18-dd4d-44b3-8401-18d62918c9de) the diagram. Only the file is required; every option has a default

  | Option | Without it |
  |---|---|
  | `--format svg\|png\|drawio\|html` | from the extension of `-o`, else `svg` |
  | `-o <file>` | beside the diagram, with its name |
  | `--theme light\|dark` | `dark` |
  | `--highlight <key[=value]>` | no highlight is switched on |
  | `--icon-packs <folder>` | icons of [installed packs](#entity-65fa886b-c630-4557-a4ef-4f71014869d6) are left out |
  | `--padding <px>` (SVG, PNG) | 24 |
  | `--background theme\|transparent\|#hex` (SVG, PNG) | `theme` |
  | `--no-legend` (SVG, PNG) | the legend is drawn |
  | `--legend-corner <corner>` (SVG, PNG) | `bottom-left` |

  Replaces the file it writes, never a diagram
- `diff ... --format html|svg|png`, or `-o` with such an ending: writes the [changes](#entity-f159fc89-5dd4-4425-b9c5-3593af55a91d) as a page or a still picture (`-o`, else `<name>.diff.<format>` beside the diagram; `--theme`, `--icon-packs` as for `export`). Never over a diagram
- `edit <file> [--ops <file>] [--base <fingerprint>]`: creates a diagram, or changes one only with `--base`, the fingerprint of the version the change is based on. Only inside the current folder
- `mcp <folder> [--allow-write] [--allow-delete]`: starts the MCP server

## Operations of chd edit

The same as `edit_diagram` of the MCP server. Up to 200 in one call, all applied or none.

- **Add**: `add_entity`, `add_container`, `add_text`, `add_line`, `add_behaviour`, `add_connection_point`, `connect`
- **Arrange**: `move`, `resize`, `reparent`, `remove`, `set_locked`, `layout`, `route_edges`, `set_edge_points`, `set_edge_handles`
- **Describe**: `set_label`, `set_label_position`, `set_style`, `set_behaviour_kind`, `set_behaviour_ending`, `set_behaviour_position`
- **Tags**: `set_tag`, `remove_tag`, `set_diagram_tag`, `remove_diagram_tag`, `set_required_tag`, `remove_required_tag`
- **Highlights and legend**: `set_highlight`, `remove_highlight`, `add_legend_entry`, `set_legend_entry`, `remove_legend_entry`, `set_new_edge_line`
- **Links and notes**: `add_new_linked_diagram`, `link_to_existing_diagram`, `remove_link`, `set_note`, `remove_note`
- **Visibility sets**: `add_visibility_set`, `rename_visibility_set`, `remove_visibility_set`, `add_to_visibility_set`, `remove_from_visibility_set`
- **Stories**: `add_story`, `rename_story`, `remove_story`, `add_story_step`, `rename_story_step`, `remove_story_step`, `add_story_action`, `remove_story_action`
