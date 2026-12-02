# Icon packs

A standalone description of an installed icon pack: everything you need to make one by hand or with a script, without reading this project's source code or its decision history. A pack is a folder of SVG files. Install it with the app's icon pack manager (View > Icon packs), or copy the folder into the app's `icon-packs` folder. Installing a folder whose pack name is already installed updates that pack: new icons are added, icons of the same name are replaced, and its `pack.json` and `subset.json` are kept.

## Layout

```
icon-packs/
  AWS Architecture/              a pack
    pack.json                    optional
    Compute/                     a subset
      subset.json                optional
      EC2.svg                    an icon
      Lambda.svg
    Storage/
      S3.svg
```

- A pack is a folder in the `icon-packs` folder of the app's per-user data folder. The manager shows where that is.
- A pack holds subset folders, a subset holds icons. That is all the depth there is: a folder inside a subset, and a file directly in the pack folder, are not read, and the manager says so when it leaves them out.
- An icon is a file ending in `.svg` (in any capitals). Other files are ignored.
- Keep names to characters every system allows: no `\ : * ? " < > |`, no name that ends in a dot or a space, and no Windows device name (`CON`, `PRN`, `AUX`, `NUL`, `COM1` to `COM9`, `LPT1` to `LPT9`) as a name or the start of one before a dot. Two names that differ only in capitals are two files on Linux and one on Windows, so a pack must not have both.

## Metadata

Both files are optional UTF-8 JSON objects. A pack without them works: its name is its folder's name. When the manager installs a pack that has none, it writes the two files below with every field empty, so you can see what to fill in. Unknown fields are ignored, an empty text is the same as no field, and a file that cannot be read is reported and then treated as absent.

`pack.json`:

```json
{
  "name": "AWS Architecture",
  "description": "Service icons from the vendor's architecture set.",
  "ifMissing": "Download the architecture icons from the vendor's site and install the folder with the icon pack manager.",
  "version": "2024.10"
}
```

| Field | Meaning | Limit |
| --- | --- | --- |
| `name` | What the pack is called, and what a diagram refers to it by. Defaults to the folder name. | 100 characters |
| `description` | Shown in the manager. | 1000 characters |
| `ifMissing` | What a person should do when a diagram needs this pack and it is not installed. Shown in the diagram's diagnostics. | 1000 characters |
| `version` | A label for this release of the pack, shown in diagnostics. Free text; the app does not compare versions. | 50 characters |

`subset.json`, in a subset folder:

```json
{
  "name": "Compute",
  "description": "Servers, containers and functions."
}
```

`name` (default: the folder name) is what the picker shows; it is not part of a reference, which uses the folder name. A text is cut at its limit, and control characters (a tab, a new line) become spaces.

A `subset.json` may also say something about each icon, in `icons`, keyed by the icon's file name without `.svg`:

```json
{
  "name": "Compute",
  "icons": {
    "Amazon-EC2": {
      "name": "EC2 instance",
      "terms": ["vm", "virtual machine", "server"],
      "description": "A virtual server.",
      "deprecated": "Until 2027-03-01, then use Graviton-EC2"
    }
  }
}
```

| Field | Meaning | Limit |
| --- | --- | --- |
| `name` | What the picker calls the icon, instead of its file name. A reference still uses the file name, and the file name stays searchable. | 100 characters |
| `terms` | Words the search finds the icon by besides its name. | 20 terms of 50 characters |
| `description` | Shown in the icon's tooltip in the picker, and searched. | 300 characters |
| `deprecated` | The icon is going out. The text says why or what replaces it, and may hold a date, but the app never compares it with the clock. The picker puts a small mark on the icon and the tooltip carries the text; a diagram that uses the icon gets a hint in its diagnostics. The icon keeps drawing everywhere. | 300 characters |

Every field is optional, and an entry that says nothing is left out. An entry whose file is not in the subset is reported by the manager, so renaming a file does not silently lose its entry. A pack that is already installed keeps its own metadata files when more of it is installed over it, and the manager says so when the folder's own differ: remove the pack first to read new ones.

**Searching.** The picker's search takes words: `ec2 inst` shows the icons whose text has both. The text of an icon is its pack's name, its subset's name, its file name (with `-` and `_` read as spaces), its `name`, `terms`, `description`, and `deprecated` text, and the word "deprecated" for a deprecated icon. A word of the pack's or subset's name shows that whole group.

A pack is known by its `name`, matched exactly: two folders that give the same name are one pack to a diagram, so the app uses the first it finds and the manager reports the second. Rename a folder and give it the old name in `pack.json`, and diagrams still find it.

## The icons

- **Any SVG works,** and an icon is drawn in the page, not as a picture. A shape that is drawn in `currentColor` takes the text colour, so it follows the light and dark theme; an icon with colours of its own keeps them.
- **The app cleans every icon each time it reads it,** so a pack cannot run code or load anything. It removes scripts and event attributes, `foreignObject`, links, animation, and every reference that leaves the file (`https://…`, another file). Gradients, clip paths, masks, filters, strokes, `<use>` of an id in the same file, and a raster picture written into the file (`data:image/png;base64,…`, also JPEG, GIF and WebP) are kept.
- **A `<style>` element is turned into style attributes on the elements it matches** and then removed; at-rules (`@import`, `@media`, `@font-face`, `@keyframes`) are dropped. Only properties that colour and draw are kept (fill, stroke, opacity, clip, mask, filter, and similar), so nothing can position or resize an icon, and `overflow` is removed.
- **Ids and classes are made unique for each use,** so the `id="a"` or `class="cls-1"` that design tools write into every file do not collide with another icon's.
- **Size.** A file of more than 1 MB is not used. A real icon is a few kilobytes to a few tens.
- **The viewBox** decides the shape of the icon; the app draws it in a square box, so keep icons square or accept the space around them.

## How a diagram refers to an icon

An element's icon is stored in the diagram as

```json
{ "source": "installed", "pack": "AWS Architecture", "path": "Compute/EC2.svg" }
```

`pack` is the pack's name. `path` is the subset folder, a `/` and the file name, using folder and file names, not the names in the metadata. Nothing else is accepted: no `..`, no further folders, no other separator. The path is resolved inside the pack's folder and never outside it, whatever the file says. The same applies to a diagram written by hand or by another tool. The field is described, with the rest of the diagram, in [file-format.md](file-format.md).

When a diagram refers to a pack that is not installed, the app shows no icon there and says in the diagnostics which pack it is and what its `ifMissing` text says, from the copy the diagram keeps of it. A pack that is installed but lacks that icon is reported like any other missing file. Each save rewrites the diagram's `iconPacks` list from the icons it holds: a pack installed here gives its own current version and text, one that is not installed keeps the note the file already had, and a pack no icon uses any more is dropped.

## Adding one icon

"Add an icon" in the icon picker asks for an SVG or PNG file and puts it in the pack named `Misc icons`, subset `Icons`, which the app makes the first time. It is an ordinary pack: open it in the manager, fill in its text, copy its folder to another machine. A PNG is written into an SVG file of its own size. A file of the same name is never replaced; the new one gets a number. Diagrams from before packs keep their `custom` icons, read from the diagram's own `assets` folder.

## In exports

The SVG and draw.io exports and the legend of an image export draw a pack's icon after the same cleaning, as a nested `<svg>` with the icon's own `viewBox`, so a vendor icon of any proportions keeps its shape and its colours; `currentColor` becomes the text colour of the exported theme. An icon of a pack that is not installed on the machine that exports is left out, as on the canvas.

## The Tabler pack

The app comes with the [Tabler Icons](https://tabler.io/icons) outline set (MIT licence) and writes it out as a pack named `Tabler` with one subset, `Outline`, when you install it: on the first start, when the app asks, or later with "Install Tabler icons" in the manager. A diagram's `{ "source": "builtin", "id": "server" }` means that pack's `Outline/server.svg`, and without the pack installed it is reported like any other missing pack. Picking an icon from that subset stores `builtin`, as always, so an older version and the command line (which reads the same files from the app) still draw it. The answer to the first-start question is remembered by a file named `.offered` in the packs folder; delete it, or the folder, to be asked again.

## The manager and the picker

- **One install runs at a time and can be cancelled.** The manager copies a pack into a staging folder and moves it into place only when everything is there, so a cancel leaves nothing half-installed. What it leaves out of a pack (icons directly in the pack folder, folders deeper than a subset, names that do not work on every system, names that differ only in capitals, files over 1 MB) it lists in a report.
- **Removing a pack** moves it to the system trash, or to a hidden folder in the packs folder where there is none. The editor windows can open the manager and list the packs, and cannot change one; the one exception is "Add an icon", which writes into `Misc icons` only.
- **The picker** has a collapsible section for each pack and subset, searches by words (see Metadata), shows an icon's own name and tooltip, marks a deprecated icon, caps the number of rows it draws in a section and draws each preview as it scrolls into view, so thousands of icons are a window onto a list and not thousands of elements.
- **Not covered yet:** exporting a pack as a zip, recolouring an icon, and listing or writing installed icons from the extension or the command line (the command-line export draws the Tabler icons and leaves out those of other packs, with a note).

## An AWS pack from the vendor's download

The icons of the AWS architecture icon set are AWS's, and nothing of ours ships them: the repository and the app do not contain them. Download the set yourself from [aws.amazon.com/architecture/icons](https://aws.amazon.com/architecture/icons/), unzip it, and build the packs with the script that comes with the source:

```
node scripts/aws-icon-pack/build.mjs <the unzipped download> <a new or empty folder>
```

It writes two packs, `AWS Architecture` (the service icons at 64 px, one subset for each category, and the groups and the categories) and `AWS Resources` (the resource icons, with the light and dark versions of the general ones side by side), each with a `pack.json` that says where the icons come from and the date of the package, and a `subset.json` per subset that gives each icon a name with spaces (`Amazon EC2`, for `Amazon-EC2`) and, for the services in `scripts/aws-icon-pack/terms.json`, search terms of our own (`s3`, `bucket` for the icon named `Amazon-Simple-Storage-Service`). Install each folder with View > Icon packs. Whether you may hand the built packs on is for AWS's terms to say, not ours.

## Making a pack

1. Make a folder named for the pack and a folder inside it for each group of icons.
2. Put the SVG files in the subset folders.
3. Add `pack.json` with at least a `name`, and an `ifMissing` text telling a colleague where to get the icons.
4. Install it with the manager, or copy the folder into `icon-packs`. To share it, copy the folder, or zip it.

A pack can hold icons you do not have the right to hand on. Check the terms of what you put in it before you share it.
