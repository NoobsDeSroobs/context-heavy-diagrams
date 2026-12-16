import { initWasm, Resvg } from '@resvg/resvg-wasm'
import { addPngMark } from '../shared/export/exportMark.ts'
import { loadPngAssets } from './pngAssets.ts'

// The longest side of a PNG, in pixels: a larger drawing is scaled down to it, so an image that goes
// into an answer stays a size a client can show.
export const MAX_PNG_SIDE = 4096

// The family the bundled font is known as; any family the SVG names that is not here falls back to it.
const FONT_FAMILY = 'Inter'

let ready: Promise<void> | undefined

export interface PngResult {
  png: Uint8Array
  width: number
  height: number
  // The drawing was larger than MAX_PNG_SIDE and was scaled down.
  scaledDown: boolean
}

// An SVG as a PNG carrying the export mark. Text is drawn in the bundled font, so a diagram's own
// font looks different here than in the SVG or the app. Offline: the renderer is WebAssembly started
// from bytes, never fetched.
export async function renderPng(svg: string): Promise<PngResult> {
  const assets = loadPngAssets()
  ready ??= initWasm(assets.wasm)
  await ready
  const font = {
    fontBuffers: assets.fonts,
    loadSystemFonts: false,
    defaultFontFamily: FONT_FAMILY,
    sansSerifFamily: FONT_FAMILY,
    serifFamily: FONT_FAMILY,
    monospaceFamily: FONT_FAMILY
  }
  const probe = new Resvg(svg, { font })
  const { width, height } = probe
  probe.free()
  const longest = Math.max(width, height)
  const scaledDown = longest > MAX_PNG_SIDE
  const resvg = new Resvg(svg, {
    font,
    ...(scaledDown
      ? {
          fitTo: {
            mode: width >= height ? ('width' as const) : ('height' as const),
            value: MAX_PNG_SIDE
          }
        }
      : {})
  })
  try {
    const image = resvg.render()
    try {
      return {
        png: addPngMark(image.asPng()),
        width: image.width,
        height: image.height,
        scaledDown
      }
    } finally {
      image.free()
    }
  } finally {
    resvg.free()
  }
}
