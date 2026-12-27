The folder a [diagram](#entity-40e2de6a-0ca9-437c-835e-c508a760e4dd) is in, with its [notes](#entity-fc5c5445-5d7f-4d54-9561-0e436f6094b1), images, linked diagrams and supporting files.

- A path stored in a diagram is untrusted: it is resolved against the diagram's folder and kept inside it (ADR 0115).
- Stored paths are relative, with `/`, so the folder can move between machines and operating systems.
- For the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3), one chosen folder is the whole world.
