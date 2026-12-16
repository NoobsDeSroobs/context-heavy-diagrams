# 0110: Claude Desktop extension (MCPB) — a local, folder-scoped server shipped inside the app

## Status
Accepted (2026-10-16). Corrected (2026-11-06): the read rule is a blacklist, as
intended from the start; the first text wrongly read as a short allowlist. Widened by [ADR 0142](0142-the-extension-may-run-git-show-to-read-an-earlier-version.md) (it may run `git show`) and [ADR 0131](0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md) (it may write `.chdmeta` files). Amended: the server reads `.gitignore` files, only to narrow what it lists and searches. Extended (2026-11-08): the same server also runs through `chd mcp` for any MCP client ([ADR 0138](0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)). Amended (2026-12-16): the one update setting became two switches, write and delete, which every tool honours from inside itself.

## Context
The folder route and
the `chd` command line ([ADR 0106](0106-chd-command-line-tool.md)) serve an agent
that works in a folder and has a shell. A person using the Claude Desktop chat
has neither: no shell, and no way to hand the assistant the format knowledge or a
validator. The goal is that they can install something once and then ask for
diagrams in plain language.

Claude Desktop installs "MCPB" bundles (`.mcpb`): a zip holding a `manifest.json`
and a local MCP server that Claude Desktop itself starts. The format is
versioned (the manifest spec currently reads 0.3) and has no permission model: the server runs
with the user's rights, so anything it should not touch it must refuse itself.
Claude Desktop exists for Windows and macOS only.

Constraints from decisions already made: everything runs locally and the server
makes no network calls; anything a tool returns becomes conversation content sent
to the AI provider; and every AI write path follows
[ADR 0109](0109-stale-edit-check-for-every-ai-write-path.md).

## Decision

### Shape
- A **Node server, bundled into one file**, packaged as a `.mcpb` with manifest
  version **0.3** (pinned; the build runs the official `mcpb` validator, so a
  format change shows up as a build failure rather than as a broken install).
  Node ships with Claude Desktop, so the user installs nothing else.
- **Claude Desktop starts it; our app does not.** The app never hosts a server,
  opens a port or discovers anything. The bundle is a build artifact shipped
  inside the app's installer, so installing it needs no download.
- The server is a thin layer over code that already exists: the validator
  (`validateFile`) and the spec text (the skill and its references), both inlined
  at build time, so the extension always matches the app version that shipped it.

### Tools
The folder holds more than diagrams: the notes a diagram points at (Markdown
"details" files), the icons and images it uses, and whatever supporting documents
the user put there on purpose for the assistant to use. So the file tools are
general, and only the diagram-specific ones know about `.chd`. All paths are
relative to the user's chosen folder.
- `list_files` — files under the folder (path, size, modified time, whether the type
  can be written), with a cap. Fingerprints come from `read_file`, so a listing never
  has to read every file.
- `get_format_spec` — the `.chd` format spec; the same topics as `chd spec`.
- `validate_diagram` — runs the validator on one `.chd` and returns errors and
  warnings. Non-recursive: following links outside the folder is not offered.
- `read_file` — a text file's content and its fingerprint.
- `create_file` — creates a **new** file from the content given; fails if the
  name exists. A `.chd` is validated first. **It needs the write switch** (below).
- `update_file` — replaces an existing file with the content given, only with the
  fingerprint the edit was based on. A `.chd` is validated first. **It needs the
  write switch** (below). Whole-file replacement in v1; patch-style edits can come
  later if the token cost of large files warrants.

Both write tools refuse a `.chd` the validator reports errors for (warnings are
returned, not blocking), and return the new fingerprint. Creating a details note
and pointing a diagram at it are two writes, each with its own fingerprint.

**Which files.** The folder is the user's chosen scope, so reading is open and
writing is narrow:
- **Read** any file in the folder except the types on a short blacklist: the most
  common dangerous or costly ones, such as executables and installers (`.exe`,
  `.dll`, `.msi`) and large opaque files like archives and disk images. The exact
  list lives in the code. Text and binary documents alike (source code, PDFs,
  screenshots, spreadsheets) are served; what the assistant can make of a binary
  file is up to the client and the model, and that is accepted.
- **Write** (create or update) only `.chd`, `.md`, `.txt` and `.svg` — diagrams,
  their notes, supporting text, and custom icons. Nothing that could be run
  (scripts, executables, shortcuts, configuration for other tools) can be
  written, whatever the switches say.
- **Never** a dot-file or anything inside a dot-directory (`.env`, `.git`,
  `.ssh`, ...), for reads or writes, and listings skip them and common
  dependency folders. Credentials and repository internals are the likeliest
  things to sit near a user's documents, and no diagram task needs them.

### Scope and safety
- **One folder, chosen by the user.** The manifest declares a required
  `directory` setting, so Claude Desktop asks for the folder when the extension is
  installed and passes it to the server. Everything is confined to it: paths are
  resolved and must stay inside after symlinks are resolved (for a file being
  created, the parent directory is the one resolved); `..` and absolute paths
  outside are refused; reads refuse the blacklisted types, writes accept only the
  types above; a size cap (5 MB) on reads and writes.
- **Two switches, whoever installs the server sets them, both off by default.**
  Reading is always on. *Enable write and update operations?* lets the server
  create files, replace files, change diagrams and save an export of a diagram;
  *Enable delete operations?* lets it delete a note no diagram uses, and can
  cause data loss. They are manifest settings (booleans) for Claude Desktop and
  flags of `chd mcp` (`--allow-write`, `--allow-delete`), in the same words
  everywhere. They are not the tool levels (read, write, delete), which describe
  what a tool can do at most for a client or gateway that decides by level: every
  tool is offered whatever the switches say, and the check is made inside the
  tool, on the one operation that needs it, so a tool that both reads and writes,
  such as drawing a diagram and saving it, still reads with writing off. A
  refusal says which setting to enable, and the server's instructions name what
  is off, so the assistant tells the person instead of trying another way. Two
  gates check the same switches: each tool at its start, so a refusal comes before
  any work, and the only functions that change the disk, which check again, so a
  tool with a missing or wrong check still changes nothing.
- **No backups or other safeguards** beyond opt-in and the stale-edit check, as
  decided in ADR 0109.
- **Stale-edit check as in ADR 0109.** The fingerprint is the SHA-256 of the raw
  bytes. `create_file` creates the file exclusively (`wx`), so it cannot replace a
  file that appears in the meantime. `update_file` compares the
  fingerprint, and again immediately before replacing; a small window remains
  between that last check and the replace, which is accepted and documented.
- **Validating a `.chd` before writing** without a validator that takes text: the
  server writes the candidate to a temporary file beside the target, validates that file
  (so relative paths resolve exactly as they will for the real one), then
  publishes it and removes the temporary file whatever happens.
- **No network, no telemetry, no spawning of other programs** (apart from the read-only
  `git show` of ADR 0142). Dependencies are
  bundled into the single file. The extension's description and the install text
  say plainly that diagram contents the assistant reads are sent to the AI
  provider.

### Getting it to the user
- A menu item **AI → Install the MCP server for → "Claude Desktop…"**, shown only on
  Windows and macOS and only when AI features are enabled
  ([ADR 0103](0103-ai-menu-and-feature-preference.md)).
- It first shows a short dialog (what the extension does, that the contents of
  diagrams Claude reads are sent to its provider, that Claude Desktop will ask
  for a folder and for the two switches), then asks the operating system to open
  the bundled `.mcpb`. If nothing handles it, the file is revealed in the file
  manager with a note on installing it from Claude Desktop's extension settings.
- The extension is rebuilt with every app build and carries the app's version, so
  an app upgrade makes the menu item offer the newer one; installing it again
  replaces the old copy.
- **Any other app that can use MCP servers:** the same bundle ships unpacked as
  `resources/extension/server.mjs`, and `chd mcp <folder> [--allow-write] [--allow-delete]` runs it
  over stdio. **AI → Install the MCP server for → "Other apps: copy server
  settings…"** opens one dialog with the folder (chosen in the OS picker, which is the consent),
  the same data warning as the Claude Desktop dialog and the two switches, both off,
  and puts an `mcpServers` block on the clipboard with Copy MCP config. Its command is the
  app's own executable with `ELECTRON_RUN_AS_NODE=1` and the path of `chd.mjs`, not
  the `chd` launcher: a client starts a program without a shell, and a Windows
  `.cmd` file needs one. It works on Windows, macOS and Linux, so Linux has a
  route to the server; from an AppImage there is no stable path to write, and the
  menu says so. Named entries for further apps are added one at a time, once each
  has been tried, because their settings formats change.

### Build and layout
- Source in a top-level `extension/` folder as plain ESM (like the `chd` tool, so
  it needs no TypeScript pipeline and is testable with the built-in runner).
- `npm run build:extension` bundles it with esbuild, stages the manifest and
  bundle, and packs it with the `mcpb` CLI into a generated, git-ignored file
  under `resources/`, which the packaging already ships unpacked. The app build
  runs it. The MCP SDK, esbuild and the `mcpb` CLI are development dependencies
  only; none is shipped as a package.

## Alternatives considered
- **The app hosts the server while it runs ("Start MCP server").** Needs the app
  open, a port, and the user to wire Claude to it by hand, and it loses the
  one-install goal. Rejected.
- **A Python (`uv`) or compiled-binary server.** Node already ships with Claude
  Desktop, and the validator and spec text are JavaScript. Rejected.
- **Offering the extension as a separate download.** One more thing to find and to
  keep in step with the app. Rejected in favor of shipping it in the installer.
- **Read-only, or create-only.** Considered and replaced by the opt-in switches:
  people who enable writing are the ones for whom overwriting is already routine,
  and a copy-only workflow makes simple edits awkward.
- **Several folders.** The manifest allows it, but one keeps the scope easy to
  explain and to check. A later change can allow more.
- **Recursive validation through links.** It would follow relative links out of
  the chosen folder, which the confinement rule forbids. Left out.
- **Only `.chd` files, for reading and writing** (the first draft). Rejected: the
  notes a diagram points at are Markdown files the assistant must be able to read
  and edit, and users place supporting documents in the folder for it to use. The
  safety goal is met by a narrow write list, a read blacklist and the dot-file rule
  instead.
- **A read allowlist of text and data types.** Rejected: people work with PDFs,
  screenshots, spreadsheets and source code, and an allowlist refuses all of them
  for no safety gain. A blacklist of the dangerous and costly types is shorter and
  keeps the harm out; what the assistant cannot interpret it simply cannot use.
- **Letting the assistant write any file in the folder.** Rejected: planting a
  script or shortcut the user might later run is a different class of harm from
  editing a document, and nothing the extension is for needs it.
- **Registering a tool only if its switch is on, versus always registering and
  refusing.** The first was chosen at first, to keep the assistant from planning
  around a tool it cannot use. It was replaced: a switch belongs to the install
  and a tool level to the tool, a tool can need a switch for only part of what it
  does, and a client that decides by tool level must see every tool. The
  instructions name what is off instead, and the refusal names the setting.

## Consequences
- The Claude Desktop package is for Windows and macOS only; other apps, on any OS, use `chd mcp`.
- Three development dependencies and one more build step; the installer grows by
  the bundle's size (the MCP SDK plus a small amount of our code), twice: the
  package and the unpacked server beside it (about 1.4 MB for the second).
- The manifest format is young and may change. The pinned version plus the build
  validation is the early warning; tracking a new manifest version is a small,
  deliberate change.
- An unsigned bundle may show a warning in Claude Desktop, like the unsigned
  installer does; signing is a later release concern.
- **Verified on Windows with Claude Desktop (2026-10-16):** the bundle installs and
  the tools work. **macOS is still unverified.** The server itself is also tested
  directly and over the MCP protocol with the SDK's client, from source and from
  the shipped bundle.
- Using the extension means diagram contents leave the machine through the
  assistant. The installer's AI warning, the extension's description and the
  install dialog all say so, as does the notice at the top of the AI menu.
