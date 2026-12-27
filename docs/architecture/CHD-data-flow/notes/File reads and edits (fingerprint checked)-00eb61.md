How the [command line](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) and the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3) read and change [diagrams](#entity-40e2de6a-0ca9-437c-835e-c508a760e4dd) (ADR 0138). The [app](#entity-505060d3-56fd-4127-988f-acc7a5ac74f3) does not use it. The operations are [shared code](#container-05c0df55-e6a7-4970-a754-0818f1ef133f); each of the two does its own file handling.

## Rules

- A change to an existing file is refused if the file changed since it was read: it needs the SHA-256 of the file's bytes (ADR 0109). Creating fails if the file exists.
- Operations run on a copy, and all of a list is applied or none of it.
- The result is checked to be well-formed before it is written.
- The tool makes every id and the name of every [note](#entity-fc5c5445-5d7f-4d54-9561-0e436f6094b1) and linked diagram. The [assistant](#entity-d0b34b79-2a10-46d1-a126-70e18d89fc46) chooses neither.
- No edit deletes a file. A note left unused is named in the answer.
