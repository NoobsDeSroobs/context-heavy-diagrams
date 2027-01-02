# Changelog

What changed for people using the tool, one entry per minor or major release. The reasons are in [docs/decisions/](docs/decisions/); the full history is in `git log`.

## 0.25.0 (unreleased)

### Added

- **Undo covers everything saved in the diagram**, not only elements and connections: the legend, highlights, visibility sets, stories, required tags, edge direction sets, the security matrix and the diagram's settings. So do reloading after an outside change, linking a diagram and the link to a new note. What is only a way of looking at the diagram, such as which sets are shown, is not undone ([ADR 0202](docs/decisions/0202-one-store-records-the-undo-history-for-what-the-diagram-says.md)).
- **History** (Edit menu) lists the steps that Undo and Redo go through, and goes to the one you click. A counter shows how many of the steps kept are used, and the version last saved is marked. **Pin** a step to keep it from being dropped as newer ones come; a change made from an earlier step still removes what was ahead. Pins are not saved in the file.
- **Note text is in the history too.** One sitting at a note is one step, and so is a note read again after being changed outside the app. Undo does not open the note. Ctrl+Z inside the note editor works as before. Reload no longer loses unsaved note text: Undo brings it back.
- **Compare with a history step** (View → Changes → Compare with a history step…): pick a step and the compare window shows how the diagram differs from it now, note text included. A change can be reverted from there as from the other comparisons, which is a step of its own; a removed element comes back as it was just before it was removed.
- **Reselect** (Edit menu, Ctrl+Shift+D) selects again what was selected before.
- **Undo and redo show what they did.** Every element and connection that changes or comes back flashes, a setting such as the legend is named, and the view moves there if it is off screen.
- **Undo and redo say so when they change something hidden** by a visibility set.
- **Choose how many steps Undo keeps** (Preferences, Canvas, Undo steps): 100 by default, up from 50, and from 10 to 1000.
- **Diagnostics lists the layout problems an assistant is told of**, not only edge labels without room: overlaps, elements outside their container, edges across elements, crossing edges, labels over things and more, grouped by kind. Click one to find it. Only what is shown is checked.

### Changed

- **Changes since last save opens the compare window**, in place of the side panel: the saved file against the diagram as it is. Besides elements and connections it lists the legend, stories, settings and the rest, unsaved note text, and how many elements were only moved or restyled. Those are no longer listed one by one, so putting a single move back is done with Undo or History. A diagram never saved can be looked at there, but nothing can be reverted in it.
- **Review changes on disk is no longer in the View menu.** The button on the banner for a file changed outside the app stays.
- **Steps are what you did.** A field is one step from entering it to leaving it, a change that changes nothing takes no step, and moving or resizing the same things again within five seconds joins the last step. Undo selects again what the change was made to.
- **Removing a missing file's reference in Diagnostics acts at once**, and Undo takes it back. The list of removals staged until the next save is gone.
- **Ctrl+Shift+D no longer duplicates**; Ctrl+D still does.
- **Undoing back to the saved version clears the unsaved mark.**
- **Review changes, for a file changed outside the app, no longer offers Revert or Remove.** They did nothing there. Reload takes the file in, Ignore keeps your version.
- **Reverting from the compare window leaves moves, sizes and fonts as they are.** It takes back what the list shows as changed, and no longer also moves the element to where it was.
- **Notes are saved with LF line endings.** A note with Windows line endings (CRLF) gets LF when you edit and save it.
- **No scroll bars in menus, side panels, dialogs or notes.** What there is more of fades out at that edge; scroll with the wheel, a touchpad or the keys. Wide tables (the security matrix, the bulk create preview) keep theirs.

### Fixed

- **Shift+click no longer highlights the text of the whole window.** Text in the panels can no longer be selected; typed fields, notes and dialogs still can, and Diagnostics has a Copy button.
- **A large icon in the legend is shown at the size of the others**, in the panel and in a picture with the legend.
- **A very large diagram with very many layout problems can be checked.** `chd` and the Claude Desktop extension failed on it.
- **Undoing after a save no longer points an element at a note file that has been renamed.**
- **A crash or power cut can no longer damage the copy of your unsaved changes.** The copy used to be written over the previous one, so being cut off while writing it left nothing to restore.
- **Deleting a visibility set can be undone as a whole**, the set and not only which elements were in it.
- **One drag is one undo step again.** Dragging a bend point or a segment of an edge, a point of a line, a textbox's rotate handle or a behaviour's free label took a step for every mouse move, so one drag could push all 50 steps of history out. Pressing one of these without dragging no longer takes a step.
- **The compare window opens with the whole diagram in view.** It could frame only the first element, leaving a removed one out of sight.
- **A crash, a power cut or a full disk during a save can no longer damage the diagram, a note or the preferences.** Each is written beside the old file and then put in its place. Before, being cut off left half a file.
- **A diagram that does not open offers its unsaved changes back**, when a copy of them exists. Before, the copy lay unmentioned.
- **The validator reports an edge that names a connection point its behaviour does not have.** It passed as valid, and the edge was not drawn.
- **Showing another edge direction set no longer marks the diagram as changed.** Which set a diagram opens with is chosen with a button of its own in Diagram settings, and an export draws the set on screen.
- **An open menu is drawn above undocked note windows.**
- **A note's name that does not fit beside its buttons goes on the line under them**, in the side panel and in a note window.
- **Text elements no longer have a note or a link to another diagram.** Opening a diagram where one did says which were left out; the note files stay on disk.
- **Pushing required tags says what it can cost**: that undo does not take it back, which of the diagrams are open or were saved by a newer version, and which text elements lose a note or link. If one cannot be written, it says which, and writes the others.
- **The close prompt says what changed** also when it is not an element, such as the legend, a setting or a note. It could say nothing at all.
- **The compare window no longer offers a Revert that does nothing** where only a note's text changed.
- **A change made while a save is running stays unsaved.** It was marked as saved with the rest, and closing then did not ask.
- **A diagram opens with all of it in view.** Text elements, and on large diagrams others too, could be left outside.

## 0.24.1 (2026-12-30)

Fixes for notes and changes that could be lost. Update if you use notes.

### Fixed

- **Changing only the capitals in a label no longer deletes the element's note on Windows and macOS.** Saving after renaming "api" to "API" removed the note file. A note lost this way is only in your version control or backups.
- **Saving a note no longer replaces a file it did not come from.** If a file already has a new note's name, you choose between loading it and overwriting it. A renamed note takes the next free number if its new name is taken.
- **A move made with the arrow keys is now saved.** It did not mark the diagram as changed, so closing did not ask and Save did not write it.
- **Undo and redo now mark the diagram as unsaved.** After a save, an undo left the diagram marked as saved, so closing did not ask and the undo was lost.

## 0.24.0 (2026-12-29)

### Added

- **First-start questions on Linux and macOS**, for what the Windows installer asks on its options page. The app asks whether to show the AI menu, with the same warning about data leaving your computer; on a new install the menu stays off until you answer. With the deb on Linux it also asks whether to add `chd` to your PATH, and links it from `~/.local/bin` only if you say yes. You are asked once, after updating too.
- **The desktop shortcut is a choice** in the Windows installer, unticked by default. Installing a new version no longer puts back a shortcut you deleted.
- **The Windows installer knows what is installed.** Over an older or the same version it says so, asks only about what is new, and keeps your choices; **Change setup options** shows them all, and unticking one removes it. An older installer stops and asks you to uninstall first (from 0.24.0 on). Before, a new version asked everything again with the default ticks.
- **Reset preferences…**, last on the Preferences tab, puts the settings and the theme back to their defaults. What you made stays (style palettes, default styles, gravity presets, starred and recent diagrams, the metamodels folder), and so does your choice about the AI menu.
- **The Windows uninstaller can delete all app data** too, with a box that is unticked by default: preferences, icon packs, metamodels added to the app and recovery copies. Your diagrams stay.
- **Help → Remove all app data…** deletes everything the app keeps for you, on Windows, Linux and macOS, and closes it: preferences, installed icon packs, metamodels, recovery copies, caches and the Linux `chd` link. Your diagrams and the files in your own folders stay.

### Fixed

- **No icon on Linux.** An installed app had no icon in the menu, because the package shipped it in one size only, too large for the desktop to use. It now comes in every usual size.
- **`.chd` files had a generic document icon on Linux.** With the deb they now get the app's icon.
- **The AppImage's menu entry turned Chromium's sandbox off.** It no longer does. Where the system blocks the sandbox, as Ubuntu 24.04 and later do by default, the AppImage still starts without it; the deb keeps it.
- **The colour picker could open off the screen** on Linux. It now opens towards the middle of the window: leftwards from a swatch in the right half.

## 0.23.0 (2026-12-26)

### Added

- **Links in notes.** A note can link to an element, a connection or a visibility set of the same diagram, so reading it leads you around the canvas. Point at a link and its target is outlined; click and the view moves to it, keeping your zoom and selection. A link to a note opens that note in the side panel, in place of the one there; undock a note first to keep it on screen. Right-click an element or a connection and choose **Copy link** (to the element or to its note), or use **Copy link** on a visibility set, then paste into a note. A link that leads nowhere is greyed, and clicking it says why. The links work in the HTML page too.
- **Notes in windows.** **Undock** takes a note out of the side panel into a window you can move and resize, and **Dock** puts it back. Several notes can be open at once, and a note stays open when another panel takes the side. Click a window to bring it forward; Esc closes the front one.
- **Note links for assistants.** `chd validate` and the MCP server's `validate_diagram` warn about a link in a note that leads nowhere, as does the answer to an edit. `inspect` gives the id of each visibility set, which a link to it needs.

### Fixed

- **An element moved within nested containers** could be saved as belonging to the outer one, though it looked right. It now belongs to the innermost container that holds it. If a file already has this wrong, move the element once.

- **The Properties panel was drawn under the menu bar,** which covered the top of it when the bar was long or the window narrow. The panel is now on top.

### File format

- No change to the file. A link in a note is ordinary Markdown with an id, `[text](#id)` or `[text](#id/note)`; see [docs/file-format.md](docs/file-format.md#links-in-notes).

## 0.22.0 (2026-12-26)

### Added

- **Visibility sets in the HTML page.** A page exported as HTML lists the diagram's sets, and a reader ticks them on and off as in the app. What was hidden when the page was made is not in it.
- **A picture of what changed.** `chd diff … --format png` or `svg` writes the same review as a still picture: the marked diagram with the legend above and the list of changes beside it, which names every change and fits what each one changed into the room beside the drawing. The MCP server draws it with `diff_diagrams` and `format`, so an assistant can look at what it changed, and writes it beside the diagram with `save`.
- **A page that shows what changed.** `chd diff … --format html` writes one self-contained page: the diagram marked as the app's compare window marks it, with the list of changes beside it, hover cards and the same keys, for someone who does not have the app. It cannot revert anything, and it makes no network request. The MCP server makes the same page with `diff_diagrams` and `save`, which needs the write switch and replaces only a page it made; because it can now write, the tool is declared a write tool, so a client that asks before writes asks before a comparison too. The "review" examples are a pair to try it on.

### Changed

- **Exports made without the app are dark.** `chd export` and the MCP server's `export_diagram` drew the light theme unless told otherwise; add `--theme light` (in the tool, `theme: light`) to keep that. A script that redraws a picture for a README now writes a dark one. An export from the app still draws the theme the app shows.

### Fixed

- **A removed element's outline is dashed** in the compare window, as its legend shows it. It was drawn solid.
- **A hidden container has no gates.** Hiding one with a visibility set left the marks where connections crossed its border.
- **A changed note shows what changed.** The preview, in the compare window and `chd diff`, listed every line between the first and the last edit as changed, and cut a long line from its start, so an edit late in it did not show. It lists the edited lines, each from just before the edit.
- **Text in an exported box is no longer cut off** at the right edge in a PNG. A long label may wrap one word earlier than before in SVG, PNG and HTML exports.
- **A legend entry with no colour was black** in exports, hard to see in the dark theme. It is drawn as the legend panel draws it.

## 0.21.0 (2026-12-25)

### Changed

- **Ctrl+click (Cmd+click) opens an element's note,** or a new one, which makes no file until you write in it. A linked diagram is now Ctrl+Shift+click (Cmd+Shift+click), which also offers to create or link one where there is none. A behaviour has no note, so Ctrl+click does nothing on it.
- **The lock is at the top of the Properties panel,** a padlock and a checkbox for everything selected. *Set as default style* is now *Set default*.

### Fixed

- **A crafted icon file can no longer stall the app.** `parse5`, which reads SVG icons before they are drawn, is updated to 8.1.1 for a denial-of-service flaw ([GHSA-wp8c-jm64-5g84](https://github.com/advisories/GHSA-wp8c-jm64-5g84)).

## 0.20.0 (2026-12-17)

### Added

- **Choose what sits behind an edge label.** In View, Diagram settings, a horizontal label can have a box (the default) or a shrinkwrap round the letters of each line, and a label that follows its edge the shrinkwrap (the default) or no background. The choice is saved in the diagram, so the exports draw it too. The "edge-labels" example shows it. In the file format: the optional top-level `edgeLabelBackground`.
- **An assistant can draw a diagram and look at it.** The MCP server has a new tool, `export_diagram`: it returns the diagram as an SVG (text), a PNG (a picture the assistant can look at to check its layout), a draw.io file or an HTML page, and with `save` writes the file beside the diagram, named after it. It replaces only a file an earlier export made, never one you wrote. It is declared as a write tool, so a client that asks before writes asks before a preview too. ([ADR 0124](docs/decisions/0124-svg-export-from-a-shared-pure-renderer.md), [ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))
- **`chd export --format png`** writes a PNG without the app, drawn in the bundled Inter font (the text of a diagram in another font looks different), and every SVG, HTML, draw.io and PNG export now carries a mark that says which program made it.
- **An edge label can follow its edge.** In the edge's Label properties, set **Type** to *Following the edge*: the text bends along the edge on a background that wraps the letters, so in a fan of edges a label no longer covers its neighbours. It reads left to right whatever the edge's direction. **Offset** sets how far the text is from the line, as a multiple of the font size (0 on the line, 1.25 above it, negative below it), and Alt+drag still slides the label along the edge. The SVG, PNG and HTML exports draw it; draw.io gets the label horizontal, with a note. On a step or smoothstep edge the text flows from one straight segment to the next, breaking only between words or after a dash, so a label no longer sits across a corner. The "immich-c4/Components" example shows it. In the file format: the edge style's `labelMode` and `labelOffset`.

- **Two switches for what the MCP server may do, both off until you switch them on.** When you install the Claude Desktop extension, or copy settings for another app (AI, Install the MCP server for), you answer *Enable write and update operations?* and *Enable delete operations?* (for another app, in one dialog with the folder and a Copy MCP config button); `chd mcp` has `--allow-write` and `--allow-delete`. Every tool is still offered; one that needs a switch that is off refuses, and says which setting to enable so the assistant can tell you. Drawing a diagram to look at (`export_diagram`) works without the write switch; saving it needs it.

### Fixed

- **An entity whose text was deleted can get its label back.** Double-click the entity to write one.
- **A PNG export draws a portal as it looks on screen.** Each mark had a black disc around it and the hidden part of the edge showed as a solid line.
- **Sliding an edge's label no longer fixes its connection points.** An end that attached by itself stays automatic.

### Changed

- **The MCP server can no longer create or change anything until you say so.** *Allow Claude to modify existing files* is replaced by the two switches above: *write and update* covers creating and replacing files, changing diagrams and saving an export, *delete* covers `delete_file`. A server you installed before starts with both off, so it cannot create a diagram or build one with `edit_diagram` until you switch on writing. With it on, `edit_diagram` also changes diagrams the assistant did not make in the session, still only with the fingerprint of the version it read. In settings you pasted into an app, `--allow-update` still works and now means both switches.
- **Diagram settings and Preferences are one panel with two tabs.** View, Diagram settings and View, Preferences both open it, each on its own tab, and the tabs switch with a click. The settings are grouped under headers, what a row means is its hover text instead of a paragraph, and a search box in the top bar filters the tab you are on while the other tab shows how many it would find. The tabs differ in lightness as well as hue, and in icon, so they can be told apart without colour. No setting moved and nothing stored changed.
- **File, Star this diagram is gone.** A diagram is still starred with the star at the end of its entry in File, Recent Diagrams.
- **The Linux and macOS download names no longer say how far they have been tried.** People have tried them on real hardware and report that they work as intended; the release notes say so. The macOS app is still not notarised. ([ADR 0139](docs/decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md))

## 0.19.0 (2026-12-13)

### Added

- **Pull required tags up from the diagrams a diagram links to.** In View, Diagram settings, Required tags, **Pull up** adds the required tags of the diagrams this one links to, and widens each tag's allowed values to cover theirs. It never removes a tag or a value, and leaves this diagram's own defaults and locks alone. A preview lists what it adds, and nothing changes until you confirm. See [Required tags](docs/architecture/glossary.md#required-tags) and the example `tag-push-pull`.
- **A debug log in the app.** Help, Debug log… lists the warnings and errors since the app started, from the app itself and from its windows, each with what to do about it, and a Copy log button to paste it into a bug report. Until now a failure that was not shown in a dialog went nowhere, and F12 only opens the developer tools in a development build. The list is kept in memory only: it is never written to a file or sent anywhere, it is gone when the app closes, and it holds file names and reasons, not the content of a diagram or a note. It should be safe to share; look it over before you paste it.
- **`--verbose` for the command line and the MCP server.** `chd <command> --verbose` (or `CHD_LOG=debug` in the environment) writes what the command is doing to standard error, so the result on standard output, which a pipeline reads, is exactly what it was. `chd mcp` and the extension's server say each tool call the same way, and always write the stack of an internal error there.
- **Deleting an element in the editor deletes its note.** The note file goes when you save, so Ctrl+Z still brings the element and its note back until then, and also after the save: the text is kept in memory and written again at the next save. A note another element still points at is kept, and Save As never deletes anything.
- **An assistant that removes an element is told which note it left, and can delete it as a step of its own.** `remove` and `remove_note` answer with `leftBehind` and a notice; they never delete a file. The new `delete_file` tool (on only with "Allow Claude to modify existing files", level `delete`) deletes one `.md` or `.txt` file that no diagram in the folder uses, with the fingerprint of the version the assistant read, and nothing else. The folder is assumed to be under version control, so there is no trash; on the command line, delete the file yourself.

### Fixed

- **A save no longer takes a note from another diagram.** Saving a diagram moved a note to its own name and removed the old file, even when another diagram in the same folder still named it, and the same went for the note of a removed element. Such a note is now copied or kept, and the other diagram still finds it. Copying an element with a note into a diagram that shared it could lose the note altogether.

### Changed

- **A copy of an element gets a note of its own.** Copy, cut, Ctrl+D and Alt+drag make a new note for the copy, with the same text, instead of pointing at the original's file, so two elements never share a note, within a diagram or across diagrams. The note is written when you save, under the copy's own name. A cut element's note is deleted at save as before, and its copy keeps the text.
- **The Legend, Highlights and Visibility sets panels stack in the bottom-left corner.** Open together, they used to start from nearly the same spot and cover each other. They now sit in one column beside the canvas controls, bottom to top in that order, all the same width, and closing one lets the others drop down. In a window too short for all of them, each keeps a share of the height in proportion to its own and scrolls inside itself. The long explanations of Highlights and Visibility sets are one line with a **Read more**.
- **"Copy to children" is now "Push down", and goes one level.** A diagram's tags are pushed to the diagrams its own nodes link to, and no further: each of those pushes to its own links. A tag goes only where the linking node has a value for it, so a node that holds None for a tag leaves the diagram below without it. The linked diagram's definition of the tag is replaced by this one (allowed values, default and lock) instead of the tag staying as it was, and its elements are brought in line at once: a value that is still allowed stays, any other resets to the tag's default, and a free tag with the same name moves aside as `name (demoted)`. The preview in the panel lists what changes in each diagram, and the values it resets, before anything is written.

## 0.18.0 (2026-12-05)

### Added

- **Every MCP tool and `chd` command says what it can change.** The extension's tools carry the protocol's hints (read-only, destructive), a first sentence in the description ("Read-only.", "Writes; deletes no file.", "Destructive: replaces existing content.") and a `chd/level` field (`read`, `write`, `delete`), so a client or gateway can allow the readers without asking. Only `update_file`, which needs *Allow Claude to modify existing files*, is destructive; `edit_diagram` and `create_file` write, and no tool deletes a file. In the command line, `chd --help` groups the commands by level and each command's help says it. See [what a tool can change](docs/architecture/ai-integration.md#what-a-tool-can-change).
- **Export a diagram as a read-only HTML page.** File, Export, HTML page… (or `chd export <file.chd> -o <file>.html`) writes one self-contained file that anyone can open in a browser without the app: pan, zoom and fit, click or hover an element or a connection for its tags and its note, switch highlights (with a toggle-all per key), crossing gates and edge animation, and search over labels, tags and notes. It is a snapshot of what the app shows, in the theme shown, with the highlights, gates and animation as they are on the canvas; what the current view hides is left out. Notes are turned into cleaned HTML when the page is made, links show as text, and the page makes no network request and runs only its own script. Following links, stories, the threat matrix and a theme switch are not in it. See [the export notes](docs/architecture/export.md).
- **Star a diagram to keep it in Recent Diagrams.** Each entry of File, Recent Diagrams has a star at its end, and File, Star this diagram (also in the command palette) stars the open one. Starred diagrams are listed first, stay however many others you open, do not count against "Recent diagrams to remember" and are not removed by Clear Recent; only unstarring one removes it. A starred diagram whose file has gone stays in the list until you unstar it, so a drive that is not connected does not lose its stars. The stars are kept in your preferences on this machine, not in the diagram file.

## 0.17.0 (2026-12-04)

### Added

- **Icons in a pack can have a name, search terms, a description and a deprecation note,** in the pack's `subset.json`, and the icon search takes several words: `ec2 inst` finds `Amazon-EC2_Instance`. A deprecated icon gets a small mark in the picker, and a diagram that uses one gets a hint in its diagnostics; it keeps drawing. Updating an installed pack still keeps its own `pack.json` and `subset.json`, and the manager now says when the new folder's differ. The manager also offers "Update the pack" under the Tabler pack when the app comes with newer Tabler icons than the installed ones. An SVG export no longer repeats the ids of an icon that sits on several elements. See [Icon packs](docs/icon-packs.md).
- **The command-line export draws installed icons.** `chd export <file.chd> --icon-packs <folder>` (SVG and draw.io) reads the icons of installed packs from the icon packs folder, whose path the icon manager shows, and draws them as the app does. Without the option they are left out, with a warning. See [ADR 0188](docs/decisions/0188-icons-come-from-installed-packs-drawn-as-cleaned-inline-svg.md).
- **Tidy up by connections.** Select two or more elements and press Ctrl+Shift+L (Edit → Tidy up by connections, or the buttons in Align / Distribute) to lay them out in layers that follow the edges between them. It runs the way the edges already run (left to right or top to bottom; the panel's buttons choose), keeps the order the elements stand in, leaves room for the edge labels, and puts the edges it moved on connection points of their own on the sides that face, the way `route_edges` does, with room for the labels. A box with a fan of five or more boxes that connect only to it keeps the first and the last of them above and below it, in its own column, as a person draws a system with its people and databases around it. With everything selected (Ctrl+A) it tidies the whole diagram in one step: what is inside the containers first, at any depth, each container growing to hold what is in it, and then the top level. Only the selected elements that an edge joins to another selected one move (a title or a note stays; text and lines are never moved), what is locked or inside a locked container stays where it is (the rest is laid out around it, with the largest locked element as the anchor, and kept clear of it), they keep their top-left corner, and it is one undo step. A selected container goes as one block with what is inside it, and an edge to something inside it counts as an edge to the container; the elements laid out must share a parent (the top, or one container), and when they cannot be tidied the app says why. Edges with bend points that no longer fit lose them. The same layout is the `layout` edit operation for assistants (`chd edit`, `edit_diagram`): `x` and `y` can now be left out of the add operations, and `{"op": "layout", "all": true}` places everything at one level (with `"nested": true`, the inside of every container too, deepest first), with the edges on points that face, so a small model need not work out coordinates; what is locked stays put. The build guidance asks the assistant to judge for itself whether to place by hand or let `layout` do it; a dense diagram still comes out with crossings.
- **An assistant can lock and unlock elements.** A new edit operation, `set_locked` (`ids`, `locked`, and `inside` to take in everything inside the named containers), is in the command line (`chd edit`) and in the extension's `edit_diagram`, so lanes and boundaries can be fixed in place the way a person does it in the app. `inspect_diagram` and `chd inspect` show `locked` on the elements that are. The file format is unchanged.
- **Diagnostics shows how big the diagram is.** A new **Size** block at the top of the panel counts the elements (the number the canvas uses for the limit at which it draws only the window), with a list of entities, containers, text, lines, stencils and edges that starts closed, what a visibility set hides, and how many edges have bend points or animation and how many elements carry a note, a link to another diagram, icons or reference images. Hovering the element count says whether everything is drawn. It follows the diagram as it changes. See [the performance notes](docs/architecture/performance.md).

### Changed

- **A rule in an icon's style sheet is read by tag, class, id and the descendant and child combinators.** The icon cleaner no longer needs a browser, so the app and the command line share it. A rule with a state (`:hover`), an attribute (`[fill]`) or a sibling selector is left out; the files design tools write do not use them.
- **"Run in parallel" is drawn as a fork.** The mark was two bars, which some read as an equals sign. It is now a short line in, an upright and two lines out, in the same plum as *Wait for all* and *Wait for first*, and apart from the decision's slanted fork. Every diagram that uses it is drawn with the new mark (the canvas, the picker, the legend and the SVG, PNG and draw.io exports); nothing in a file changes.
- **An assistant no longer chooses file names or point ids (breaking for scripts).** In the command line (`chd edit`) and the extension (`edit_diagram`): `add_new_linked_diagram` takes no `name` (the file is named after the element's label, as the editor does), `add_connection_point` takes no `pointId` (the tool makes it; give the operation a handle with `as` to use the point in the same call, as `fromHandle` or `toHandle`), and `link_to_existing_diagram` refuses a path with no file there (a new diagram is `add_new_linked_diagram`). A call that still sends `name` or `pointId` is refused with the reason, and nothing is changed.
- **A container lines up only with containers, and only with what is on screen.** Dragged by itself, a container no longer shows guides to the entities, text and lines around it, and any element is compared only with the elements in the window. The other kinds still line up with anything on screen.
- **A window opens the way you left the last one.** Its size and whether it was maximized are remembered, from the last diagram window to close, and the next window opens like that (never larger than the screen). With nothing saved it opens maximized, as in 0.16. The place is not remembered, so the system places the window.
- **Moving an element or a container stays smooth in a large diagram.** Every element was drawn again on each step of a drag, so a diagram of a few hundred elements dragged at 15 to 20 frames per second; now only what moves is drawn again, and 340 elements drag at about 200 (measured in a production build). See [the performance notes](docs/architecture/performance.md).

## 0.16.0 (2026-11-29)

### Added

- **A story step can move the view.** A new story action, **Focus on**, takes a visibility set (or all sets) and glides the presenter's view to the elements of it that are visible at that step, with some room around them. Going back restores the earlier frame, and a story with no focus leaves the view alone. The view jumps instead of gliding when the system asks for reduced motion. The assistants' `add_story_action` offers it too, and `examples/stories.chd` uses it. See [ADR 0194](docs/decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md).

- **A story step can have a name.** Name a step in the Stories panel to say what it is for. The panel lists the step by that name (hovering still shows its actions and what is shown and hidden after it), and the presenter bar shows it, so it appears when the mouse moves, like the rest of the bar. The assistants' `add_story_step` takes a `name`, and `rename_story_step` changes it.

### Changed

- **A container groups, an entity describes (breaking).** A container takes no icons and no link to another diagram: a file that has them loses them the next time it is saved, and the validator and the assistants' `link_to_existing_diagram`, `add_new_linked_diagram` and `remove_link` say so (link from an entity inside it). A container does have **Open note** in its right-click menu now, and its Ctrl (Cmd) hover card shows over its label only, also in the presenter, instead of over its whole body.
- **New examples.** `examples/` is rebuilt around real products and the features: a tutorial that is also a story, a features sheet, the Immich diagrams from context down to components and an upload flow, a Grayjay plugin flow, and a few made-up cases for other kinds of diagram. The old one-feature files and the Meridian Rail gallery are gone (they are in the git history). `hello-world.chd` and `paste-a-table.csv` moved into folders of their own.
- **Windows open maximized.** Each diagram window fills the screen when it opens; un-maximizing gives the old size. Remembering the size you left it at is a later change.
- **Hovering works in the presenter.** Ctrl (Cmd) and hover shows the peek card on an element, and an edge reacts to the pointer again (which containers it crosses, its animation). Clicking, dragging, selecting, double-clicking, right-clicking and following links still do nothing there, and a drag still pans.
- **Moving around a diagram with bend points no longer stutters.** A diagram of up to 400 elements is now drawn whole, so panning and zooming never wait for things to be drawn; the price is a start of a few seconds near 400 elements. Above 400 only what is in the window is drawn, as before, and an edge bent far outside its ends can disappear while both its ends are off screen. The old workaround for that froze large diagrams for seconds and is gone. What to expect at 100, 500 and 1,000 elements, and how to build large things in layers, is in [docs/architecture/performance.md](docs/architecture/performance.md).
- **An edge dropped on empty canvas attaches to the new entity by itself.** Drag an edge from an element, or the end of an existing edge, and let go on empty canvas: the new entity's end now attaches to the side that faces the other element and follows it as it moves, instead of always the left point. The end you dragged from keeps its point.

### File format

- A container no longer carries `data.icons` or `data.linkedDiagram`, documented in [docs/file-format.md](docs/file-format.md). The app never offered either on a container; it now drops them when it reads one and never writes them, and the validator and the assistants' tools say so. A container keeps its note, tags and reference images. Not a `version` bump: an earlier build still reads such a file.
- A story action may be `focus` (with `set`, a set id or `"*"`), documented in [docs/file-format.md](docs/file-format.md). An older app ignores the action, keeps it, and plays the story without moving the view.
- A story step may have a `name`, documented in [docs/file-format.md](docs/file-format.md). An older app ignores it and drops it the next time it saves the file.

## 0.15.1 (2026-11-26)

### Fixed

- **Undo steps one edit at a time.** Adding an element could leave Undo stuck (reported on macOS), and renaming an element took two Undo presses where the second changed nothing. Each action is now one step.

## 0.15.0 (2026-11-26)

### Added

- **Portals: an edge that skips what is in its way.** Select an edge and choose *Add portal* in its panel: the edge stops at one mark and carries on at the other, with a gap of 60 pixels in the middle, and the same number at both ends. Alt+drag a mark (or use the two sliders) to put the gap where the crossing is; click a mark to go to the other end; hover it, or select the edge, to see the hidden part dashed between the marks. The number is made from the order in the file, and you can type another; Diagnostics reports a number used twice and a label that falls in a gap. Choose the mark you read most easily in Preferences: a tilde across the edge, or an oval (the line goes into one and out of the other). A portal is only a way of drawing: the edge is still one whole edge, so the layout check, compare, search and the legend see it whole, the SVG and PNG exports draw it as on the canvas, and the draw.io export draws it whole and says so. An assistant may set one as a last option and is told to prefer moving and routing. See `examples/portals.chd`.
- **New edges follow a line of the diagram's legend.** The edge-style button at the top now lists the diagram's own legend lines first, so a new edge is "Data flow" from the moment it is drawn, not "a dashed arrow". Pick a line to draw new edges with it (it is ticked; pick it again to stop), or a preset below for every diagram as before. The button shows the line in use. Edges already drawn keep their own style, and a direction set's own style still wins. `edit_diagram` and `chd edit` have `set_new_edge_line`, and `connect` without a style uses the line.

- **A legend line has a thickness.** Copying an edge into the legend, and drawing new edges with a legend line, now keep how thick it is. `set_legend_entry` and `add_legend_entry` take `strokeWidth`.
- **Parallel paths have their own symbols.** *Run in parallel* opens paths that run side by side, *Wait for all* goes on when every path has arrived, and *Wait for first* goes on with the first. They are plum, apart from the amber decisions, and a decision is closed by a decision symbol. `chd validate` and the assistant tools warn when the ways of a decision meet at a join that waits for all of them, which would never finish. [Why](docs/decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md).
- **The edge-style picker shows the lines as they look.** Each row, and the button, is drawn with the line's colour, thickness, dashes and ends instead of a grey bar.

### Changed

- **An assistant no longer chooses ids.** The tool makes every id; the add operations (`add_entity`, `connect`, `add_legend_entry` and the rest) take `"as": "$name"` instead of `id`, a handle that later operations of the same call can use and that is never saved. An `id` on an add operation is refused. [Why](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md).
- **A note's file name ends in six characters, not a whole UUID.** A note is now `<label>-6789ab.md`, and an assistant writing a note gets exactly the name the editor would give it (`set_note` no longer takes a `name`, and the type prefix of an id never reaches the file name). Notes that already exist are renamed the next time their diagram is saved. Why.
- **Pointed arrowheads keep their tip.** The line now stops just short of a filled arrow or diamond, so the tip is no longer blunted by the end of a thick line. Drawn the same way in the SVG and image exports.

### Fixed

- **The standard edge respects the routing type.** A legend line can now carry a routing type (straight, step, smoothstep, curved): picking a line from an edge copies it, the legend's Routing choice sets it, and new edges drawn with that line are laid out that way. A line without one, or a preset, no longer loses the routing set in the preferences.
- **An edge bent through waypoints no longer vanishes while part of it is in view.** The canvas draws only what is in the window, and judged an edge by the box round its two ends; an edge that dipped far outside that box, or swung past its waypoints, disappeared when its ends left the window. While such an edge reaches into the window, everything is now drawn. An edge that swings far outside its ends with no waypoints is not covered yet (see docs/known-issues.md).
- **Edges no longer drift away from their elements when you zoom.** The gap grew with every zoom until the element left the window and came back; the connection points are now measured again once the zoom rests.
- **A double-click on a behaviour or an edge opens its label for writing**, empty or not. Before, a decision or a parallel shape with no label had nothing to click.
- **Dragging an edge from an unselected shape no longer wires the selected one too.** After moving A, dragging from B onto A gave an edge from A to A as well. Only a drag that starts from a selected shape now wires the whole selection, and a shape is never wired to itself.

### File format

- An edge's style may have `portalStart` and `portalEnd` (fractions 0 to 1 of the edge's length, start before end) and `portalNumber`, documented in [docs/file-format.md](docs/file-format.md). Left out when there is no portal. An older app ignores them and draws the whole edge.
- A legend entry of kind `line` may have `forNewEdges: true`, `strokeWidth` and `routingStyle`, documented in [docs/file-format.md](docs/file-format.md). Left out when not set. An older app ignores them.

## 0.14.0 (2026-11-21)

### Added

- **Visibility sets: show or hide parts of a diagram.** Make named sets in the new panel in the bottom left corner (the eye button, before the highlights), put the selected elements in a set with **Add selected**, and tick or untick a set to show or hide everything in it. One diagram can then hold how things are today and how they could be, shown one at a time. An element in no set is always shown, and one in several is shown while any of them is. A hidden element is out of the way: it is not drawn, cannot be selected in any way and is left out of search. An edge goes by its own sets, so put an edge in too when it belongs to a view. A caret beside each set lists what is in it, with a way to select an element, go to it, or take it out. Set names are unique, ignoring case. Which sets are hidden is not saved: a diagram opens with everything shown. SVG, PNG and draw.io exports draw what is shown; the command-line export draws everything ([ADR 0194](docs/decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md)).
- **Stories: tell a diagram one step at a time.** A story is an ordered list of steps over the visibility sets: *this is what we have today*, then *this is how it is connected*, then *to fix the problem we can connect it like this*. Open the **Stories** button in the toolbar (or View, Stories) to write one in the right-hand panel, laid out like a slide list. A new step has no actions; add them one at a time, each a pair of choices, the action (Show, Hide) and then the set, and reorder them by dragging or with the arrows. A step's tooltip says which sets are shown after it. Picking a step shows its state on the canvas, but only while the panel is open: closing it puts everything back. **All sets** is a choice above the real sets in the set list, apart from them: *Hide All sets* then *Show Today* leaves only Today, whatever other sets the diagram has or gets. Actions run in order on top of what the steps before it did; before the first step, every set is hidden, so a story only needs Show actions; elements in no set are always shown, and the panel says how many there are. The first row of the list, **Start state**, has actions of its own that run when the presenter opens: add a set to show from the start, or Show All sets to start with everything. In the presenter a small step count (2/5) sits in the bottom right and the controls appear only when the mouse moves. The list of actions is open to more kinds later. **Make steps from the sets** gives the simplest story, one step per set. **Present** (F5, or View, Present story) takes the window over, fading elements in and out: right arrow or space for the next step, left arrow to go back, Home and End, Esc to leave, and nothing can be selected or edited. A diagram can hold several stories. Exports draw the step on screen. Which step is shown is not saved ([ADR 0194](docs/decisions/0194-one-diagram-several-views-visibility-sets-and-stories.md)). Open `examples/stories.chd` to try it.
- **Assistants can write stories.** `edit_diagram` and `chd edit` have `add_story`, `rename_story`, `remove_story`, `add_story_step`, `remove_story_step`, `add_story_action` and `remove_story_action` (step 0 is the start state), naming a story and its sets by name (`all: true` for all sets); `inspect_diagram` lists the stories, and the validator warns about two stories with one name, an action it does not know and set ids that no set holds.
- **Remove a highlight group.** The header of a group in the Highlights panel has a cross that removes every highlight of its key, after a confirmation. Removing the rows one by one never worked, since a group puts its rows back while their values are in use. The group stays gone until you add it again.
- **Assistants can use visibility sets.** `edit_diagram` and `chd edit` have `add_visibility_set`, `rename_visibility_set`, `remove_visibility_set`, `add_to_visibility_set` and `remove_from_visibility_set`; a set is named by its name. `inspect_diagram` lists the sets and names the sets of each element, and `validate_diagram` and the checks warn about two sets with one name and about an id with no set.
- **Diagnostics lists ids that belong to no set.** An element can name a set the diagram does not hold (an undo, or a file made by another tool). It is ignored and kept, and Diagnostics says so.

### File format

- A new optional top-level `visibilitySets` (the catalogue: `id`, `name`) and an optional `visibilitySetIds` on each node and edge, documented in [docs/file-format.md](docs/file-format.md). Both are left out when empty. An older app shows everything and warns on save, like for any newer field.
- A new optional top-level `stories` (each `id`, `name`, an optional `start` and `steps`, a step being an ordered list of `actions`, each `{ action, set }` with `show` and `hide` known; `set` is `"*"` for all sets), documented in [docs/file-format.md](docs/file-format.md). Left out when empty. An older app ignores it and warns on save.

## 0.13.0 (2026-11-20)

### Added

- **Behaviour symbols of our own.** Each kind has one mark and one meaning: a robot for the automatic step, a person for the human step, stacked layers for the sub-flow, the repeat symbol for the repeated step, a sideways fork for the decision, two overlapping rings for the inclusive choice, two bars for the parallel split or join, a play triangle for a start, a clock for a timer and an envelope for a message. [Why](docs/decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md).
- **An event can begin a flow or sit in one.** **Position** (Properties) on an event, timer, message or human action: *Starts a flow* draws one ring, *In the flow* (the default, as before) two. Assistants set it with `set_behaviour_position`.
- **An end says how it finished and how far it reaches.** **Outcome** (Properties): success, success with warnings, failed or aborted, told by a tick, a tick with an exclamation mark, a cross or a stop square. **Reach**: this path only, or the whole flow, drawn as a solid disc, which stops every path still running at once. Assistants set both with `add_behaviour` and the new `set_behaviour_ending`. The legend has a row for each way an end finishes that the diagram uses. See `examples/process-flow-order-to-delivery.chd`.

### Changed

- **The first-start question about the icon pack is a banner across the top of the window,** not a box over it. Answer it, or leave it, and the app is usable either way; closing the window without answering asks again on the next start.
- **New colours for behaviour: one per family** (teal steps, amber choices, indigo blue events), so the families differ in lightness and without colour. There is no red or green any more. Diagrams that did not colour a behaviour themselves take the new colours; one you coloured is unchanged.
- **The user step is now the human step** (`step-human`, "Human step"). A person's steps are often part of the system, not its users.

### File format

- **Breaking for older apps:** the id `step-user` is now `step-human`. This version reads both and writes only the new one, so the first save rewrites every user step in a file; an older app or command line draws a human step as a plain step.
- New optional fields `data.outcome` and `data.reach` on an end, `data.flowPosition` on an event, and a new kind `event-human`, documented in [docs/file-format.md](docs/file-format.md). An older app draws an end with an outcome as a tick, so a failure looks like a success there.

## 0.12.0 (2026-11-18)

### Added

- **Icon packs.** Install a set of icons (a cloud vendor's, your company's) once per machine with **View → Icon packs**, then pick from it in any diagram. A pack is a folder of SVG files; the app ships none of its own besides Tabler. The picker has a section per pack and subset, with search. Icons follow the text colour in both themes, and colours a pack fixes are kept. A diagram that uses a pack this machine lacks says which one, and what to do about it, in the Diagnostics panel. The SVG, PNG and draw.io exports draw them. The format of a pack is in [docs/icon-packs.md](docs/icon-packs.md). ([ADR 0188](docs/decisions/0188-icons-come-from-installed-packs-drawn-as-cleaned-inline-svg.md))
- **Tabler is an installable pack.** The app asks on the first start whether to install it, and the manager can do it later. Existing diagrams that use the built-in icons are unchanged.
- **An icon added one at a time goes into the pack `Misc icons`.** Adding an icon from the picker, the legend or when relinking a missing one no longer copies it into the diagram's `assets` folder; it is kept once per machine. Existing diagrams with icons in `assets` still show them.

### File format

- A new icon source, `"installed"` (`pack` and `path`), and a top-level `iconPacks` list the application writes on save, documented in [docs/file-format.md](docs/file-format.md). A version without them draws no icon there.

### Changed

- **Edge points move with the elements.** When both ends of an edge move by the same amount, as when a container is dragged, a selection is moved, nudged or aligned, or an assistant moves a container, the edge's bend points move too, so a loop drawn round an element stays round it. An edge with only one end moved keeps its points, unless Ctrl (Cmd) is held as the drag starts: then the points nearer the dragged element than the other end come along. Nothing in the file changes.
- **Right-angled edges: every segment can be dragged, and no more spikes.** A step or smooth step edge now has a handle on each straight segment, including the ones next to its two elements. Drag the line of a straight edge and it leaves each element by a short stub and runs along where you drag it, so a connection between two facing elements goes round both in one drag. A single point no longer makes the route go up and straight back down; the edge leaves and arrives by the side it is attached to. A point added with **Add point here** now lies on the line, and right-clicking close to a point offers **Remove point**. Right-click an edge for **Reset route**, which removes its points and the label's slide along it. Nothing in the file changes; an edge whose route used to run back into its own element is drawn differently.
- The command-line export (`chd export`) draws the Tabler icons but leaves out icons from other installed packs, with a note.

## 0.11.1 (2026-11-17)

### Fixed

- **A connection point that was drawn but could not be connected, and edges lost when points were removed.** Raising the number of points on a side of a diagram that was opened again could give the new point the id of one it already had, so one of the two could not be used, and the edge went to the other. Lowering the number to one moved the edges of the point that was removed next to a point that was removed too, and they were lost. A new point now has an id nobody else on the element has, and every edge goes to a point that is left. A diagram already saved with two points of one id keeps them.

## 0.11.0 (2026-11-17)

### Added

- **Edges that cross a container can be marked.** **View → Display → Mark crossings** puts a gate, a short bar along the border, where each edge goes through the border of a container, one for every border it crosses (so an edge out of a group in a lane into another lane has three). Holding Ctrl (Cmd) over such an edge shows which containers it goes between. It is for this session only and off by default, and the SVG export draws the gates when it is on.
- **The label of a container can go on any side.** Top (as before), left, right or bottom; the top of the text points at that side, so a label on the left reads from the bottom up and one on the right from the top down (the bottom stays upright), as on a swim lane. The container's text alignment lines it up along the side. Set it from the property panel.
- **Behaviour for flows.** A new element in the palette (right-click it, or use its arrow, to choose the kind): 13 kinds: five **steps** (a plain step and ones done by a user, done automatically, that expand into a sub-flow, or that repeat), three **choices** (a decision, an inclusive choice, a parallel split or join) and five **events** (a start, an end, and an event, a timer and a message in the middle of a flow). They are for what happens and how a flow behaves; things and concepts stay entities. Each kind has its own shape (a circle, a square with a mark, a rectangle with an arrow-shaped band) and a default colour; the small ones carry their label below. They can sit in a container (a lane), be connected like an entity, and carry one link to another diagram; they have no notes, tags or icons. The legend lists the kinds a diagram uses, with a switch to hide the rows for the session. The label of a small shape can go below (the default), above, left or right of it, or anywhere, tied to the shape by a dotted line (drag it while the shape is selected). Search finds them by kind, including the BPMN terms (try `gateway`, `user task` or `call activity`). The SVG, PNG and draw.io exports draw them. Inspired by BPMN, not compliant with it. ([ADR 0080](docs/decisions/0080-behaviours-are-the-tools-own-flow-vocabulary-with-semantic-not-symmetric-symbols.md))

- **Assistants can build flows.** `edit_diagram` and `chd edit` have `add_behaviour` (a kind, a label, a place, optionally the label's position), `set_behaviour_kind` and `set_label_position` (for a behaviour's small shape or a container's side); `add_container` takes a label position too. `inspect_diagram` and `chd ask inspect` give the kind and label position of an element and, for an edge that crosses a container's border, the route ("Sales → Finance"). The skill's build guide, field reference and swim-lane recipe cover behaviours. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))

### File format

- A new node `type`, `"stencil"`, with `data.kind`, `data.labelPosition` and `data.labelOffset`, documented in [docs/file-format.md](docs/file-format.md). A version without it reads such a node as an entity.
- A container may have `data.labelPosition` (`"left"`, `"right"` or `"bottom"`; absent is the top). An older version draws the label at the top.

### Changed

- **The View menu groups its display switches in a Display submenu:** Animate edges, Minimap, Zoom controls and the new Mark crossings.
- **The corner panel of the canvas has no zoom in and zoom out buttons unless you ask for them** (View → Display → Zoom controls; the wheel, a trackpad and the keyboard still zoom). It now ends with the highlights, a Mark crossings switch and, last, the legend.
- **Dropdowns can be typed into.** In the properties panel and the other panels with a list (kind, font, line style, end markers, routing and so on), click the box and start writing: what you type appears in the box and the list narrows to the options that contain it (`Dec` finds Decision). Arrow keys and Enter choose, Escape closes.
- **The "React Flow" link in the corner of the canvas is hidden.** React Flow is credited in **Help → About** and in the third-party notices. ([ADR 0179](docs/decisions/0179-the-react-flow-link-is-hidden-and-the-library-is-credited-elsewhere.md))

## 0.10.0 (2026-11-15)

### Added

- **Edges that attach by themselves.** Drop a connection on the dashed target that appears in the middle of an element, or right-click an edge and choose **Attach automatically**, and that end of the edge picks the side of its element that faces the other one, and a point on it, and follows as you move the elements. **Fix to current points** makes it fixed again; an edge dropped on a point stays where it is. An edge with no connection point saved in the file now attaches this way too, where it used to leave by the top. Assistants can use `"auto"` as a handle in `connect` and `set_edge_handles`.
- **File → Show in Folder** shows the open diagram's file in the system's file manager (Explorer, Finder, or the desktop's own on Linux).

### Changed

- **Connection points slide a little to straighten edges.** Where two facing elements are almost in line, each end of the edge between them moves up to 10 px along its side so the edge runs straight; further out of line, the edge bends as before. Nothing is stored, so a person's and an assistant's diagram behave alike.
- **Assistants can route edges.** A new `route_edges` operation (in `edit_diagram` and `chd edit`) gives edges a right-angled route through the free space round the elements they do not join, with a lane of their own where there is room; without ids it takes the edges the layout check reports. It also puts each routed edge on a connection point of its own on the side facing its other end, in order along the side and evenly spaced as in the app (`connectionPoints: "keep"` leaves them), and places no element. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))
- **An assistant's connection points look like yours.** `add_connection_point` now spreads a side's points evenly, as the app does; its `offset` only says where in the order the new point goes. ([ADR 0175](docs/decisions/0175-assistants-make-what-a-person-can-make.md))
- **`set_edge_handles`** moves an edge to another connection point of the same two elements, keeping its id, label, tags and style (`edit_diagram`, `chd edit`).
- **An assistant that builds with `edit_diagram` reads less and is told less.** A one-page `build` topic (`get_format_spec`, `chd spec build`) replaces the core rules and three references (about 78 KB) for that way of working, an edit answers with the layout problems that involve what it touched and a count of the rest, answers carry new ids and changed fields instead of the whole element, and `inspect_diagram` (`chd ask inspect`) takes `issues_only`, `ids` and `container`. The server also says which build it is. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))
- **The layout check flags an edge label on a container's wall** (including one squeezed outside a container that has room) **and one that covers a container's own title,** and `list_files` says when folders below its depth limit were left out. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))
- **The Claude Desktop extension leaves out what a repository's `.gitignore` names** (build output, dependencies) when it lists and searches files, and says which folders it left out; `list_files` answers with 100 files a page and no modified time.

### File format

- No new field. An edge end with no connection point named is now drawn on the side facing the other element, where it was drawn at the first point (the top); the rule is in [docs/file-format.md](docs/file-format.md). Files from 0.9.0 open as before, and a file made here opens in 0.9.0 with those ends at the top.

## 0.9.0 (2026-11-10)

### Added

- **Create many elements from a pasted table.** Right-click the Entity or Container button and paste a table with a header row, copied from a spreadsheet or comma-separated. The column named Name is the label, Description becomes the note (a file each, written on save), Domain, Group or Container names the group (kept as a tag for now, elements are not put into containers yet), and every other column becomes a tag. Rows with the same name merge into one element; a preview shows what each column will be and lets you change it. A value a required tag does not allow is left at its default and listed. A paste of one label per line works as before.
- **Export to draw.io.** **File → Export → draw.io…** and `chd export --format drawio` (or an output ending in `.drawio`) write a diagram as a draw.io / diagrams.net file, so it can be opened and edited there. Containers and what is inside them, connections with their attachment points and waypoints, labels, colours, fonts, arrowheads (crow's feet included), icons and tags (as draw.io data) come across. What draw.io has no place for or can only approximate (the legend, notes, the threat matrix, the exact path of a curved or stepped connection) is listed after the export, so nothing is lost silently. It is a one-way copy: edits made in draw.io do not come back. ([docs/architecture/export.md](docs/architecture/export.md))
- **Slide a connection's label along its line** by holding Alt and dragging the label. It follows the line round bends and curves, and the Position slider in the Label section of the properties panel shows the result. One undo step per drag.
- **A highlight can have no colour,** to leave an element out. Press ∅ beside a highlight's colour (or give an assistant's `set_highlight` the colour `transparent`) and elements with that value, typically `N/A`, keep their own look when the highlight is switched on, so a system boundary no longer takes the colour of the entities inside it. It has no legend row. An older version of the app draws such an element's border invisible.

- **Linux and macOS downloads:** each release now also carries a Linux AppImage and deb and a macOS DMG (Apple Silicon and Intel). **They have not been tested on real hardware**, are labelled so, and the macOS app is not notarised. Reports are welcome. ([ADR 0139](docs/decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md))

### Changed

- **The licence and the third-party notices are installed next to the program** (`LICENSE.txt`, `THIRD-PARTY-NOTICES.md`; in the app's Resources folder on macOS), and a release's notes link to the source it was built from. The release is now checked by installing the installer silently and running `chd --version` before it is published. ([ADR 0139](docs/decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md))

## 0.8.0 (2026-11-09)

### Added

- **The Windows installer can put `chd` on your PATH.** A new checkbox on its options page, **Add the chd command to your PATH** (unticked by default), adds the app's `bin` folder to your user PATH so `chd` works by name in a new terminal; uninstalling takes exactly that entry out again, and a PATH it cannot read safely is left alone. ([ADR 0139](docs/decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md))
- **An assistant is told when an edge is drawn across an element, when edges cross, and when an edge label sits on an element, another edge or another label.** The answers of `edit_diagram`, `inspect_diagram`, `chd edit` and `chd ask inspect` judge each edge on the path that is drawn (curves, bend points and routing style included, not a straight line), so an assistant that cannot look at its diagram can still find and fix these. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))
- **Save As asks what to copy.** It opens a dialog with a path (set by the system's save picker) and three switches: **Notes**, **Images and custom icons**, and **Linked diagrams, recursively, with the same settings**, each with how many files it covers. What is ticked is copied into a folder named after the new diagram (`Copy.chd` and `Copy/`); what is not ticked, and anything that cannot be copied (missing, or outside the diagram's folder), is removed from the copy and listed, and the original is never changed. Linked diagrams keep their place relative to the original and are each copied once, with their own notes and images. The name and the folder must both be free, so nothing is ever replaced.
- **One notice when files change outside the app.** If the diagram or a note you have open or edited was changed by another editor, git or an assistant, a single notice lists the files, says which of them you have unsaved edits to, and offers Review changes, Reload (only those files, asking first if edits would be lost) and Ignore. Before, the diagram and the open note had separate notices, and an unedited open note was refreshed without saying so. ([ADR 0040](docs/decisions/0040-unsaved-work-and-outside-changes-are-never-lost-or-silently-overwritten.md))
- **Unsaved note text is no longer lost when its element is deleted.** It is kept and listed in Diagnostics (and counted in the View menu), with Copy text and Discard; undoing the deletion brings it back.
- **The side panels can be made wider or narrower.** Drag the left edge of the panel on the right (notes, diagnostics, changes, layers, preferences), use the arrow keys on it, or double-click it for the default width; the width is kept for next time and is the same for every panel. The list in the review window has the same handle (its width lasts while that window is open).
- **The minimap can be hidden.** A small button on its corner and **View → Minimap** switch it off and on, and the choice is kept.
- **Help → Glossary…** explains the terms the app uses (diagram metamodel, edge direction set, notes, layers, the three kinds of settings and more), with a filter box. It is written once, in `docs/architecture/glossary.md`, and the app shows the plain part of each term.
- **The MCP server can be used from any app that supports MCP servers,** not only Claude Desktop, and on Linux too. **AI → Install the MCP server for → Other apps: copy server settings…** asks for a folder and whether existing files may be changed (off by default), and copies the settings to paste into the app. The server is also started by the new `chd mcp <folder>`. Claude Desktop keeps its one-click install under the same submenu. ([ADR 0110](docs/decisions/0110-claude-desktop-extension.md), [ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))
- **The size of the Ctrl-hover card can be set** under Preferences: its width and the height beyond which it is trimmed (it was fixed at 340 by 260 pixels, which is still the default). A longer note shows more of its text on a bigger card.
- **Holding Ctrl (Cmd on a Mac) over an element now names its icons** in the card, one per corner (`top left: server`), so an icon can be read and not only recognised. Tags and icons are on lines of their own, named and colour-coded (required tags violet and first, other tags sky blue, icons fuchsia), so a tag and an icon are not taken for each other. An element whose only content is icons gets the card too.
- **The window title and the Notes panel now show unsaved changes.** The title reads `<file name> — Context-Heavy Diagrams`, with a dot in front while the diagram or one of its notes is not on disk (it used to say only the app's name). The Notes panel shows **Unsaved** beside the note's name while its edits are only in memory, and **Saved** once the file has them. A note is still written when the diagram is saved, not when the panel closes.
- **Drag a number field's label to change its value** in the properties panel and the Preferences panel (stroke width, font size, opacity, animation speed and the rest): drag sideways, one step per pixel, Shift for fine and Ctrl for coarse. The cursor hides and the drag carries on past the window edge; one drag is one undo step, and a plain click still focuses the box for typing.
- **A reference for the `chd` command line** ([docs/cli-reference.md](docs/cli-reference.md)): every command, its options and exit codes, how to get `chd` on a machine, and worked examples with their output, including checking a draft or a committed version through a pipe. A test fails when a command, an option or an edit operation is missing from it.

### Changed

- **The menus are grouped.** A line now separates the kinds of entry in File, Edit, View and Help. **New** is a submenu (**Diagram**, **Diagram metamodel…**) and so is **Export** (**PNG…**, **SVG…**); the shortcuts are the same. The command palette lists them as `New: Diagram` and `Export: PNG…`, and now also lists the entries of **View → Changes**, which it missed.
- **The AI menu is organised by what you want to do:** **Copy AI instructions**, **Set up a folder for AI agents…** (it was **Enable AI assistance in a folder…**; it writes `AGENTS.md`, which most agents read, and `CLAUDE.md` with a skill, which Claude Code reads) and **Install the MCP server for**, with the Claude Desktop install as one entry in it.
- **A change in how an element looks is now a change in a review,** when the look carries meaning: fill, border colour, width and opacity, line style, markers, an edge's colour, width and animation, and icons. Such an element is coloured fuchsia as **Restyled**, with the old and new value in the hover card, and every changed line one under the other in the list with a chip beside each colour ("line style: solid → dotted"), its own count and its own heading in `chd diff`; an edge keeps its own look and gets a glow instead of being recoloured. Font, text alignment, label position and routing are still only marked with the paint brush. In `chd diff --json` each field has a `category` and a look has `before` and `after`, `counts` has `restyled`, and the old `restyled` count is now `cosmeticLook`; `--exit-code` exits 1 for a restyle alone. ([ADR 0132](docs/decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md))
- **The properties panel opens Fill, Border and Metadata, and starts with Font, Transform, Connection points and References closed,** since those are the ones used least. A section you open or close stays that way for the rest of the session, as before.
- **`chd help edit` now lists every operation `chd edit` takes**, with its fields. Before, it sent you to the Claude Desktop extension's tool for them. The extension and the command line print the same text. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))

### Fixed

- **Save As no longer leaves the copy pointing at the original's files.** Notes you never opened stayed in the old folder while the new diagram still referred to them, so editing one changed the other; images and linked diagrams were not carried either. See Save As asks what to copy.

## 0.7.0 (2026-11-07)

### Added
- **An assistant can build a diagram step by step in Claude Desktop, without a shell.** The extension has three new tools: `edit_diagram` applies a list of operations (add an entity, container, text or line, connect, move, resize, restyle, nest, remove) and answers with what each made and what is wrong with the layout so far; `inspect_diagram` lists the elements as they stand; `room_for_label` says how much space two connected elements need for an edge label. The assistant decides all placement. The operations also set tags (on elements, edges and the diagram), required tags, highlights and legend entries, links to other diagrams and notes, and `remove` deletes an element or an edge. It can also bend an edge through routing points and link a new drill-down diagram, which goes in the folder named after its parent as the editor does. Icons and the security matrix are not covered yet. The command line has the same through `chd edit` (the operations as JSON on standard input or `--ops`, and `--base <fingerprint>` to change a file that exists) and `chd ask inspect` / `chd ask room`, with the same answers; an assistant with a shell no longer needs the extension to build a diagram, and a pipeline can build one reproducibly. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md)) Its answers are short (an element's id and, after a move or an add, its place and size), problems of one kind are collapsed into one line with their number, and the layout check also finds a label that does not fit its box. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))

### Changed
- **The Claude Desktop extension can search the text of its files without a shell.** `search_files` finds lines as grep does (plain text or a regular expression, ignoring case, a glob, a subfolder, context lines, a cap), in plain Node on every system. `list_files` can show the folders one level at a time with their number of files, take a glob and page through a long list, and `read_file` can read a range of lines. `list_files` says when folders below its twelve levels were left out. The skill and `AGENTS.md` now tell an assistant that has these tools to build with `edit_diagram` instead of writing the JSON.
- **The Claude Desktop extension can read any file in its folder, not only a list of text types:** source code, PDFs, pictures, spreadsheets. Text comes over as text, pictures as images and other binary files as attachments; what Claude can make of an attachment depends on the client. Executables, installers, archives, disk images, video and audio stay blocked, and writing is unchanged. `list_files` can be narrowed to one subfolder. ([ADR 0110](docs/decisions/0110-claude-desktop-extension.md))

## 0.6.0 (2026-11-06)

### Added
- **The Claude Desktop extension can check a diagram against a diagram metamodel and show what changed.** `check_diagram` applies a built-in metamodel or a `.chdmeta` file in the folder, and `diff_diagrams` compares two diagrams in the folder, with the same results as `chd check` and `chd diff`. The `conformance` topic of `get_format_spec` explains the checks. The command line stays what a build pipeline relies on. ([ADR 0138](docs/decisions/0138-assistants-build-diagrams-like-a-person-through-one-implementation-behind-the-cli-and-the-mcp-server.md))
- **The extension can compare a diagram with its last commit in git,** and write diagram metamodels. `diff_diagrams` takes a `revision` as `chd diff --rev` does, which makes `git show` the only program the extension starts; the install dialog says so, and that history can bring back content since removed. `create_file` and `update_file` also write `.chdmeta` files, validated first and with the same stale-edit check as a diagram. ([ADR 0142](docs/decisions/0142-the-extension-may-run-git-show-to-read-an-earlier-version.md), [ADR 0131](docs/decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md))
- **A diagram metamodel can be validated on its own.** `chd validate rules/house.chdmeta` and the extension's `validate_metamodel` list every way the file breaks the format, without applying it to a diagram. The skill's guide for writing a metamodel now says what to ask for and what the format cannot express. ([ADR 0131](docs/decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md))
- **A draft can be checked and compared before it is written.** `chd check -` and `chd diff <file> -` read the diagram from standard input, and the extension's `check_diagram` and `diff_diagrams` take it as `content` / `new_content` / `old_content`. Notes are not compared for a draft. ([ADR 0131](docs/decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md))
- **The validator warns when an edge label does not fit in the gap between the two elements,** with the line and arrowhead still showing either side of it. `chd validate` and the extension's `validate_diagram` say which edge, how many pixels it has and about how many it needs. The layout guide the assistants read now gives the room two elements joined by an edge need (it contradicted itself: 20 px between related elements, 100 to 160 px for a label). The warning is a minimum; the guide's figures are the target. **Diagnostics** lists the same edges under **Layout**; click one to select the edge and frame the two elements.

### Changed
- **A conformance profile is now called a diagram metamodel:** the complete set of rules one kind of diagram or architecture follows, of which a diagram is checked against exactly one. The file is `<name>.chdmeta`, the option is `chd check --metamodel`, the Diagnostics panel, the File menu and Preferences say metamodel, and `--json` names it `metamodelName` (it was `profileName`). Your `.chdprofile.json` files, `--profile`, and the folder you chose in Preferences keep working. ([ADR 0131](docs/decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md), [format](docs/metamodel-format.md))

### File format
- **A diagram metamodel carries `metamodelVersion`** where a profile carried `profileVersion`. Both are read; a file with both is refused, and new files use the new key. The diagram format (`.chd`) is unchanged. ([docs/metamodel-format.md](docs/metamodel-format.md))

## 0.5.1 (2026-11-04)

### Fixed
- **Animated edges did not move at all on a computer that asks for reduced motion,** whatever **Animate edges** was set to, and holding Ctrl over an edge did nothing either. Windows reports reduced motion when "Animation effects" is off, and also in a Remote Desktop session and in many virtual machines. **Animate edges** is now **Follow the system** (the default), **Always on** or **Always off**, and your own choice wins over the system: **View → Animate edges** (Ctrl+Shift+A) makes one, and holding Ctrl over an edge while it is still shows it moving. A computer that asks for reduced motion still starts with animation off, and you turn it on once. ([known issues](docs/known-issues.md))

## 0.5.0 (2026-11-04)

### Added
- **An edge can be animated, to mark something live.** **Animation** in an edge's Line properties is None (the default), Flow (the dashes travel from the source end to the target end) or Pulse (a dot does), with a **Speed**, a **Direction** (forward or reverse) and, for a pulse, a **Pulse distance** that turns it into an evenly spaced stream. The copy-style brush carries all of it to other edges, and a legend line picked from an animated edge moves too. **View → Animate edges** (Ctrl+Shift+A, also in Preferences) switches every animation off; with it off, hold Ctrl (Cmd) over an edge to see it move. The system's reduced-motion setting also stops the movement. An SVG or PNG export and the compare window show it still, so say what "live" means in a tag, label or the legend as well.
- **A dashed, dotted or flowing line can set its dash length and gap** (**Dash length** and **Dash gap** in the edge's Line properties).
- **The validator reports an edge that names a connection point its element does not have.** Such an edge is not drawn; `chd validate`, the skill's script and the Claude Desktop extension now say so as an error, and warn about names the app still reads but no longer writes (node type `shape`, `data.details`, legend kind `shape`, `matrixShapeIds`/`hiddenShapeIds`). ([known issues](docs/known-issues.md))
- **An assistant can write an architecture profile for you.** The skill now explains what to ask you, the format, and how to test the result with `chd check`. ([ADR 0131](docs/decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md))
- **The Claude Desktop extension names the folder it serves** in its file listing, and `get_format_spec` with `all` returns the core rules and an index of topics instead of 66 KB at once.

### Fixed
- **An edge with no stored end marker was drawn as a plain line,** although the properties panel said it had the default closed arrow. This hit a new edge drawn with no default style set, an edge written by hand or by an assistant without a `style`, and an edge painted from one that had none; changing the marker and back hid it. ([known issues](docs/known-issues.md))

### Changed
- **A note is called a note all the way down.** The Markdown file behind an element was already **Open note** in the menus; the file, the folder and the command line now use the same word. New notes are created in a `notes` folder next to the diagram, and the AI instructions, the skill and the Claude Desktop extension write `notes`.

### File format
- **An edge's `style` may carry `animation`** (`"flow"` or `"pulse"`; absent means none), `animationSpeed` (a multiplier, absent means 1) `animationDirection` (`"reverse"`; absent means forward), `pulseDistance`, and `dashLength` and `dashGap`, and a legend entry of kind `"line"` may carry the same fields. Older files open unchanged, and an older version draws such an edge still and keeps the field on save. ([docs/file-format.md](docs/file-format.md))
- **`data.details` is now `data.notes`.** Older files open unchanged: `details` is read as `notes` and becomes `notes` on the next save, which also moves the note files from the `details` folder into `notes` and removes the folder once it is empty. In a repository that save shows as renames. The reverse does not hold: a version before 0.5.0 ignores `notes` and drops the link to a note when it saves a file that has one, so update before opening such files in an older version. ([docs/file-format.md](docs/file-format.md))

## 0.4.0 (2026-11-03)

### Added
- **A Windows installer on the releases page**, built by CI from the tagged commit, with a checksum file. It is not signed yet, so Windows asks you to confirm the install; see the README. ([ADR 0139](docs/decisions/0139-releases-are-built-by-ci-from-a-version-tag-and-say-how-far-they-have-been-tried.md))
- **Search can exclude and match exactly.** A leading `-` negates a term (`-has:notes`, `-tag:state=draft`), and `tag:key==value` matches a tag exactly.
- **A link icon on the peek card** of an element that links to a sub-diagram.

### Changed
- **The Markdown files behind an element are now called notes.** The context menu says **Open note**, search uses `has:notes` (`has:details` still works), and the free-text element is the **Textbox**. The AI instructions and the Claude Desktop extension use the same words.
- The product name is spelled **Context-Heavy Diagrams** again.

### File format
- No change. The note path is still stored in the `details` field.

## 0.3.0 (2026-10-26)

### Added
- **Review what changed between two versions of a diagram.** A compare window draws the later version with added, removed, link-or-note-changed and modified elements coloured and the rest dimmed, with a list to step through, hover details and a revert per change. Open it from the "changed outside the app" banner, or from **View → Changes**, which now holds **Changes since last save…**, **Review changes on disk** and **Compare with git revision…**. The changes panel can reset, remove or restore one element at a time. If an assistant gave every element a new id, the window offers to match them up. ([ADRs 0132 to 0136](docs/decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md))
- **`chd diff`** prints the same review for a terminal or CI, between two files or between a file and a git revision, with `--json` and `--exit-code`. ([ADR 0132](docs/decisions/0132-reviewing-a-change-one-engine-a-read-only-window-and-the-same-answer-on-the-command-line.md))
- **Architecture conformance checks.** A rules file (a profile) is applied to a diagram from the Diagnostics panel or with `chd check`. ([ADR 0131](docs/decisions/0131-a-diagram-metamodel-is-a-rules-file-applied-to-a-diagram-never-stored-in-it.md), format in [docs/metamodel-format.md](docs/metamodel-format.md))
- **SVG export**: **File → Export as SVG…**, and `chd export` writes an SVG from a `.chd` file without the app. ([ADR 0124](docs/decisions/0124-svg-export-from-a-shared-pure-renderer.md))
- **A default font for the whole diagram**, stored in the file, with the fonts installed on the computer offered in the font lists.
- A legend line can be picked from an edge.

### Changed
- A new app icon: Huginn and Muninn, Odin's two ravens, on a tan tile. The drawing is pure vector, so the icon stays sharp at every size.
- Connection handles stay easy to hit when the canvas is zoomed out.
- The View menu groups the commands for changes under **Changes**.

### File format
- A diagram may now carry a default font (`fontFamily`). Older files open unchanged; see [docs/file-format.md](docs/file-format.md).

## 0.2.1 (2026-10-19)
The first open-source release. No installers are published; build from source.
