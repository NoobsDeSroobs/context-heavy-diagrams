The three kinds of window a person sees.

- **Editor**: draws and edits a diagram: elements, connections, tags, highlights, legend, notes, linked diagrams, security assessments, visibility sets and stories; search, check and export.
- **Compare**: shows what changed between two versions and can revert a change.
- **Icon pack manager**: installs and removes icon packs.

## Shared and not shared

The windows use the shared export, check and compare code. Editing is the app's own code, not the edit operations of the command line and MCP server.

**Why editing is separate.** A person edits in continuous movements: a dragged element is redrawn many times a second, stays selected, and the whole movement is undone as one step. The editor works on the diagram as it is on screen, in memory, and writes the file when it is saved. The command line and the MCP server have no screen: each call reads the file, applies complete changes at once and writes it.

**What it costs.** This explains movements, not rules. A rule can be written twice, such as what deleting a container does, and a change to one has to be made in the other.
