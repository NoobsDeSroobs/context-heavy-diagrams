# 0259: Assistant tools without a preset folder

## Status

Not Started. For later (2027-01-02).

## Goal

The MCP server and the CLI work on the input they are given, not on one preset folder: a generic tool, like grep, that works wherever you have permission and want to use it.

## Tasks

- [ ] List what is tied to a preset folder today (`chd mcp <folder>`, the Claude Desktop extension's folder setting, any CLI command)
- [ ] Decide what limits what an assistant can read, write and delete without the folder
- [ ] Redesign the MCP tools and the CLI around the input they are given
- [ ] A new decision record for what replaces the folder rules in [ADR 0110](../../../decisions/0110-claude-desktop-extension.md), [ADR 0138](../../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md) and [ADR 0142](../../../decisions/0142-the-extension-may-run-git-show-to-read-an-earlier-version.md). The maintainer approves it first

## Notes

- The main risk: the folder is what limits the assistant today. An MCP server runs with all of the user's rights, so without a limit an assistant misled by text it has read could reach any of the user's files.
- One option to check: MCP lets an app tell the server which folders are open ("roots"). Apps differ in whether they do.
- Paths stored inside a `.chd` stay untrusted ([ADR 0115](../../../decisions/0115-paths-stored-in-diagrams-are-untrusted.md)), and the stale-edit check stays ([ADR 0109](../../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)).
