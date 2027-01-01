# 0252: One answer to "what have I changed?"

## Status

Built, awaiting merge.

## Goal

The app gives one answer, from the one comparison engine ([ADR 0132](../../decisions/0132-one-comparison-engine-for-the-app-and-chd.md)). Today the changes panel and the close prompt see only elements and edges, and can say nothing changed when something did. [Finding 3](../0249-findings.md) of the architecture review.

## Tasks

- [x] Drop the side panel. The menu item "Changes since last save" stays and opens the compare window, the saved file as the base and the working version as the later one
- [x] The close prompt uses `shared/compare`
- [x] "Review changes on disk" leaves the menu; the button on the banner for a file changed outside stays
- [x] Delete the old comparison
- [x] Changelog, and the documents and examples that name the panel

## Notes

- An element only moved, resized or restyled is counted, not listed, so it cannot be put back on its own from here. The old panel could.
- The side panels epic in [fixes](../fixes.md) touches the same panels; doing this first leaves one fewer.
