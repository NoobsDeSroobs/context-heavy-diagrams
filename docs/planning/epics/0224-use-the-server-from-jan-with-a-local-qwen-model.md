# 0224: Use the MCP server from Jan with a local Qwen model

## Status
Not Started. Logged 2026-12-01, after a short evaluation: feasible, with one open risk (whether a small local model can drive the tools).

## Goal
Someone running Jan with a local Qwen model can add the Context-Heavy Diagrams server and ask for diagrams, with nothing leaving their machine. That makes the "no data goes to a provider" case real: today the extension's own text warns that whatever the assistant reads is sent to the AI provider.

## Evaluation (2026-12-01)
**The server side is done.** `chd mcp <folder>` runs the same server over stdio for any MCP client ([ADR 0110](../../decisions/0110-claude-desktop-extension.md), [ADR 0138](../../decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)), and AI → Install the MCP server for → Other apps copies the settings (`src/shared/ai/mcpSettings.ts`). Its command is the app's own executable with `ELECTRON_RUN_AS_NODE=1`, so the user needs no Node or Python.

**Jan fits that shape**, from its docs (docs.jan.ai/desktop/mcp and `/integrations/mcp-servers`):
- Settings → MCP Servers → Add: a name, a command, arguments and environment variables, over STDIO (also HTTP and SSE). That is exactly the three fields we produce.
- Windows and Linux are both supported.
- The user must switch on tool calling for a local model (Model Capabilities in its parameters), and each tool call is approved in the chat unless the user allows all.
- Not found in the docs: a one-click install link, a `.mcpb` bundle, the format of `mcp_config.json`, any statement about Qwen, a limit on tools or result size. Whether any of those exist in Jan's source is unchecked.

**Risks that decide whether it works well**
- **Context.** The 12 tools we offer with updates off take about 30,000 characters of definitions, roughly 8,500 tokens; `edit_diagram` alone is about 15,600 characters (about 4,500 tokens). Jan itself warns that connected servers eat into the model's context window. A local Qwen on a small context length could have little left for the diagram.
- **Tool use by a small model.** `edit_diagram` takes a list of typed operations with references between them. A small model may call it wrongly or loop. Larger Qwen3 models are the likelier fit, but nothing tells us until it is tried.
- **Timeout.** Jan's default tool-call timeout is 30 seconds. Our tools are fast, but a first call after starting the server should be tried.
- **Pictures.** `read_file` returns images; a text-only model cannot use them. Harmless, but the assistant should not be steered towards them.
- **Linux AppImage** has no stable path to write into the settings; the menu already says so. Jan users on Linux with an AppImage need the `.deb`, or a copy of `chd.mjs`.

## Ideas
- **Smallest step: a named entry.** AI → Install the MCP server for → "Jan…", with the same dialog and the data warning rewritten for local use, and the settings shown as the fields Jan asks for (name, command, one argument per line, environment) instead of a JSON block. ADR 0110 says named entries are added one at a time once each app has been tried, so this comes after the trial below.
- **A shorter tool set for small models.** An option (or a second tool profile) that offers fewer tools, or the `edit_diagram` text cut down, to fit a small context. This changes the shared code behind the command line and the server, so it needs a design pass and, if anything is added to the file or the tools, the stale-edit check ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)) stays as it is.
- **Writing Jan's `mcp_config.json` ourselves.** Not proposed: it edits another app's configuration, and its format is undocumented.

## Open questions
- Which Qwen models and context lengths work, and what is the smallest set of tools that still builds a diagram.
- Whether the shorter profile is worth a code change, or the answer is "use a larger model" in the docs.
- Whether Jan has a deep link or bundle format that would make this one click. If it does, that is the install route and the dialog only explains it.

## Tasks
- [ ] Trial by hand (maintainer or session): add `chd mcp <folder>` to Jan with a Qwen3 model, tool calling on; try a read, a validation and a small `edit_diagram` build. Note the model, its context length and what broke.
- [ ] Check Jan's source for a deep link, a bundle format and the layout of `mcp_config.json`.
- [ ] Decide from the trial: a named "Jan…" menu entry only, or also a shorter tool profile.
- [ ] Build what is decided, with tests (the menu text and the settings, any profile in the shared code).
- [ ] Docs: `docs/architecture/ai-integration.md` and `docs/cli-reference.md` (how to use it with Jan and which models were tried); the extension and install texts must still say that, with a hosted model, what the assistant reads leaves the machine, and that with a local model it does not.
- [ ] Changelog.
