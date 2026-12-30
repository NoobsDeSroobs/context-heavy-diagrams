# Context-Heavy Diagrams 

**An offline desktop diagramming tool. Diagrams are plain-text files that diff cleanly in git, and every box can carry notes, tags, images and a link to a deeper diagram. The canvas stays readable while the context lives behind it.**

> **Early open-source release (0.x).** Builds for Windows and Linux are on the [releases page](https://github.com/NoobsDeSroobs/context-heavy-diagrams/releases) ([installation](#installation)); [macOS builds are not guaranteed](#macos). File compatibility is a priority, but expect rough edges. `1.0.0` is reserved for when the tool is feature-complete.

![Context-Heavy Diagrams showing the Immich containers diagram in dark mode, with a highlight by language on, a legend, and the note of the immich-server container open](docs/images/hero.png)

https://github.com/user-attachments/assets/50d4d6b5-6aeb-47e9-b7b5-9f252e3970c4

*Drill down through linked diagrams, then add a highlight from the tags that are shown. The same rules apply as the features interact.*

A new diagram starts as just boxes and edges until you take advantage of the more advanced features, such as tags, notes, links to deeper diagrams, and the command line. Someone who only wants to draw a flow never has to touch them ([ADR 0054](docs/decisions/0054-progressive-disclosure-for-advanced-features.md)). When you want more, one diagram can be recoloured by GDPR scope, owning team or state, one highlight at a time, and an AI assistant can draft or edit the file while you review exactly what it changed.

## Why another diagramming tool?

Commercial diagramming tools are built for a specific purpose, making them restrictive. General box-and-arrow editors make you pay for flexibility with fiddly mechanics: flat boxes that must multiply and grow to contain the required context, and a lot of manual tweaking to get it to work out somehow. Context-Heavy Diagrams is built around a few rules instead:

- **An entity is a concept in the domain the diagram lives in.** Notes, links, tags and icons are fields *baked into* the entity, never separate objects you have to keep aligned.
- **A behaviour is an action or event in a system.** Map out how a process or system behaves in different scenarios.
- **Edges convey one or more relationships,** which you can swap between if required.
- **Context starts hidden behind the box, pulled forth when needed.** Metadata is baked in, long explanations live in a Markdown notes panel, deeper structure lives in a linked diagram, and the diagram stays a readable overview.
- **Your files are private and yours.** Plain, gitable, reviewable and deterministic JSON on disk; no server, no account, no network. The default case should be privacy.
- **A story is important when presenting a diagram.** Be it how the system will evolve, or the exact steps taken to achieve an outcome, the story you present has a major impact on how and how well the audience absorbs the information.

For a comparison with other diagram tools, see [the comparison](docs/comparison.md).

## One diagram, several perspectives

Tag the elements once (GDPR scope, NIS2 relevance, owning team, lifecycle state), then pick a highlight to colour the same diagram to suit your needs in the moment. A highlight recolours the elements and adds a legend; it does not switch layouts or hide anything, so the picture you drew stays the picture everyone discusses.

The tool cannot prove that a tag is true; it shows what someone wrote. What it gives a compliance check is evidence to work with: the diagram is a file in git, so you can see who changed a tag and when, or who left it unchanged, and an AI assistant can check the diagram against your source material. That is just one part of a compliance review, not a certificate on its own.

https://github.com/user-attachments/assets/2e63dee5-85f8-4b32-a75a-f986084bd873

*Highlighting by tag: metadata fields such as GDPR and owning team colour the elements.*

Highlights only recolour. **Visibility sets** go a step further and show or hide parts of the diagram, and a **story** steps through them in a presenter view, so the same file can walk an audience through many different scenarios.

## Features

Suits many kinds of diagrams, such as customer journeys, process flows in swim lanes, organisation goals and data models; see [`examples/synthetic-cases/`](examples/synthetic-cases) and the [examples](examples/README.md).

### Local and offline
- **Works fully offline.** No server, no account, no sign-in. The app blocks its own network access, so this is enforced, not just promised ([ADR 0113](docs/decisions/0113-enforced-offline-behaviour.md)).
- **Quality of Life** Autosave and crash recovery, light and dark themes, native file dialogs, and `.chd` files that open on double-click (Windows installer).
- **One window per diagram**, with undo/redo, clipboard copy/paste across windows, and a command palette (Ctrl/Cmd+K).

### Git-friendly

![A diff of a .chd file: adding notes to four entities changes four lines in the diagram](docs/images/git-diff.png)

*Adding notes to four entities is four changed lines in the diagram, plus the new note files.*

A diagram is a small, deterministic text file, so git can do for it what it does for code:

- **History you can rewind.** Every change is a small diff with a commit message saying why, and you can check out any earlier state of a diagram and open it.
- **Review and branching.** Propose a change to an architecture in a pull request, compare branches, and merge, like any other change. The built-in change visualizer makes this a breeze.
- **Diagrams that live with the code.** Keep the diagram and its notes in the same repository as the code, so they change in the same commit, get reviewed together and evolve together instead of drifting apart. This also enables CI/CD pipeline checks, such as diagram validation that can update documentation automatically and fail the deploy if it is non-compliant or does not match the code.

![The review window after an assistant edited a diagram: one element added in green, one removed in red, one relabelled in yellow, with the list of changes on the right](docs/images/review-window.png)

*The change visualizer after an assistant edit: what was added, removed and changed, each change reviewable one by one.*

- **Plain-text `.chd` files:** deterministic JSON with a fixed key order and no embedded binaries, built to be both human readable and easy to diff and merge.
- **The format is a standalone spec** ([docs/file-format.md](docs/file-format.md)). A third party can read or write it without this codebase.
- **Deterministic generation of renders.** Any `.chd` file can reproduce the identical SVG (or PNG) with an auto-generated legend, from the app or with `chd export` in CI, saving you from bundling expensive blobs.

### Drill-down diagrams and hidden context
- **Linked diagrams.** A node can link to another `.chd`, and Ctrl/Cmd+Shift-click opens it. Links only point downward, so any diagram in a tree opens as its own root.
- **Per-node notes** in Markdown, shown in a side panel or in windows of their own. A note can link to an element, a connection or a visibility set, so reading it leads you around the diagram.
- **Reference images** pinned to a node, shown in floating zoomable windows.
- **Search** with a small query language (`tag:env=prod`, `has:notes`, `-has:notes` for what lacks notes, and more), optionally drilling into linked diagrams, with an isolate mode that dims everything else.

### Tags, highlights and views
- **A unified tag system** with free tags and diagram-defined *required* tags that have allowed values.
- **Highlights and a legend.** Colour elements by tag value, group them, and keep several perspectives but a click away.
- **Visibility sets.** Put elements in named sets and tick a set to show or hide everything in it, so one diagram can hold how things are today and how they could be, one at a time ([ADR 0194](docs/decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md)).
- **Stories and a presenter view.** A story is an ordered list of steps over the sets (*what we have today*, *how it is connected*, *the fix*). Present it full window with the arrow keys (F5), fading elements in and out; a diagram can hold several stories. Try the [tutorial](examples/tutorial/tutorial.chd), which is itself a story ([ADR 0194](docs/decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md)).
- **A security matrix view,** a threat/risk matrix over your entities whose scores roll up through linked diagrams.
- **Diagnostics** that flag problems such as missing files or an empty legend, plus a **layer panel** and a **minimap** for big diagrams.

### Flows and swim lanes
- **Behaviour elements for what happens in a flow.** Sixteen kinds in four families: **steps** (a plain step, or one done by a person, done automatically, expanding into a sub-flow, or repeated), **decisions** (a decision, an inclusive choice), **parallel paths** (run in parallel, wait for all, wait for first) and **events** (a start, an end, and a timer, a message, a human action or a plain event in the middle). An end says how it finished (success, with warnings, failed, aborted) and whether it stops only its own path or the whole flow. Each has its own shape and colour, and the legend explains the kinds a diagram uses. Things and concepts stay entities; a behaviour is deliberately context-light, with only a label, a shape, and one link to a deeper diagram, but no notes or tags ([ADR 0080](docs/decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md)). Inspired by BPMN, and not limited to it; the app is not BPMN-compliant, but searches still finds the elements by BPMN terms if desired (`gateway`, `user task`).
- **A swim lane is a container,** with its label on the top, left, right or bottom, reading along the side it is on, and the behaviours inside it as its children. A small shape's label goes below, above, left or right, or anywhere, tied to the shape by a dotted line.
- **See the hand-offs.** **View → Display → Mark crossings** puts a gate where an edge crosses the border of a container, and holding Ctrl (Cmd) over the edge says which lanes it goes between.
- Examples: [`immich-upload-flow.chd`](examples/immich-upload-flow/immich-upload-flow.chd) (a flow in four lanes with steps that link down), [`grayjay-plugin-flow.chd`](examples/grayjay-plugin-flow/grayjay-plugin-flow.chd) and the [features sheet](examples/features/features.chd) (all 16 kinds, each named, and every way an end can finish).

### Elements, connections and styling
- Entities, nestable **containers**, rotatable **text**, and freeform **curved lines**.
- Icon packs you install from folders of SVG files (a cloud vendor's, your company's), in up to four corner slots per entity. About 5,000 [Tabler](https://tabler.io/icons) outline icons (MIT) come with the app and are offered as a pack on the first start. Vendor packs like AWS/Azure/GCP are not bundled: you install them from your own files.
- **Configurable edges.** Straight, step, smooth and curved routing, manual bend points, direction sets, and multi-connection wiring. Drop an edge on the dashed target in the middle of an element and it **changes to auto mode**, where the connection point is dynamically updated as things move around following set rules. Further, connection points slide a little to straighten almost-straight edges. Hold Alt and drag a label to slide it along its edge. An edge that would have to cross others can carry a **portal**: it stops at one numbered mark and carries on at another, and is still one whole edge (see the portals on the [features sheet](examples/features/features.chd)). New edges can follow a line of the diagram's own legend, so an edge is "Data flow" from the moment it is drawn, not "a dashed arrow". 
- A full **style panel**, named style palettes you can share, alignment guides, snapping, align/distribute, and multi-select resize. It even has profiles to match the branding of your company or your clients.

### And more
- Legend
- Edge direction sets
- Per-element lock
- Format painter
- Alt+drag duplicate and bulk create (right click on an entity or container), including from a table pasted from a spreadsheet: one element per row, with its notes and tags from the columns
- Save As that asks what to copy (notes, images, linked diagrams) into a folder named after the new diagram
- A highlight can have no colour, to leave an element out (a system boundary, say)
- Help → Glossary explains the terms the app uses
- Help → Debug log lists what went wrong since the app started, with what to do about it, kept in memory only
- Isolate mode
- Peek card (hold ctrl on hover)
- Required tags you push down to the diagrams a diagram links to, and pull back up
- Paste with retargeted paths
- External change detection and change visualiser
- File-version warning
- Recent diagrams, with starred ones that stay in the list, and shortcuts help
- SVG/PNG export from the File menu, and `chd export` to produce the same SVG from a terminal or CI job
- Export to draw.io (diagrams.net) files, from the File menu or `chd export --format drawio`
- Architecture checks: a diagram can be checked against the rules of a diagram metamodel (hexagonal and data-flow diagrams ship with the app, and you can write your own metamodels), from Diagnostics or with `chd check` in CI
- Review what changed between two versions of a diagram, e.g. after an AI assistant edited it: a compare window draws the later version with added, removed, link-or-note-changed, modified and restyled (colour, line, marker, animation or icon) elements coloured and everything else dimmed. You also get a list of changes to step through and a per-change revert (View → Changes → Compare with git revision…, or **Review changes** when the file changes on disk); `chd diff` prints the same review for a terminal or CI, and `chd diff --format html`, `svg` or `png` draws it as a page or a picture for someone without the app
- The `chd` command line tool (`spec`, `validate`, `hash`, `export`, `check`, `diff`, `edit`, `ask`, `mcp`; see the [reference](docs/cli-reference.md)), on Windows and Linux; it is not available on macOS

## Installation

Get the files from the [releases page](https://github.com/NoobsDeSroobs/context-heavy-diagrams/releases). The builds are not signed yet, so your system may warn you before it runs one. If a release has no file for your system, take an earlier release or build from source below, and please [report any problem](https://github.com/NoobsDeSroobs/context-heavy-diagrams/issues).

In the file names and commands below, replace `<version>` with the version you download, such as `0.24.0`.

### Windows

1. Download `context-heavy-diagrams-<version>-setup.exe` and `SHA256SUMS`.
2. Check the download: run `Get-FileHash context-heavy-diagrams-<version>-setup.exe` in PowerShell and compare the result with `SHA256SUMS`.
3. Run the installer. Windows shows "Windows protected your PC": choose **More info**, then **Run anyway**.
4. In the setup wizard, choose whether to open `.chd` files with the app, whether to enable AI features, whether to add the `chd` command to your `PATH`, and whether to create a desktop shortcut. It does not ask where to install: the app goes under `%LOCALAPPDATA%\Programs`. Over an earlier version it keeps your choices, with **Change setup options** if you want to change them; to go back to an older version, uninstall first.
5. Start the app from the Start menu.
6. On its first start the app asks whether to install the default icon pack.

Uninstalling keeps your app data, unless you tick **Also delete all app data**. On any system you can also choose **Help → Remove all app data…** before you uninstall.

### Linux

The deb is for Ubuntu, Debian and their relatives:

1. Download `context-heavy-diagrams_<version>_amd64.deb` and `SHA256SUMS-linux`.
2. In the folder you downloaded them to, check the download: `sha256sum -c SHA256SUMS-linux --ignore-missing`.
3. Install it: `sudo apt install ./context-heavy-diagrams_<version>_amd64.deb`. It does not ask where to install: the app goes to `/opt/Context-Heavy Diagrams`.
4. Start the app from the application menu. `.chd` files also open with it.
5. On its first start the app asks whether to show the AI menu, whether to add the `chd` command to your `PATH`, and whether to install the default icon pack. After a yes to `chd`, log out and in again before using it, unless the app says a new terminal is enough.

The AppImage is for other distributions. It registers no file type and cannot add the `chd` command. On Ubuntu 24.04 and later, prefer the deb: the system makes the AppImage start without Chromium's sandbox.

1. Download `context-heavy-diagrams-<version>.AppImage` and `SHA256SUMS-linux`.
2. In the folder you downloaded them to, check the download: `sha256sum -c SHA256SUMS-linux --ignore-missing`.
3. Make it executable: `chmod +x context-heavy-diagrams-<version>.AppImage`.
4. Run it: `./context-heavy-diagrams-<version>.AppImage`. A recent Ubuntu may first need `libfuse2`.
5. On its first start the app asks whether to show the AI menu, and whether to install the default icon pack.

### macOS

**From now on, we cannot guarantee that a release has a macOS build. GitHub's macOS build machines are a recurring problem. If the release you want has no DMG, you have to [build it yourself](#build-the-macos-app-yourself).**

The `chd` command is not available on macOS. One DMG covers Apple Silicon and Intel.

1. Download `context-heavy-diagrams-<version>.dmg` and `SHA256SUMS-macos`.
2. In the folder you downloaded them to, check the download: `shasum -a 256 -c SHA256SUMS-macos`.
3. Open the DMG and drag the app to Applications.
4. Open the app. macOS says it cannot verify it: right-click the app and choose **Open**, or allow it under System Settings, Privacy & Security, **Open Anyway**.
5. On its first start the app asks whether to show the AI menu, and whether to install the default icon pack.

#### Build the macOS app yourself

1. Install [Node.js](https://nodejs.org/) 24 and the Xcode command line tools (`xcode-select --install`), which include git.
2. Get the source: `git clone https://github.com/NoobsDeSroobs/context-heavy-diagrams.git`, then `cd context-heavy-diagrams`.
3. Pick the release: `git checkout v<version>`.
4. Install the dependencies: `npm ci`.
5. Build: `npm run build:mac`.
6. Open `dist/context-heavy-diagrams-<version>.dmg` and drag the app to Applications.
7. Start the app, and answer the questions on its first start.

### How far the builds have been tried

- **Windows and linux:** the app is built and tried by the maintainer on Windows and Ubuntu.
- **macOS:** the app has been installed and tried on a Mac by a few users.

## Try it

You need [Node.js](https://nodejs.org/) (a recent LTS or current release, developed on Node 24) and git. There is no database, no external service and no native compile step.

```bash
git clone https://github.com/NoobsDeSroobs/context-heavy-diagrams.git
cd context-heavy-diagrams
npm install
npm run dev
```

Then open a file from [`examples/`](examples/README.md) with **File → Open**, or drop it onto the window. (Double-clicking a `.chd` in your file manager only works with an installed build: the Windows installer offers to associate the file type, and the Linux deb and the macOS app register it. A dev run from source never registers it.) `hello-world/hello-world.chd` is the smallest example, the [tutorial](examples/tutorial/tutorial.chd) is a guide you follow while you draw, and the [getting-started guide](docs/getting-started.md) walks through drawing your first diagram. The Immich diagrams are a C4 drill-down from context to components, and `examples/synthetic-cases/` has a customer journey, a motivation view and a Power BI star schema.

Other scripts: `npm test`, `npm run typecheck`, `npm run lint`, and `npm run test:e2e`, which starts the built app and drives it (run `npm run build` first). To build an installer for your own machine run `npm run build:win`, `build:mac` or `build:linux` (see [packaging](docs/architecture/packaging.md)). In VS Code, the **Debug All** launch configuration attaches to both the main and renderer processes.

## Working with AI assistants

**Make sure you toggle the AI features on (during installation on Windows, when the app asks on its first start on Linux and macOS, or in Preferences) if you want to use the AI native features!**

An **AI** menu helps an assistant (Claude or another) read and write your diagrams safely: copy-paste instructions for a plain chat, a skill and `AGENTS.md` for agents working in a folder, a `chd` command-line tool to validate files, and an MCP server that an app such as Claude Desktop, Claude Code or Cursor can use to read, check and create diagrams in one folder. Everything runs locally and writes are guarded by a stale-edit check, but **whatever an assistant reads is sent to its provider**. Details are in [docs/architecture/ai-integration.md](docs/architecture/ai-integration.md). If you want a model to check at release time that your diagrams are still true, [one trial of that](docs/experiments/ai-check-of-diagrams.md) says what to expect and what it costs. The Windows installer asks whether to enable the menu; either way you can switch it on or off at any time in Preferences, and it is on by default in a build from source.

### Draft with an assistant, then review

Treat what an assistant produces as a draft. Give it the material and ask for a diagram, for example:

> Read `docs/payments-overview.md` and `docs/integrations.md` and draw the systems and how they connect as a diagram in `payments.chd`. Tag each system with its owning team, add a note to every system with what the text says about it, and tell me what you were unsure of.

The Claude Desktop extension reads any file in its folder except executables, installers, archives, disk images, video and audio: text comes over as text, pictures as images, and other files such as PDFs and spreadsheets as attachments. What Claude can make of an attachment depends on the client, so check the result, and convert a source it cannot use first. An agent in a folder reads whatever its own tools can. An assistant can also build a diagram step by step, by doing what a person does (add an entity, connect two, add a note or a link to a child diagram) and getting an answer after each step, through the extension's `edit_diagram` tool or `chd edit` on the command line. That includes flows: it can add behaviours of any kind, put them in lanes, move their labels and read back which edges hand over between lanes. It can also make visibility sets and write stories over them. It decides where everything goes, but each answer lists the layout problems it caused (an edge across an element, a label that does not fit, edges that cross) and it can route edges around elements. While the AI can do much of the work for you, expect some tidying up and tweaking. Then review the result instead of trusting it: the compare window (View → Changes → Compare with git revision…, or **Review changes** when the open file changes on disk) colours what was added, removed and modified, and `chd diff` prints the same review in a terminal or CI.

### Why the layout is manual

You place the elements, and the file keeps the positions stable, so a small edit stays a small diff in git and the arrangement you chose does not shift under you. A diagram an assistant generates will usually need a person to tidy the layout. There is no automatic layout feature yet; see [the comparison](docs/comparison.md#where-this-tool-is-behind).

### For regulated settings

- Offline, enforced: a test fails if a network API appears in the source ([ADR 0113](docs/decisions/0113-enforced-offline-behaviour.md)).
- The file format is a standalone specification ([docs/file-format.md](docs/file-format.md)), so there is no lock-in.
- `chd diff` and `chd check` run in CI, and the compare window lets you reviews a change before it is committed.
- Architecture checks ship for hexagonal and data-flow diagrams; other styles need a metamodel of your own.
- GPL-3.0-or-later, with third-party licences listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).

## Documentation

- [`docs/getting-started.md`](docs/getting-started.md): a ten-minute tour of the app.
- [`docs/file-format.md`](docs/file-format.md): the `.chd` format specification.
- [`docs/icon-packs.md`](docs/icon-packs.md): the format of an installed icon pack.
- [`docs/cli-reference.md`](docs/cli-reference.md): the `chd` command line, with options, exit codes and examples.
- [`docs/architecture/`](docs/architecture/overview.md): purpose, design principles, components, packaging.
- [`docs/decisions/`](docs/decisions/): one short record per significant design decision, covering what was decided, why, and what else was considered.
- [`docs/planning/`](docs/planning/README.md): the backlog, as epics with task checklists. [`docs/known-issues.md`](docs/known-issues.md) lists real bugs found along the way.
- [`docs/project-brief.md`](docs/project-brief.md): the original requirements.

## Project status

This is the open-source release of a project that was developed privately until now. The decision records and epics in `docs/` are the real history of how it got here, and they are published as they were written, on purpose, so the backlog is candid. The `.chd` format is at version 1 and changes are additive. Each file records the app version that last saved it, and the app warns when it opens a file saved by a newer version ([ADR 0118](docs/decisions/0118-saved-with-version-marker.md)).

## AI-assisted development

A large share of the code, especially the user interface, was written by an AI assistant working under the author's direction. Code the author writes by hand also goes through an AI review pass to check for potential issues. In either case the author sets the requirements, makes and records the design decisions, and tests the result. The [decision records](docs/decisions/) show the reasoning behind those choices. If you contribute, AI-assisted contributions are fine, but you are responsible for understanding and testing what you submit.

## Contributing

This is a personal tool, built for the author's own use: forks are welcome, and suggestions are welcome, but the author alone decides what goes in and how it works. A good argument can change that decision. See [CONTRIBUTING.md](CONTRIBUTING.md), including the terms under which contributions are given, and please open an issue before writing code. Bug reports and feedback are very welcome, under the [code of conduct](CODE_OF_CONDUCT.md). Security problems go to [SECURITY.md](SECURITY.md), not a public issue.

## License

Copyright © 2026 Magnus Elden. Licensed under [GPL-3.0-or-later](LICENSE). You may use, modify and redistribute it, including commercially, as long as derivative works you distribute are released under the same license with source. Third-party components and their licenses are listed in [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md).
