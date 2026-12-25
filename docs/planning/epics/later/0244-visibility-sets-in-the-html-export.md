# 0244: Visibility sets in the HTML export

## Status
Parked, logged 2026-12-25. Not started, and a maybe: it is not decided that it is wanted.

## Goal
A reader of the exported HTML page shows and hides visibility sets as in the app, so a diagram that filters with sets can be filtered without the app.

## Why
The page switches highlights but has no visibility sets. The app's HTML export leaves out what is hidden when it is made, and `chd export` draws everything. The capability map (`docs/architecture/capabilities.chd`) filters by surface with sets, so its page cannot be filtered.

## Tasks
- [ ] Decide whether it is wanted
- [ ] A list of the sets in the page, ticked as the diagram opens, hiding by the same rule as the app (an element is visible while any of its sets is shown)

## Notes
- What is hidden when the page is made is left out, as now (maintainer, 2026-12-25): what you see at export time is what you get, and highlights that are on then are on in the page.
- Stories are not part of this.
