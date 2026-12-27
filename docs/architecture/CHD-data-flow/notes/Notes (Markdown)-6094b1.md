One Markdown file for each note, beside the [diagram](#entity-40e2de6a-0ca9-437c-835e-c508a760e4dd), which stores the path to it.

- An entity or a container can have one.
- A note can link to something in its own diagram by id, as ordinary Markdown: an element, a connection, a visibility set or another note. `chd validate` and `validate_diagram` warn about a link that leads nowhere.
- The [app](#entity-505060d3-56fd-4127-988f-acc7a5ac74f3) writes it when the diagram is saved; `set_note` creates it from the [command line](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) or the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3).
- A changed note counts as a change when versions are [compared](#entity-f159fc89-5dd4-4425-b9c5-3593af55a91d).
- The [HTML export](#entity-f8716f18-dd4d-44b3-8401-18d62918c9de) carries the notes in the page, links included.
