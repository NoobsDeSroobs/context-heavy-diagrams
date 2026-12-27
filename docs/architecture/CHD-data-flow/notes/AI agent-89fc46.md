An assistant running on this computer. It does what a person does and differs only in how (ADR 0138).

- Through the [MCP server](#entity-0933eca0-6a96-494d-bd24-72d77f3a53c3) it is held to one folder and to the install switches.
- An agent that also has a terminal or file access of its own can run [`chd`](#entity-7906c7d1-5aab-4268-ae8e-6913f628dceb) or change files directly. The switches and the folder limit do not apply to that.
- The MCP server and `chd edit` refuse to change a file that changed since it was read (ADR 0109). A file the agent edits by hand has no such guard, only the instruction to compare the fingerprint.
- What it reads goes to its any [provider](#entity-070058c7-532d-4609-bd9b-e904be3512bd) or external entity that handled any step of the AI processing, if no local model is used.
