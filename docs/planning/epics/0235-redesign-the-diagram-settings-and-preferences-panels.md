# 0235: Redesign the Diagram settings and Preferences panels

## Status
In Progress (built 2026-12-16; waiting for the maintainer to try it). Raised 2026-12-15 by the maintainer: both panels are messy and hard to navigate.

## Goal
Make the two panels easy to find things in: someone looking for a setting knows which panel it is in, where in it, and whether it changes this diagram or their own copy of the app.

## Why
What the panels are today (2026-12-15):
- **Preferences** ([`PreferencesPanel.tsx`](../../../src/renderer/src/preferences/PreferencesPanel.tsx)) is one long column of about fifteen unrelated controls with no grouping: zoom limits, the hover card's size, isolate opacity, edge lead-in, max connection points, default edge routing, animate edges, portal mark, default font, startup scan, the AI menu, recent diagrams, drag-select, the selected edge colour, and the beta features at the end.
- **Diagram settings** ([`DiagramSettingsPanel.tsx`](../../../src/renderer/src/diagram-settings/DiagramSettingsPanel.tsx)) mixes two kinds of thing: overrides of a preference (max connection points, font), each with its own wording for "overridden or not", and settings that exist only in the diagram (the two label backgrounds, required tags, line bend presets, edge direction sets), some in collapsible sections and some not.
- The same setting sits in both (max connection points, font) with different wording, and nothing says which panel to look in. Settings that are also "settings" sit elsewhere again: style palettes, the default edge style, the legend and highlights.
- Both are narrow side panels with a long scroll, and neither can be searched.

The tiers themselves ([ADR 0052](../../decisions/0052-settings-ownership-tiers.md): the diagram's value, else the person's default, else the built-in one) are right; it is how they are shown that makes the panels hard to read.

## Inventory (2026-12-15)
Every place a person sets something that is not an element's own property:

| Where | What | Tier |
|---|---|---|
| Preferences panel | edge straight lead-in; default edge routing; animate edges; portal mark | Preferences (edges) |
| | zoom limits; isolate opacity; hover card size; drag-select; selected edge colour | Preferences (canvas and selection) |
| | default font; max connection points (both have a diagram override) | Preferences, overridable |
| | metamodels folder; scan for unsaved on startup; recent diagrams to remember; AI menu | Preferences (files, AI) |
| | beta features | Preferences |
| Style Palette panel | named palettes; canvas background; defaults for new elements | Preferences, in a panel of their own |
| View → Display | animate edges (again); minimap; zoom controls; mark crossings (this session only) | Preferences, as menu switches |
| Export image dialog | padding; transparent background; background colour; legend corner | Preferences, in the dialog |
| Diagram settings panel | label backgrounds (two); required tags; edge direction sets | Diagram only |
| | max connection points; font | Diagram override of a preference |
| | line bend presets | Diagram, with "set as my default" (a preference) |
| Floating panels | Highlights; Legend | Diagram only |

So "Preferences" is spread over five places and only the first holds what its name says; animate edges is in two. Two panels carry the same row twice with different words (max connection points, font).

## Questions for the design pass
- Group by topic (Canvas, Edges, Fonts, Files, AI, Beta) in one scroll, in tabs, or in a dialog with a list at the side? A side panel is narrow for fifteen groups.
- One search box over both panels, and an entry in the command palette for each setting?
- One way to show the tier of a setting that exists in both: "this diagram" with a "use my default" action, and the default shown beside it.
- Where do the settings that are their own panels today belong: style palettes, the default edge style, legend and highlights?
- Which Preferences are rarely touched and can sit under "Advanced"?
- Does it need an addendum to ADR 0052 (the maintainer decides; no ADR is written without a yes)?

## Decided with the maintainer (2026-12-16)
- Not a window over the canvas: the canvas stays in view while a setting changes, so it stays a panel in the dock.
- **One panel, two tabs**, Diagram settings and Preferences, replacing the two panels (they share one dock slot, so they were never side by side). Mock-up: tabs with icon and colour per tier (document and blue, person and violet), a short caption under each tab name, the longer wording in a tooltip.
- **Two menu entries stay**, Diagram settings and Preferences, each opening the panel on its tab; choosing the entry of the open tab closes it. Swapping between the tabs is one click.
- **Search sits in the panel's top bar**, between the title and the close button, and filters only the tab you are on. The other tab shows its match count on the tab. Rows are never shared between the tiers: a preference a diagram can override says so, and the diagram's row says "my default" or offers a reset.
- Wording: Diagram settings "change the diagram" (how it renders, connects and what it says); Preferences change how you interact with it and carry no meaning.
- **No setting changes tier or panel.** What is a Diagram setting today stays one, and what is a Preference stays one (the portal mark and the default font are Preferences: they change how a symbol or text is shown to the reader, not what it means). The palettes, the canvas background and defaults for new elements (Style Palette panel), the Display switches in the View menu and the image export options stay where they are; the mock-up's pulling them into the Preferences tab is dropped. The change is the one panel with two tabs, plus the headers, sections and shorter wording inside each tab.
- Open: animate edges is both a Preferences row and a View → Display switch today; leave as is unless the maintainer says otherwise.

## Tasks
- [x] An inventory: every setting in both panels (and the ones that live in other panels), its tier, its wording, and how often it is likely to be touched.
- [x] Mock-ups of two or three structures to choose from, on the real controls (as for 0225).
- [x] The design pass with the maintainer: structure, search, how the tier is shown, the wording (the open points are listed above).
- [x] Build it; keep every stored name and file field as it is (nothing here changes the file format or the saved preferences).
- [x] Tests for what moves, and the documentation that names the panels (the glossary, the changelog; the README of the examples still says "View, Diagram settings", which is still the menu item).

## Notes
- Tier colours (base.css, `--tier-*`) differ in lightness as well as hue; `tierColours.test.mjs` keeps at least 3:1 between them and against the panel in both themes. The tabs also differ in icon and caption, and the selected tab is bold and underlined.
- Not touched: the paragraphs inside the Required tags block (its own text), and the Style Palette panel, the View → Display switches and the export dialog, which stay where they are.
- Vocabulary stays: Properties, Diagram settings, Preferences, Views.
