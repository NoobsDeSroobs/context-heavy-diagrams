The folder a diagram is in, with its notes, images, linked diagrams and supporting files.

- A path stored in a diagram is untrusted: it is resolved against the diagram's folder and kept inside it (ADR 0115).
- Stored paths are relative, with `/`, so the folder can move between machines and operating systems.
- For the MCP server, one chosen folder is the whole world.
