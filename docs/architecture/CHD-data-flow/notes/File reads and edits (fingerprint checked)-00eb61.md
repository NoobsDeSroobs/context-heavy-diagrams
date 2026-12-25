How the command line and the MCP server read and change diagrams (ADR 0138). The app does not use it. The operations are shared code; each of the two does its own file handling.

## Rules

- A change to an existing file is refused if the file changed since it was read: it needs the SHA-256 of the file's bytes (ADR 0109). Creating fails if the file exists.
- Operations run on a copy, and all of a list is applied or none of it.
- The result is checked to be well-formed before it is written.
- The tool makes every id and the name of every note and linked diagram. The assistant chooses neither.
- No edit deletes a file. A note left unused is named in the answer.
