The MCP server for one folder: `chd mcp <folder>`, or the Claude Desktop extension, which runs the same server.

## Install switches

Set by whoever installs the server. Both are off by default.

- **Write**: `--allow-write` on `chd mcp`, or "Enable write and update operations?" in the extension. Needed to create, replace and change files and to save an export or a diff.
- **Delete**: `--allow-delete`, or "Enable delete operations?". Needed to delete a note.

Every tool is offered whatever operations the permission switches allow, which is a separate and more granular control mechanism than controlling access at a tool level. One that needs a switch that is off refuses and names it. The check is made in the tool and again where it writes to disk.

## Tools that change nothing

- `list_files`, `search_files`, `read_file`: find and read files
- `get_format_spec`: the rules of the `.chd` format
- `validate_diagram`, `validate_metamodel`: is the file well-formed?
- `check_diagram`: does a diagram follow a metamodel?
- `diff_diagrams` without `save`: what changed, between two versions or since a git commit; with `format`, drawn as a picture to look at or a page
- `inspect_diagram`, `room_for_label`: the elements and the layout as they stand
- `export_diagram` without `save`: draws SVG, PNG, HTML or draw.io and returns it

## Tools that need the write switch

- `create_file`: a new `.chd`, `.md`, `.txt`, `.svg` or `.chdmeta`; never over an existing one
- `update_file`: replaces one, only with the fingerprint of the version that was read
- `edit_diagram`: creates or changes a diagram with a list of operations
- `export_diagram` with `save`: writes beside the diagram, replacing only an earlier export
- `diff_diagrams` with `save`: writes `<name>.diff.html`, `.diff.svg` or `.diff.png`, the changes drawn, replacing only an earlier export

## Tool that needs the delete switch

- `delete_file`: a `.md` or `.txt` note that no diagram uses, with its fingerprint. There is no backup.

## Operations of edit_diagram

Up to 200 in one call, all applied or none.

- **Add**: `add_entity`, `add_container`, `add_text`, `add_line`, `add_behaviour`, `add_connection_point`, `connect`
- **Arrange**: `move`, `resize`, `reparent`, `remove`, `set_locked`, `layout`, `route_edges`, `set_edge_points`, `set_edge_handles`
- **Describe**: `set_label`, `set_label_position`, `set_style`, `set_behaviour_kind`, `set_behaviour_ending`, `set_behaviour_position`
- **Tags**: `set_tag`, `remove_tag`, `set_diagram_tag`, `remove_diagram_tag`, `set_required_tag`, `remove_required_tag`
- **Highlights and legend**: `set_highlight`, `remove_highlight`, `add_legend_entry`, `set_legend_entry`, `remove_legend_entry`, `set_new_edge_line`
- **Links and notes**: `add_new_linked_diagram`, `link_to_existing_diagram`, `remove_link`, `set_note`, `remove_note`
- **Visibility sets**: `add_visibility_set`, `rename_visibility_set`, `remove_visibility_set`, `add_to_visibility_set`, `remove_from_visibility_set`
- **Stories**: `add_story`, `rename_story`, `remove_story`, `add_story_step`, `rename_story_step`, `remove_story_step`, `add_story_action`, `remove_story_action`

## Limits

- Only the one folder, and never dot-files.
- It does not read executables, installers, archives, disk images, video or audio.
- Text files up to 5 MB.
- Whatever it reads is sent to the assistant's provider.
