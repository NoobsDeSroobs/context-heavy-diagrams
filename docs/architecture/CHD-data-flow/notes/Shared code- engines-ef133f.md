Code used by more than one of the [app](#entity-12c8a49e-5687-4412-b5fb-06a90187fbe3), the [command line](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) and the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3), so they give the same result.

- [**Export**](#entity-f8716f18-dd4d-44b3-8401-18d62918c9de) and [**compare and check**](#entity-f159fc89-5dd4-4425-b9c5-3593af55a91d): used by all three.
- [**Edit operations**](#entity-ec5e473a-5f47-4ba7-b4ab-40a06f00eb61): command line and MCP server only.
- The diagram format (reading and writing [`.chd`](#entity-40e2de6a-0ca9-437c-835e-c508a760e4dd)) is shared too.

The code under `src/shared/` is pure: no Node, no DOM, no Electron, held by a lint rule (ADR 0125).
