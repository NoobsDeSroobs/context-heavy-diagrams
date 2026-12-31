The three kinds of window a person sees.

- **Editor**: draws and edits a diagram: elements, connections, tags, highlights, legend, [notes](#entity-fc5c5445-5d7f-4d54-9561-0e436f6094b1), linked diagrams, security assessments, visibility sets and stories; search, [check](#entity-f159fc89-5dd4-4425-b9c5-3593af55a91d) and [export](#entity-f8716f18-dd4d-44b3-8401-18d62918c9de). A note is read in the side panel, or undocked into a window inside the editor; a link in it leads to what it names.
- **Compare**: shows what changed between two versions (the file, a git revision or two history steps) and can revert a change. Nothing is reverted from two history steps.
- **Icon pack manager**: installs and removes icon packs.

## Shared and not shared

The windows use the [shared export, check and compare code](#container-05c0df55-e6a7-4970-a754-0818f1ef133f). Editing is the app's own code, not the edit operations of the [command line](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) and [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3).

**Why editing is separate.** A person edits in continuous movements: a dragged element is redrawn many times a second, stays selected, and the whole movement is undone as one step. The editor works on the diagram as it is on screen, held in memory in its [diagram store](#entity-e4b5a334-3c30-4f11-9a92-b91f3882a15c), and writes the file when it is saved. The command line and the MCP server have no screen: each call reads the file, applies complete changes at once and writes it.

**What it costs.** This explains movements, not rules. A rule can be written twice, such as what deleting a container does, and a change to one has to be made in the other.
