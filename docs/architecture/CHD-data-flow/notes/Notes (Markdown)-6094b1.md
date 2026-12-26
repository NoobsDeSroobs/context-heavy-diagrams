One Markdown file for each note, beside the diagram, which stores the path to it.

- An entity or a container can have one.
- A note can link to something in its own diagram by id, as ordinary Markdown.
- The app writes it when the diagram is saved; `set_note` creates it from the command line or the MCP server.
- A changed note counts as a change when versions are compared.
- The HTML export carries the notes in the page.
