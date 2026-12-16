import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'

// What a PNG export needs besides code: the renderer's WebAssembly and the font it draws text in
// (it cannot read the fonts of the computer). Read from disk here, which is what a source checkout
// and the tests use; the bundles of `chd export` and the MCP server swap this module for one with
// the bytes inside (scripts/inlinePngAssets.mjs), so they stay one file with nothing beside them.
export interface PngAssets {
  wasm: Uint8Array
  fonts: Uint8Array[]
}

export function loadPngAssets(): PngAssets {
  const require = createRequire(import.meta.url)
  const font = (name: string): Uint8Array =>
    readFileSync(new URL(`../../resources/fonts/${name}`, import.meta.url))
  return {
    wasm: readFileSync(require.resolve('@resvg/resvg-wasm/index_bg.wasm')),
    fonts: [font('Inter-Regular.ttf'), font('Inter-Bold.ttf')]
  }
}
