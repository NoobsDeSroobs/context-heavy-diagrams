# 0197: Icon pack follow-ups

## Status
Not Started. What the first version of installable icon packs ([ADR 0188](../../decisions/0188-icons-come-from-installed-packs-drawn-as-cleaned-inline-svg.md)) left for later.

## Goal
Finish the parts of icon packs that were parked when the first version shipped in 0.12.0. Create an AWS installable pack based on official AWS icons.

## Tasks
- [x] An AWS pack from the vendor's download: a script wrote `AWS Architecture` (346 icons) and `AWS Resources` (513), tested on a made-up download and read by the app's own pack reader and icon cleaner without a problem. The script and its search terms were for this test and are not in the repository (they were in `scripts/aws-icon-pack/` earlier in this epic's history); the icons are not either. Installed in the app and tried in a diagram by the maintainer (2026-12-02): both packs work. No example diagram for it, an accepted exception to [ADR 0151](../../decisions/0151-every-visible-feature-has-an-example-diagram.md): the icons are AWS's and cannot ship, and a diagram that uses them shows nothing without the pack installed.
- [x] Per-icon `name`, `terms`, `description` and `deprecated` in `subset.json`, and a search by words (all must match, `-` and `_` read as spaces): read by the pack store, shown in the picker (own name, tooltip, a mark on a deprecated icon), a hint in the diagnostics for a deprecated icon a diagram uses, documented in `docs/icon-packs.md`. Tried by the maintainer on rebuilt AWS packs with names and terms, and on a deprecated icon written by hand (the AWS download deprecates none); an update over an installed pack keeps its metadata files and the manager says when the folder's differ.
- [ ] Example diagram using a small pack made for the purpose ([ADR 0151](../../decisions/0151-every-visible-feature-has-an-example-diagram.md)), and `examples/README.md` naming it
- [ ] Offer an update when the app's Tabler is newer than the installed one
- [ ] Slow canvases: measure a large diagram with many installed icons before adding the `<img>` fallback for fixed-colour icons
- [ ] The command-line SVG and draw.io export reads Tabler from the package but leaves out an icon of any other pack: decide whether it finds the app's packs folder, takes a `--icon-packs` folder, or stays as it is. The CLI and tests that open diagrams with built-in icons need the Tabler pack or its bundled copy
- [ ] Duplicate ids in an SVG export: one icon on several elements repeats its ids (a gradient, a clip path) in the file; the copies are identical so it draws right, but the file is not strictly valid. Isolate per use if a viewer objects

## Notes
Later ideas, not planned: zip export of a pack, recolouring by the person, the extension and command line listing and writing installed icons, fetching packs from a central repository, a hash to tell two machines' `Misc icons` apart, choosing another pack when adding an icon.
