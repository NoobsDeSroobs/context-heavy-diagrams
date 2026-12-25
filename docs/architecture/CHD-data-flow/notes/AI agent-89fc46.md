An assistant running on this computer. It does what a person does and differs only in how (ADR 0138).

- Through the MCP server it is held to one folder and to the install switches.
- An agent that also has a terminal or file access of its own can run `chd` or change files directly. The switches and the folder limit do not apply to that.
- The MCP server and `chd edit` refuse to change a file that changed since it was read (ADR 0109). A file the agent edits by hand has no such guard, only the instruction to compare the fingerprint.
- What it reads goes to its any provider or external entity that handled any step of the AI processing, if no local model is used.
