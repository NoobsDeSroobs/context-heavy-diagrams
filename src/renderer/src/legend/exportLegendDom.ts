import type { IconRef } from '@shared/diagram'
import { installedIconOf } from '@shared/icons/iconRefs'
import { loadInstalledIconMarkup } from '../icons/installedIcons'
import { markerUrl } from '../edges/markerIds'
import { markerTrim } from '@shared/drawing/markerShapes'
import { LEGEND_BOX } from '@shared/drawing/metrics'
import { legendSwatchColor, type ExportLegendItem } from '@shared/legend/legendItems'
import { STENCIL_SWATCH_SIZE, stencilSwatchSvgFor } from '@shared/stencils/swatch'
import { dasharrayOf, dashPattern } from '@shared/styling/edgeDash'

type ResolvedIcon = { type: 'svg'; markup: string } | { type: 'img'; dataUrl: string }

function iconKey(icon: IconRef): string {
  if (icon.source === 'builtin') return `b:${icon.id}`
  return icon.source === 'custom' ? `c:${icon.path}` : `i:${icon.pack}:${icon.path}`
}

// Resolves every icon-kind legend entry up front — a pack's icons (the
// built-in Tabler ones too) load as cleaned SVG markup (inlined directly,
// same as IconSlotView);
// custom icons load as a data URL (an <img>, never inlined — an arbitrary
// user-supplied SVG could embed a script, same reasoning as IconSlotView).
// Needed because building the actual legend DOM (buildLegendElement,
// below) is synchronous — this resolves everything it might need before
// that, once, rather than each row loading independently.
export async function resolveLegendIconMarkup(
  items: ExportLegendItem[],
  diagramPath: string | null
): Promise<Map<string, ResolvedIcon>> {
  const result = new Map<string, ResolvedIcon>()
  await Promise.all(
    items.map(async (item) => {
      if (item.swatch.kind !== 'icon') return
      const icon = item.swatch.icon
      const key = iconKey(icon)
      if (result.has(key)) return
      const place = installedIconOf(icon)
      if (place) {
        const markup = await loadInstalledIconMarkup(place.pack, place.path)
        if (markup) result.set(key, { type: 'svg', markup })
      } else if (icon.source === 'custom' && diagramPath) {
        const dataUrl = await window.api.readIconAsDataUrl(diagramPath, icon.path)
        result.set(key, { type: 'img', dataUrl })
      }
    })
  )
  return result
}

// Resolves this app's own theme tokens (panel background/border/text —
// same ones AboutDialog/SettingsPanel use) to concrete computed colors, so
// the legend element built below can be fully self-styled with literal
// values rather than custom-property references. Needed because the
// element gets measured/rendered in more than one DOM location during
// export (see exportPng.ts) — baking in resolved colors up front means it
// looks identical everywhere it's temporarily mounted, rather than
// depending on which ancestor's CSS custom properties happen to be in
// scope at each location.
export function resolveLegendColors(probeParent: HTMLElement): {
  text: string
  background: string
  border: string
} {
  const probe = document.createElement('div')
  probe.style.cssText =
    'color: var(--color-text); background: var(--color-background-soft); border: 1px solid var(--ev-c-gray-2); position: fixed; visibility: hidden;'
  probeParent.appendChild(probe)
  const computed = getComputedStyle(probe)
  const resolved = {
    text: computed.color,
    background: computed.backgroundColor,
    border: computed.borderColor
  }
  probeParent.removeChild(probe)
  return resolved
}

const SVG_NS = 'http://www.w3.org/2000/svg'

const appTheme = (): 'light' | 'dark' =>
  document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark'

function buildSwatch(
  item: ExportLegendItem,
  iconMarkup: Map<string, ResolvedIcon>,
  // The column is wider when the legend has a behaviour in it (its swatch is larger, as in the panel).
  columnWidth: number
): HTMLElement {
  const wrapper = document.createElement('span')
  wrapper.style.cssText = `display: inline-flex; align-items: center; justify-content: center; width: ${columnWidth}px; min-height: ${LEGEND_BOX.rowHeight}px; flex: none;`

  const { swatch } = item
  if (swatch.kind === 'entity') {
    const dot = document.createElement('span')
    dot.style.cssText = `display: block; width: 14px; height: 14px; border-radius: 50%; background: ${legendSwatchColor(swatch, appTheme())};`
    wrapper.appendChild(dot)
    return wrapper
  }
  if (swatch.kind === 'stencil') {
    const theme = appTheme()
    const span = document.createElement('span')
    const { width, height } = STENCIL_SWATCH_SIZE
    span.style.cssText = `display: block; width: ${width}px; height: ${height}px;`
    span.innerHTML = stencilSwatchSvgFor(swatch.stencilKind, theme, swatch.state)
    // The drawing has its own fixed size; its viewBox scales it to the larger one.
    span.querySelector('svg')?.setAttribute('width', String(width))
    span.querySelector('svg')?.setAttribute('height', String(height))
    wrapper.appendChild(span)
    return wrapper
  }
  if (swatch.kind === 'highlight') {
    const chip = document.createElement('span')
    chip.style.cssText = `display: block; width: 16px; height: 12px; border-radius: 3px; background: ${swatch.color};`
    wrapper.appendChild(chip)
    return wrapper
  }
  if (swatch.kind === 'icon') {
    const resolved = iconMarkup.get(iconKey(swatch.icon))
    if (resolved?.type === 'svg') {
      const span = document.createElement('span')
      span.style.cssText = 'display: block; width: 20px; height: 20px;'
      span.innerHTML = resolved.markup
      // The icon's file may state a size of its own.
      span.querySelector('svg')?.setAttribute('width', '100%')
      span.querySelector('svg')?.setAttribute('height', '100%')
      wrapper.appendChild(span)
    } else if (resolved?.type === 'img') {
      const img = document.createElement('img')
      img.src = resolved.dataUrl
      img.style.cssText = 'display: block; width: 20px; height: 20px; object-fit: contain;'
      wrapper.appendChild(img)
    }
    return wrapper
  }
  // 'line'
  const svg = document.createElementNS(SVG_NS, 'svg')
  svg.setAttribute('viewBox', '0 0 28 16')
  svg.setAttribute('width', '28')
  svg.setAttribute('height', '16')
  // At most 3 thick, as in the legend panel: the heads scale with it and the swatch is one row.
  const strokeWidth = Math.min(3, Math.max(1, swatch.strokeWidth ?? 2))
  svg.style.overflow = 'visible'
  const line = document.createElementNS(SVG_NS, 'line')
  // The line stops short of the tip of a pointed head.
  line.setAttribute('x1', String(2 + markerTrim(swatch.startMarker, strokeWidth)))
  line.setAttribute('y1', '8')
  line.setAttribute('x2', String(26 - markerTrim(swatch.endMarker, strokeWidth)))
  line.setAttribute('y2', '8')
  line.setAttribute('stroke', legendSwatchColor(swatch, appTheme()))
  line.setAttribute('stroke-width', String(strokeWidth))
  line.setAttribute('stroke-linecap', 'round')
  const dash = dasharrayOf(dashPattern(swatch))
  if (dash) line.setAttribute('stroke-dasharray', dash)
  const startMarker = markerUrl(swatch.startMarker)
  const endMarker = markerUrl(swatch.endMarker)
  if (startMarker) line.setAttribute('marker-start', startMarker)
  if (endMarker) line.setAttribute('marker-end', endMarker)
  svg.appendChild(line)
  wrapper.appendChild(svg)
  return wrapper
}

// Builds a fully self-styled (no inherited/custom-property CSS — see
// resolveLegendColors above) legend box: one row per item, a swatch
// matching how that item's kind already renders elsewhere in this app
// (LegendSwatch for 'line'/'icon'/'entity', HighlightsPanel's swatch for
// 'highlight') plus its label. Detached — the caller positions/inserts it
// (exportPng.ts).
export function buildLegendElement(
  items: ExportLegendItem[],
  iconMarkup: Map<string, ResolvedIcon>,
  colors: { text: string; background: string; border: string }
): HTMLDivElement {
  const container = document.createElement('div')
  const { rowGap, padX, padY, radius, fontSize } = LEGEND_BOX
  container.style.cssText = `display: flex; flex-direction: column; gap: ${rowGap}px; padding: ${padY}px ${padX}px; border-radius: ${radius}px; background: ${colors.background}; border: 1px solid ${colors.border}; color: ${colors.text}; font: ${fontSize}px/1.4 -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; width: max-content;`

  const columnWidth = items.some((item) => item.swatch.kind === 'stencil')
    ? Math.max(LEGEND_BOX.swatchWidth, STENCIL_SWATCH_SIZE.width)
    : LEGEND_BOX.swatchWidth
  for (const item of items) {
    const row = document.createElement('div')
    row.style.cssText = `display: flex; align-items: center; gap: ${LEGEND_BOX.swatchGap}px;`
    row.appendChild(buildSwatch(item, iconMarkup, columnWidth))
    const label = document.createElement('span')
    label.textContent = item.label
    row.appendChild(label)
    container.appendChild(row)
  }

  return container
}
