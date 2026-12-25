An offline diagram tool for Linux, macOS and Windows, in three parts that work on the same plain files:

- the **app**, for a person
- the **`chd` command line**, for a person, a script or a pipeline
- the **MCP server**, for an AI assistant

## No network (ADR 0113)

- The app cancels every request from its windows that is not local, and switches proxy discovery off.
- For the main process, the command line and the MCP server, a test fails if a network API appears in the source.
- A link the person clicks in a note opens in their browser.
