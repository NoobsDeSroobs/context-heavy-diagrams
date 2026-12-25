Code used by more than one of the app, the command line and the MCP server, so they give the same result.

- **Export** and **compare and check**: used by all three.
- **Edit operations**: command line and MCP server only.
- The diagram format (reading and writing `.chd`) is shared too.

The code under `src/shared/` is pure: no Node, no DOM, no Electron, held by a lint rule (ADR 0125).
