# 0197: Icon pack follow-ups

## Status
In progress. What the first version of installable icon packs ([ADR 0188](../../decisions/0188-icons-come-from-installed-packs-drawn-as-cleaned-inline-svg.md)) left for later.

## Goal
Finish the parts of icon packs that were parked when the first version shipped in 0.12.0. The AWS pack that tried the workflow is done.

## Tasks
- [x] An AWS pack from the vendor's download: a script wrote `AWS Architecture` (346 icons) and `AWS Resources` (513), tested on a made-up download and read by the app's own pack reader and icon cleaner without a problem. The script and its search terms were for this test and are not in the repository (they were in `scripts/aws-icon-pack/` earlier in this epic's history); the icons are not either. Installed in the app and tried in a diagram by the maintainer (2026-12-02): both packs work. No example diagram for it, an accepted exception to [ADR 0151](../../decisions/0151-every-visible-feature-has-an-example-diagram.md): the icons are AWS's and cannot ship, and a diagram that uses them shows nothing without the pack installed.
- [x] Per-icon `name`, `terms`, `description` and `deprecated` in `subset.json`, and a search by words (all must match, `-` and `_` read as spaces): read by the pack store, shown in the picker (own name, tooltip, a mark on a deprecated icon), a hint in the diagnostics for a deprecated icon a diagram uses, documented in `docs/icon-packs.md`. Tried by the maintainer on rebuilt AWS packs with names and terms, and on a deprecated icon written by hand (the AWS download deprecates none); an update over an installed pack keeps its metadata files and the manager says when the folder's differ.
- [x] Offer an update when the app's Tabler is newer than the installed one: "Update the pack" under the Tabler pack in the manager (not a banner at start: the set only grows and a release rarely needs it), shown when the app's version is a higher dotted number than the pack's `version`; the update installs over the pack and sets only `version` in its `pack.json`. To do: the maintainer tries it with an older Tabler pack installed (change `version` in its `pack.json` to a lower one).
- [ ] The command-line SVG and draw.io export reads Tabler from the package but leaves out an icon of any other pack. Decided (2026-12-02): it takes `--icon-packs <folder>` (the path is shown in the icon pack manager), and the export must match what the app draws, so the cleaning of an icon is one shared function used by both, run on every read and never at install. The cleaner today is DOMPurify on a browser DOM in the renderer, and the command line has no DOM: how to share it is open. The CLI and tests that open diagrams with built-in icons need the Tabler pack or its bundled copy
- [x] Duplicate ids in an SVG export: each drawing of an icon, on an element or in the legend, now gets the next number in its ids (the marks of the cleaned markup are replaced once per drawing, by a shared function in `src/shared/icons/isolate.ts`); a test exports one icon on three elements and asserts no id repeats

## Notes
Dropped: an example diagram with a small purpose-made pack (the feature sheet shows icons, and the pack's names, terms and deprecation notes live in the pack, not in a diagram); measuring a large diagram with many installed icons before adding an `<img>` fallback for fixed-colour icons; a slow canvas would show itself when the icons are used.

Later ideas, not planned: zip export of a pack, recolouring by the person, the extension and command line listing and writing installed icons, fetching packs from a central repository, a hash to tell two machines' `Misc icons` apart, choosing another pack when adding an icon.
