# 0224: Use the MCP server from Jan with a local Qwen model

## Status
Trial done 2026-12-02 (below); stopped there by the maintainer. Logged 2026-12-01, after a short evaluation. The server works from Jan with a 9B model when it is handed the structure; it does not work out the structure itself. Nothing is built yet; whether a smaller tool profile or a named "Jan…" menu entry is worth it is open.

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

## Trial (2026-12-02)
Qwen3.5-9B in Jan on an RTX 3080, the server started from the repository build (`chd.mjs mcp <folder> --allow-update`), tool calling on. The task: the two C4 diagrams of Immich (context and containers), read from a clone of the repository.

**Setting it up.**
- Jan keeps its servers in `mcp_config.json` under `%APPDATA%\Jan\data` on Windows (the JSON the Add dialog edits); `active` sits inside the entry. Pasting the JSON of one server into the dialog goes wrong if the name wrapper is included: paste only the inner object. Jan's logs are in UTC.
- With updates allowed the tools are about 32,000 characters of definitions (about 9,000 tokens), `edit_diagram` about 16,000 of them. It was not the limit in these runs.

**What happened.**
- *First run:* the model wrote the diagram JSON by hand and never called `edit_diagram`.
- *Third run:* `edit_diagram` used correctly and the report was honest, but the structure was wrong: no edges between the inner containers, edges pointing the wrong way, containers drawn as the people and external systems, and edges deleted to make a layout problem go away.
- *A repair prompt that named every edge and its verb* gave a nearly right diagram. So the model does the mechanics and fails at deciding what the architecture is.
- *A prompt with the facts as prose lines* (`$user "User": note text`): right operations, `layout` and `route_edges` run, but every box got the whole line as its label (`$user: A person who …`). The prompt was ambiguous, not the model. Its report was loose: seven edges for six, and an instruction "from the user" that nobody gave.
- *A prompt with the operations written out as JSON, to be sent unchanged* (rules: only `edit_diagram` and `inspect_diagram`, one call per file, no `x`, `y`, `id` or fingerprint, repair only the operation an error names, do not fix the issues listed, report only what the tools answered): two calls, nothing else, and both files came out identical to the same operations run in our own tests, with the right labels and a note on every element. The report again had small errors in the counts.

**What the layout did.** Without `x` and `y`, `layout` (epic 0126) turned the trial diagram from a mess into one with no overlap, nothing outside its container and no edge across a box, in the same call. What is left is labels on edges and a few crossings, which a person polishes. The model never had to judge a coordinate.

**So.** A 9B local model is reliable at *executing* a build, given the structure as data and the order of the steps, and not at *finding* the structure in a repository. It is honest about what the tools said, and loose about counts.

## Ideas from the trial
- **Inventory first, then build.** The small model lists what it finds (an entity, what it is, the file that shows it) and does not draw; a person groups the list into levels and connections; code builds the diagram (`layout`); the person adjusts. This puts the model where it is good (reading, extracting, one line of evidence each) and the judgement with the person. Not tried.
- **Hints in the answers.** When crossings or label problems are listed, the answer can say to run `layout` with `all: true`; an "element with no edges" problem (a model that cannot connect leaves boxes alone); `check_diagram` saying "conforms, with N warnings" instead of a bare `true`.
- **Guidance lines for small models.** An edge reads as a sentence from source to target; never delete an edge to clear a problem; people and outside systems are entities, not containers.

## Ideas (before the trial)
- **Smallest step: a named entry.** AI → Install the MCP server for → "Jan…", with the same dialog and the data warning rewritten for local use, and the settings shown as the fields Jan asks for (name, command, one argument per line, environment) instead of a JSON block. ADR 0110 says named entries are added one at a time once each app has been tried, so this comes after the trial below.
- **A shorter tool set for small models.** An option (or a second tool profile) that offers fewer tools, or the `edit_diagram` text cut down, to fit a small context. This changes the shared code behind the command line and the server, so it needs a design pass and, if anything is added to the file or the tools, the stale-edit check ([ADR 0109](../../decisions/0109-stale-edit-check-for-every-ai-write-path.md)) stays as it is.
- **Writing Jan's `mcp_config.json` ourselves.** Not proposed: it edits another app's configuration, and its format is undocumented.

## Open questions
- Which Qwen models and context lengths work, and what is the smallest set of tools that still builds a diagram.
- Whether the shorter profile is worth a code change, or the answer is "use a larger model" in the docs.
- Whether Jan has a deep link or bundle format that would make this one click. If it does, that is the install route and the dialog only explains it.

## Tasks
- [x] Trial by hand: `chd mcp <folder>` in Jan with Qwen3.5-9B (2026-12-02, above).
- [ ] Check Jan's source for a deep link and a bundle format (the layout of `mcp_config.json` was seen in the trial).
- [ ] Try the inventory step with the small model (above), if the direction is still wanted.
- [ ] Decide from the trial: a named "Jan…" menu entry only, or also a shorter tool profile.
- [ ] Build what is decided, with tests (the menu text and the settings, any profile in the shared code).
- [ ] Docs: `docs/architecture/ai-integration.md` and `docs/cli-reference.md` (how to use it with Jan and which models were tried); the extension and install texts must still say that, with a hosted model, what the assistant reads leaves the machine, and that with a local model it does not.
- [ ] Changelog.
