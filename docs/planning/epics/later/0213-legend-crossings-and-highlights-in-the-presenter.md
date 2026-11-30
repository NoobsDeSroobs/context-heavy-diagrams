# 0213: The legend, crossings and highlights in the presenter

## Status
Not Started, parked: nice to have, not needed for the examples. Logged 2026-11-28.

## Goal
Let the person telling a story show the legend and switch on Mark crossings and a highlight while presenting, so a story about a diagram that is read by colour or by line style can show what the colours and lines mean.

## What is wrong today
Found presenting the Immich diagrams. The presenter takes the window over and shows none of the display aids: no legend, and no way to switch on Mark crossings or a highlight, so a story can only be told with whatever was on before F5. The legend is the part that is missing most, since the diagram's line styles and colours are unexplained on screen.

## To decide
- **By hand or by the story.** The presenter's bar or keys could toggle each aid while presenting (session state, nothing saved), or a story action could switch them per step (for example "highlight by language" at step 3), which is a file-format addition and makes the story self-contained. Possibly both.
- Which aids: the legend, Mark crossings and the highlights (which key, which value) are the ones named; Animate edges is already global.
- How the presenter's rule that nothing but reading is allowed ([ADR 0194](../../../decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md)) reads for a toggle: it changes what is shown, not the diagram, so it fits, but the bar stays out of sight until the mouse moves.

## Tasks
- [ ] Decide the two questions above with the maintainer.
- [ ] Build it, with tests, and the file-format spec, the edit operations, the skill files and the CLI and extension if the story gets actions.
- [ ] An example that uses it (the tutorial, once it exists), and the changelog.

## Notes
Related to the view-only mode ([0192](../0192-view-only-mode.md)), which keeps these same aids working in a locked editor rather than in a presentation.
