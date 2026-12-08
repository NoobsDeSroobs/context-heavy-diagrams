# 0226: Stack the bottom-left panels

## Status
Done, not yet confirmed. Logged 2026-12-08, found while taking screenshots for the website.

## Goal
The Legend, Highlights and Visibility sets panels never overlap. Open together, they stack in the bottom-left corner, bottom to top: Legend, Highlights, Visibility sets.

## What there is today
- Each of the three is `position: fixed` and placed from the rect of its own button (`anchorRect`), so they start from nearly the same spot and cover each other. With Highlights and Legend open, the Legend's list is hidden behind the Highlights panel.
- Each has its own height rule and its own width.
- Each opens with a long paragraph of explanation above its list.

## Design
- One stack container, fixed in the bottom-left corner next to the canvas controls, `flex-direction: column-reverse`. The three panels render inside it in the order above, and lose their own `position: fixed`, `anchorRect` and `left`/`bottom`.
- One width for all three.
- A panel that closes lets the ones above it drop down; none is closed or moved by opening another.
- The stack is limited to the window's height. When the panels together are taller, each gets a share of the height in proportion to its own natural height (its height divided by the total of the open ones), and scrolls inside its own body. That is what a flex column does with its default shrink, so it needs no code of its own. In a small window the person closes the panels they do not need.
- The explanation paragraph of each panel is a short line with the rest behind a "Read more" that expands it in place.

## Tasks
- [x] Build the stack container and move the three panels into it; remove the per-panel anchor placement; one shared width.
- [x] Hint text: a short line and a "Read more" expander in each panel.
- [x] Tests: the panels' order, none overlapping, closing one moves the others down, the expander.
- [x] Check in the app with all three open, in a tall and a short window, in both themes.
- [x] Changelog entry.
