# Building an installer

How to produce a real, double-click-installable build of this app, for each platform this project actually targets. This covers **Phase 1 only**: an unsigned installer, good enough to hand directly to a non-technical person. Phase 2 (code signing, a real distribution channel, auto-update) isn't built yet, and this doc will grow to cover it once that happens.

**Platforms**: this project's own required target is Linux + Windows (see [docs/project-brief.md](../project-brief.md)). Mac is covered here too: plenty of real users are on one.

## Prerequisites

Only needed on the machine doing the *build* — whoever receives the finished installer needs nothing but their own OS:
- Node.js/npm installed, this repo cloned, `npm install` already run (the normal dev setup).
- **Build on the OS you're targeting.** `electron-builder` can cross-build in some directions with extra tooling (Docker, Wine), but nothing like that is set up in this project — a Windows build needs a Windows machine, a Linux build needs an actual Linux machine (or WSL/Docker on Windows, neither of which is currently set up on this project's own dev machine — see the Linux section below), and a Mac build needs an actual Mac — `electron-builder` doesn't cross-build macOS targets from anything else at all.

## Building a new version

1. **Bump the version** in `package.json`'s `"version"` field (semver —). Patch for a fix, minor for a new feature. **Stay below `1.0.0`** — that ADR reserves `1.0.0` for when the tool is feature-complete to the author's vision (see its 2026-10-16 addendum), which is independent of any installer or of the open-source release.
2. Run the platform-specific script below.
3. All three scripts run `npm run build` first (typecheck + `electron-vite build`), then `electron-builder` for that platform — no manual steps in between. (`build:mac`/`build:linux` originally skipped the typecheck step, unlike `build:win` — fixed for consistency alongside writing this doc, since a build silently shipping with type errors on two platforms but not the third was clearly an oversight, not a deliberate difference.)

## What goes into the app

`files` in `electron-builder.yml` lists it: the build output (`out/main`, `out/preload`, `out/renderer`), `resources/` and `package.json`. `electron-builder` adds the runtime dependencies itself. Nothing else in the project folder is packed, so something the app starts reading at run time has to be added to the list. It only shows in a packaged app, not under `npm run dev`.

## Releases built by CI

Pushing a tag `vMAJOR.MINOR.PATCH` on a commit that is on `master` runs `.github/workflows/release.yml` ([ADR 0139](../decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md)): it checks that the tag matches the `package.json` version, runs lint and the tests, builds the Windows installer, tests its NSIS pieces (`scripts/installer*.test.mjs`, which are skipped where that compiler is missing), installs it silently and runs `chd --version` (`scripts/smoke-installer.mjs`, [ADR 0139](../decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md); `.github/workflows/installer.yml` runs the same checks on demand only, so run it from the Actions tab before tagging if the installer changed), writes `SHA256SUMS`, and creates a GitHub Release with the changelog section as notes (a pre-release below 1.0.0). Before tagging, the version bump and the `CHANGELOG.md` entry must be on `master`. The workflow can be re-run for an existing tag from the Actions tab. The Windows installer is unsigned. Once the Windows release is published, two more jobs add a Linux AppImage and deb and a macOS universal DMG to it, with no test status in the asset names (the release notes say how far they have been tried) ([ADR 0139](../decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md)); `scripts/smoke-packaged.mjs` is their check, and a failure there never blocks the Windows release. The macOS app is ad-hoc signed and not notarised. To try all three builds without publishing, run the Installer workflow by hand from the Actions tab.

## Windows

```bash
npm run build:win
```

Produces `dist/context-heavy-diagrams-<version>-setup.exe` — a self-contained NSIS installer (the Electron runtime, the app, everything needed is bundled inside it). It was a one-click installer until; it is now a short per-user wizard with a setup-options page (see [File association and installer options](#file-association-and-installer-options)). Built and live-tested on Windows (2026-10-15): the wizard, the options page, the association and the first-run AI seeding were confirmed working. The earlier one-click build was verified working on 2026-08-23.

**What to actually send**: just that one `.exe` file. Nothing else needs to travel with it.

`dist/` also contains a few other files `electron-builder` produces alongside it — worth knowing what they're for so it's clear none of them are required:
- `*.exe.blockmap` — block-level checksums that an auto-updater would use to compute delta updates. This app has no auto-update (the `electron-updater` dependency and the `publish` block were removed, see [ADR 0113](../decisions/0113-enforced-offline-behaviour.md)), so this file does nothing. Harmless to ignore or delete.
- `latest.yml` — an update-feed manifest, same purpose as the blockmap above; also unused. Both may stop being generated now that there is no `publish` configuration.
- `builder-debug.yml` — `electron-builder`'s own build diagnostics. Not part of the app at all.
- `win-unpacked/` — the raw unpacked app directory the installer was built from. A parallel, portable alternative to installing (`win-unpacked/context-heavy-diagrams.exe` runs directly, no install) — not needed if you're sending the installer.

**What the recipient needs to do**: the installer is unsigned (real code signing is a Phase 2 concern), so Windows SmartScreen will flag it on first run. Pass this along with the file:

1. Double-click the installer.
2. Windows shows a blue **"Windows protected your PC"** screen.
3. Click the small **"More info"** link.
4. Click **"Run anyway"**.
5. A short wizard follows: pick "just for me" (the default; no admin/UAC prompt), then the setup-options page (below), then it installs and adds a Start menu entry.

### File association and installer options

The Windows wizard has one options page with four checkboxes (`build/installer.nsh`). On a new install the first two below are ticked; the ones that add `chd` to the PATH (see [the launcher](#the-chd-command-line-launcher)) and a desktop shortcut are not:

- **Open .chd diagram files with this app.** Writes the per-user `.chd` association (ProgID `ContextHeavyDiagrams.Diagram`, under `HKCUSoftwareClasses`). Untick it if another program, for example a MAME/RetroArch emulator, should keep `.chd`. The installer remembers the previous owner and the uninstaller hands it back; it only removes the `.chd` default if it still points at us.
- **Enable AI features.** The checkbox carries a warning that anything shared with an AI assistant, diagram contents included, may leave the computer. Writes `install-options.json` next to the exe; on the very first run the app turns it into the initial `aiFeaturesEnabled` preference (`seedPreferencesFromInstallOptions`). Never re-applied once a settings file exists, so an update or reinstall never undoes a later change in Preferences.

Things to expect:
- **Windows decides the default app, not the installer.** Even with the box ticked, the first double-click may show an "open with" chooser; picking "Always" there is what makes it stick. This is Windows' user-choice protection, not a bug.
- An **update** (`--updated`) asks nothing and changes nothing.

#### Over an installed version

The installer reads the installed version from its uninstall entry.

| Installed | What the wizard does |
|---|---|
| Older | Says it upgrades from that version. Asks for options newer than it, and offers **Change setup options** |
| Same | The same page, worded as a reinstall |
| Newer | Says to uninstall first, then stops (silently: exit code 2) |

On the options page the boxes show what is set up now, and only a changed box changes anything, so unticking one removes it. The AI box is not there, since the preference is seeded only once. A silent install keeps everything. Installers before 0.24.0 do not check versions, so an old one still installs over a newer app. An option added later needs a `CHD_..._SINCE` version in `installer.nsh` to be asked for on an upgrade.

#### Uninstalling

The uninstaller keeps the app data unless **Also delete all app data** is ticked (unticked by default, and a silent uninstall keeps it). It then removes the whole of `%APPDATA%\context-heavy-diagrams`, icon packs, metamodels and recovery copies included, for the person running the uninstaller only. It uses `cmd`'s `rmdir`, not NSIS's `RMDir /r`, which follows junctions (`build/removeFolder.nsh`).

The whole data folder is removed from inside the app, on every system, with **Help → Remove all app data…**. The app removes the Linux `chd` link if it made it, closes, and a helper process deletes the folder once it has gone (`src/main/removeData`). A folder moved with `--user-data-dir` is never removed.
- The association is deliberately *not* done through electron-builder's `fileAssociations` on Windows, because that registers unconditionally. `fileAssociations` is only set on the `mac` and `linux` sections.
- The app runs as **one instance**: double-clicking a second `.chd` while it is open opens another window in the same process (a development run skips this).
- The document icon is the app icon for now.

### The icon

The app icon comes from one SVG master, `build/icon.svg`. `npm run icons` regenerates `build/icon.png`, `build/icon.ico`, `build/icon.icns`, `build/icons/` and `resources/icon.png` from it; do not edit those by hand. electron-builder picks them up by name, so no config is needed. `build/icons/` is for Linux, which needs one file per size up to 512 px.
## Linux

```bash
npm run build:linux
```

Configured to produce three target formats (`electron-builder.yml`'s `linux.target`): **AppImage**, **deb**, and **snap**. Releases carry the AppImage and the deb, built by CI, and the deb has been built and installed on Ubuntu. The snap is **not yet built or verified**. None of them can be built on Windows alone.

Output:
- `dist/context-heavy-diagrams-<version>.AppImage` — a single self-contained executable, no installation step; the recipient marks it executable (`chmod +x`) and runs it directly. Closest Linux equivalent to the Windows installer's simplicity.
- `dist/context-heavy-diagrams-<version>.deb` — a Debian package (Ubuntu/Debian and derivatives), installed via `dpkg -i` or a graphical package installer.
- A `snap` package, installed via `snap install --dangerous <file>.snap` since it won't be signed/published to the Snap Store in Phase 1.

**First-start questions** (`src/main/firstStart/`): a Linux package installs system-wide and has no options page, so the app asks each person instead, in a line across the first window like the icon pack question. Linux and macOS are asked whether to show the AI menu, which on a new install is off until answered (an updated install keeps its setting until then). Linux is also asked whether to link `chd` from `~/.local/bin`, when the install has a launcher that stays in place (not the AppImage) and nothing has that name. Each answer leaves an empty `asked-ai` or `asked-chd` file in the app's preferences folder; delete it to be asked again. Removing the package leaves the link behind.

**Chromium's sandbox** ([ADR 0112](../decisions/0112-electron-hardening-sandbox-and-navigation.md)): `appImage.executableArgs` is empty so the AppImage's menu entry does not pass `--no-sandbox`. Its start script still adds it where unprivileged user namespaces are blocked, which Ubuntu 24.04 and later do by default. The deb installs an AppArmor profile that allows them.

**File association**: `linux.fileAssociations` makes the deb ship the `application/vnd.context-heavy-diagram+json` MIME type and list it in the desktop entry; on Ubuntu the app then opens `.chd` files. `build/linux/mime.xml`, installed by the deb beside it, gives those files the app's icon in place of the generic document icon, and tells them by content from MAME disk images, which claim `*.chd` too. An AppImage cannot register an association on its own (a tool such as AppImageLauncher can).

**What to actually send**: whichever single file matches the recipient's format of choice (AppImage is the safest default — it doesn't care which distro they're on). Same principle as Windows: these are meant to be self-contained; don't assume that's confirmed until a real build has actually been run and checked.

`linux.maintainer` in `electron-builder.yml` is `Magnus Elden <…@users.noreply.github.com>` (Debian packaging wants the `Name <email>` form), using the GitHub no-reply address that is already public in the commit history.

## The Claude Desktop extension

`npm run build:extension` (run by `npm run build`, so by every platform build) produces `resources/extension/context-heavy-diagrams.mcpb` — a git-ignored build artifact that ships unpacked next to the other resources ([ADR 0110](../decisions/0110-claude-desktop-extension.md)). It bundles `extension/server.mjs` with esbuild (the MCP SDK and the skill's spec text inlined, one file, no `node_modules`), writes `extension/manifest.json` with the app's version, validates it with the official `mcpb` CLI and packs it. The `mcpb` and esbuild packages and the MCP SDK are development dependencies only.

The same build leaves the server bundle unpacked as `resources/extension/server.mjs`, which `chd mcp <folder>` runs for any MCP client. The AI menu's **Install the MCP server for → Claude Desktop…** (Windows and macOS) shows a short explanation, then asks the OS to open the `.mcpb`; Claude Desktop shows its own install prompt, asks for the diagram folder and offers the two switches (write and update, delete), both off. **Other apps: copy server settings…** opens one dialog (`McpSettingsDialog`) with the folder, the two switches and Copy MCP config, and puts the settings on the clipboard: the app's executable run as plain Node (`ELECTRON_RUN_AS_NODE`) with `chd.mjs mcp <folder>`, which works on Linux too; from an AppImage it says it cannot, because the mount path changes on every start.

**Testing it**: `npm test` starts the real server over stdio, from source, from the esbuild bundle and through `chd mcp`, with the MCP SDK's client. Manual check with Claude Desktop (done on Windows 2026-10-16: it installs and the tools work; Claude has also been tested on macOS): use the menu item, pick a folder, confirm the tools appear, ask for a diagram, and try an update with the option on and off.

## The `chd` command-line launcher

Windows and Linux builds also carry a small `chd` launcher next to the app executable (`chd.cmd` on Windows, `chd` on Linux; `electron-builder.yml` `extraFiles`, sources in `build/launchers/`). It runs the app's own exe as plain Node (`ELECTRON_RUN_AS_NODE`) on `resources/cli/chd.mjs` — no second binary. `chd export` lives in its own bundle, `resources/cli/export.mjs`, built from `src/cli/exportCommand.ts` by `npm run build:cli` (part of `npm run build`, git-ignored, [ADR 0124](../decisions/0124-svg-export-from-a-shared-pure-renderer.md)); it reads the built-in icons from the bundled Tabler package, the same files the app installs as its Tabler icon pack ([ADR 0188](../decisions/0188-icons-come-from-installed-packs-drawn-as-cleaned-inline-svg.md)). On Windows the installer has a checkbox (unticked by default) that adds `bin\chd.cmd`, a one-line call to the launcher, to the user's PATH ([ADR 0139](../decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md); the PATH code is `build/chdPath.nsh`, tested by `scripts/installerPath.test.mjs`). Otherwise it is **not on PATH**, except on Linux where the person says yes to the app's first-start question; see [ADR 0106](../decisions/0106-chd-command-line-tool.md). The macOS build has no launcher, so `chd` is not available there. To check a build: `dist\win-unpacked\chd.cmd --version` (after `npm run build:unpack`), or on Linux `dist/linux-unpacked/chd --version`.

## Mac

```bash
npm run build:mac
```

Produces a universal (Apple Silicon and Intel), ad-hoc signed DMG at `dist/context-heavy-diagrams-<version>.dmg` (`electron-builder.yml`'s `dmg.artifactName`). CI builds it for each release when GitHub's macOS runners allow it; a release may go without it. Building it needs a Mac.

Worth knowing:

- **Gatekeeper's version of the SmartScreen warning is stricter, and the click-through is different.** An unsigned, unnotarized Mac app (this one, in Phase 1) isn't just flagged with a "run anyway" button — depending on the macOS version, either right-click (not double-click) the app and choose **"Open"** from the context menu, which offers an "Open anyway" confirmation double-click doesn't; or, on newer macOS versions, go to **System Settings → Privacy & Security**, scroll to the security section, and click **"Open Anyway"** there after the first (blocked) launch attempt. Worth testing exactly which flow applies before handing this to anyone, since guessing wrong makes the app look broken rather than just unsigned.
- **No `chd` command.** The macOS build carries no launcher.

One more thing worth fixing before this is taken seriously, not just before it looks polished: `mac.extendInfo` in `electron-builder.yml` requests camera, microphone, Documents, and Downloads access (`NSCameraUsageDescription` etc.) — inherited scaffold defaults from the electron-vite template, not anything this app actually uses. Requesting camera/microphone permissions for a diagramming tool would look suspicious to exactly the non-technical users this whole effort is for, and is broader access than the app needs regardless of how it looks. Trim this down to whatever this app genuinely touches (Documents/Downloads, for opening/saving `.chd` files, is plausible; camera/microphone almost certainly isn't) before a real Mac build ever goes out.

**File association**: `mac.fileAssociations` declares the `.chd` document type, and a Finder double-click reaches the app as an `open-file` event (queued until the app is ready).