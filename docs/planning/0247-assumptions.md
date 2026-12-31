# Undo store: assumptions to review

Working note for [epic 0247](epics/0247-rethink-undo-and-redo.md). Only what has not been confirmed yet; delete once reviewed.

## Showing what undo did

- **What counts as seen:** label, style, icons, rotation, dragged points, behaviour kind, label place, lock, size and place. A change to anything else on an element or connection (note, link, tags, references, sets, connection points) flashes it, also when a highlight happens to show the tag.
- **Off screen:** if nothing the step touched is on screen, the view moves there at the same zoom, also for what only moved, came or went.
- **A flashed connection** glows along its line.
- **A setting of the diagram** with no element to flash (legend, highlights, stories, diagram tags and the like) is named beside the toolbar for four seconds: "Undo changed the legend." The font and the label background are seen, and not named.

## Saved versions in the history

- **Marked "saved":** the version a file was opened or reloaded as, and each version a save wrote. The last one is framed, earlier ones are faded.
- **A save ends the step:** adjusting the same elements within five seconds of a save starts a new step.
- **Only a mark:** a saved step can still be dropped as too old unless it is pinned, and going back to it still shows the diagram as unsaved.
- **After undoing a reload** the mark stays on the reloaded version, which is what the file holds.
