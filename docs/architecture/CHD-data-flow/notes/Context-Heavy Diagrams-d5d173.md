An offline diagram tool for Linux, macOS and Windows, in three parts that work on the same plain files:

- the [**app**](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3), for a person
- the [**`chd` command line**](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb), for a person, a script or a pipeline
- the [**MCP server**](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3), for an [AI assistant](#entity-d0b34b79-2a10-46d1-a126-70e18d89fc46)

## No network (ADR 0113)

- The app cancels every request from its [windows](#container-643f73fc-0698-4829-8fb0-948806f021f7) that is not local, and switches proxy discovery off.
- For the [main process](#entity-505060d3-56fd-4127-988f-acc7a5ac74f3), the command line and the MCP server, a test fails if a network API appears in the source.
- A web link the person clicks in a [note](#entity-fc5c5445-5d7f-4d54-9561-0e436f6094b1) opens in their browser; a link into the diagram stays in the app.
