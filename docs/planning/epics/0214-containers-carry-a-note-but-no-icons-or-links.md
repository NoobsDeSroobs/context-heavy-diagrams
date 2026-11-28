# 0214: Containers carry a note, but no icons or links

## Status
Not Started. Logged 2026-11-28. A breaking change to be done before 0.16.0 is tagged.

## Goal
A container groups; an entity describes. Make that true in the file format and the app: a container can carry a note (shown when hovering its label band) and reference images, and can no longer carry icons or a link.

## What is wrong today
- The format lets a container hold `data.icons` and `data.linkedDiagram`, but the app never exposed either on a container (no menu item, no click). They are a half-supported capability.
- A container's note works only through a script or an assistant, and the peek card opens over the whole body of a large container, which is noisy.

## Tasks
- [ ] Reader drops `data.icons` and `data.linkedDiagram` from a container on load; the writer never writes them; the validator reports them; the edit operations and the skill files refuse them.
- [ ] "Open note" in the container's right-click menu.
- [ ] The container's peek card shows only over the label band, also while presenting (the band needs exempting in the presenter's pointer rules).
- [ ] `docs/file-format.md` and the field reference: a container has tags, a note and reference images only.
- [ ] Help text, skill files (`npm run sync-ai`), tests.
- [ ] Changelog under 0.16.0: Changed (breaking) and File format.

## Notes
- No container in `examples/` or `examples-next/` has an icon or a link, and 13 have a note, so no example breaks.
- Behaviours do not get the same fields; what a step carries is for 0210.
- Whether this earns an ADR ("a container groups, an entity describes") is the maintainer's call.
