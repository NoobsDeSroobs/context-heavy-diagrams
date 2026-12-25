// The icons a drawing made without the app needs, read from disk: for `chd export`, `chd diff`'s
// page and the MCP server's tools for both.
import { existsSync, readFileSync } from 'node:fs'
import { extname, join } from 'node:path'
import type { DiagramFile } from '../shared/diagram/index.ts'
import { containedPath } from '../main/containedPath.ts'
import { cleanIcon } from '../shared/icons/cleanIcon.ts'
import { installedIconOf } from '../shared/icons/iconRefs.ts'
import { iconName } from '../shared/icons/names.ts'
import { iconPlace } from '../shared/icons/pack.ts'
import { collectIconRefs, iconKey, type IconAsset } from '../shared/export/renderDiagram.ts'
import type { ExportLegendItem } from '../shared/legend/legendItems.ts'

const MAX_ICON_BYTES = 2_000_000

export interface ExportEnv {
  // Folder of the bundled built-in icons (Tabler's `icons/outline`), if this install has them.
  iconDir?: string
}

// An icon of a pack, as the app draws it: its file cleaned by the same function (ADR 0188), still
// with the marks the export numbers the ids at. Undefined, with a warning, when it cannot be had.
function svgAsset(
  svg: string,
  place: string,
  warn: (message: string) => void
): IconAsset | undefined {
  const markup = cleanIcon(svg)
  if (markup === null) {
    warn(`icon '${place}' skipped: not a drawable SVG`)
    return undefined
  }
  return { kind: 'svg', markup, place }
}

// Icons the diagram names, read from disk. A built-in icon comes from the bundled Tabler set, an
// installed one from the icon-packs folder when --icon-packs gives it; both are cleaned as the app
// cleans them, so the export looks as the app does. A custom icon is a path stored in the diagram,
// which is untrusted (ADR 0115) and ends up inside a file that gets shared, so it must stay inside
// the diagram's folder and be a PNG or SVG; the app's own read-only display follows outside paths,
// an exported file must not carry them away. An icon that cannot be read is left out of the image.
export async function loadIcons(
  diagram: DiagramFile,
  diagramDir: string,
  legendItems: ExportLegendItem[],
  env: ExportEnv,
  iconPacks: string | undefined,
  warn: (message: string) => void
): Promise<Map<string, IconAsset>> {
  const icons = new Map<string, IconAsset>()
  let packFolders: Map<string, string> | undefined
  for (const icon of collectIconRefs(diagram, legendItems)) {
    try {
      if (icon.source === 'builtin') {
        if (!env.iconDir || !/^[a-z0-9-]+$/.test(icon.id)) continue
        const file = join(env.iconDir, `${icon.id}.svg`)
        const place = installedIconOf(icon)
        if (existsSync(file) && place) {
          const asset = svgAsset(
            readFileSync(file, 'utf-8'),
            iconPlace(place.pack, place.path),
            warn
          )
          if (asset) icons.set(iconKey(icon), asset)
        }
        continue
      }
      if (icon.source === 'installed') {
        const place = iconPlace(icon.pack, icon.path)
        if (!iconPacks) {
          warn(`icon '${place}' skipped: give --icon-packs <folder> to draw installed icons`)
          continue
        }
        // Loaded only here: the pack store reaches the app's "@shared" alias, which a plain Node
        // run of the server's tests does not have, and an export without installed icons needs none.
        const { packFoldersByName, readPackIcon } = await import('../main/icons/packStore.ts')
        packFolders ??= await packFoldersByName(iconPacks)
        const folder = packFolders.get(icon.pack)
        if (folder === undefined) {
          warn(`icon '${place}' skipped: no pack named '${icon.pack}' in '${iconPacks}'`)
          continue
        }
        const read = await readPackIcon(iconPacks, folder, icon.path)
        if (!read.ok) {
          warn(
            `icon '${place}' skipped: ${read.reason === 'no-icon' ? 'no such icon in the pack' : read.reason}`
          )
          continue
        }
        const asset = svgAsset(read.svg, place, warn)
        if (asset) icons.set(iconKey(icon), asset)
        continue
      }
      const full = containedPath(diagramDir, icon.path)
      const ext = extname(icon.path).toLowerCase()
      if (!full || (ext !== '.png' && ext !== '.svg')) {
        warn(`icon '${icon.path}' skipped: not a PNG or SVG inside the diagram's folder`)
        continue
      }
      const bytes = readFileSync(full)
      if (bytes.length > MAX_ICON_BYTES) {
        warn(`icon '${icon.path}' skipped: larger than ${MAX_ICON_BYTES} bytes`)
        continue
      }
      const mime = ext === '.png' ? 'image/png' : 'image/svg+xml'
      icons.set(iconKey(icon), {
        kind: 'image',
        dataUrl: `data:${mime};base64,${bytes.toString('base64')}`
      })
    } catch {
      warn(`icon '${iconName(icon)}' skipped: not readable`)
    }
  }
  return icons
}
