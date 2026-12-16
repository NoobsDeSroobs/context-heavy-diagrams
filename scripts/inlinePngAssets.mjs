// An esbuild plugin for the bundles that can draw a PNG (`chd export`, the MCP server): swaps
// src/cli/pngAssets.ts, which reads the renderer's WebAssembly and the font from disk, for a module
// with the same bytes inside, so each bundle stays one file with nothing beside it. Shared by
// scripts/build-cli.mjs and scripts/build-extension.mjs.
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const FONT_FILES = ['Inter-Regular.ttf', 'Inter-Bold.ttf']

// The renderer's loader can fetch its WebAssembly from a URL. It is always started from bytes here,
// and the app makes no network request (ADR 0113), so that branch is cut out of the bundle; the
// offline test then finds no fetch() in what ships. A new version of the package that words it
// differently fails the build instead of shipping a network call.
const FETCH_BRANCH = 'input = fetch(input);'

export const inlinePngAssets = {
  name: 'inline-png-assets',
  setup(build) {
    build.onLoad({ filter: /@resvg[\\/]resvg-wasm[\\/]index\.mjs$/ }, (args) => {
      const source = readFileSync(args.path, 'utf-8')
      if (!source.includes(FETCH_BRANCH)) {
        throw new Error(
          '@resvg/resvg-wasm changed: its fetch branch is not where the build cuts it out'
        )
      }
      return {
        loader: 'js',
        contents: source.replace(
          FETCH_BRANCH,
          'throw new Error("the renderer is started from bytes, never from a URL");'
        )
      }
    })
    build.onLoad({ filter: /src[\\/]cli[\\/]pngAssets\.ts$/ }, () => {
      const require = createRequire(import.meta.url)
      const b64 = (file) => readFileSync(file).toString('base64')
      const wasm = b64(require.resolve('@resvg/resvg-wasm/index_bg.wasm'))
      const fonts = FONT_FILES.map((name) => b64(join(root, 'resources', 'fonts', name)))
      return {
        loader: 'ts',
        contents: `const bytes = (b64: string): Uint8Array => Uint8Array.from(Buffer.from(b64, 'base64'))
export interface PngAssets { wasm: Uint8Array; fonts: Uint8Array[] }
const WASM = ${JSON.stringify(wasm)}
const FONTS = ${JSON.stringify(fonts)}
export function loadPngAssets(): PngAssets {
  return { wasm: bytes(WASM), fonts: FONTS.map(bytes) }
}`
      }
    })
  }
}
