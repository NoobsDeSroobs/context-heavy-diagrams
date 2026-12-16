// The mark every export carries, so a later export can tell a file it made from a file a person
// wrote (ADR 0109: a write never replaces what a person made). SVG has an attribute on its root, an
// HTML page a generator meta tag, a draw.io file its host, a PNG a text chunk. Pure: bytes in and out.

export const MADE_WITH = 'Context-Heavy Diagrams'

export type ExportFormat = 'svg' | 'png' | 'drawio' | 'html'

// Put on the root <svg> by the SVG renderer.
export const SVG_MARK_ATTRIBUTE = `data-made-with="${MADE_WITH}"`
// Put in the <head> by the HTML renderer.
export const HTML_MARK_TAG = `<meta name="generator" content="${MADE_WITH}">`
// The draw.io writer's own `host`.
export const DRAWIO_MARK = `host="${MADE_WITH}"`

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]
const encoder = new TextEncoder()

let crcTable: Uint32Array | undefined
function crc32(bytes: Uint8Array): number {
  if (!crcTable) {
    crcTable = new Uint32Array(256)
    for (let n = 0; n < 256; n += 1) {
      let c = n
      for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
      crcTable[n] = c >>> 0
    }
  }
  let crc = 0xffffffff
  for (const byte of bytes) crc = crcTable[(crc ^ byte) & 0xff] ^ (crc >>> 8)
  return (crc ^ 0xffffffff) >>> 0
}

function chunk(type: string, data: Uint8Array): Uint8Array {
  const out = new Uint8Array(12 + data.length)
  const view = new DataView(out.buffer)
  view.setUint32(0, data.length)
  out.set(encoder.encode(type), 4)
  out.set(data, 8)
  view.setUint32(8 + data.length, crc32(out.subarray(4, 8 + data.length)))
  return out
}

function isPng(bytes: Uint8Array): boolean {
  return PNG_SIGNATURE.every((b, i) => bytes[i] === b)
}

// The PNG with a `Software` text chunk straight after its header chunk. A file that is not a PNG is
// returned as it is.
export function addPngMark(png: Uint8Array): Uint8Array {
  if (!isPng(png) || png.length < 33) return png
  const text = chunk('tEXt', encoder.encode(`Software\0${MADE_WITH}`))
  // The signature is 8 bytes and IHDR is 25 (length, type, 13 bytes of data, crc).
  const out = new Uint8Array(png.length + text.length)
  out.set(png.subarray(0, 33))
  out.set(text, 33)
  out.set(png.subarray(33), 33 + text.length)
  return out
}

function pngHasMark(png: Uint8Array): boolean {
  if (!isPng(png)) return false
  const view = new DataView(png.buffer, png.byteOffset, png.byteLength)
  const wanted = `Software\0${MADE_WITH}`
  let at = 8
  while (at + 12 <= png.length) {
    const length = view.getUint32(at)
    const type = String.fromCharCode(...png.subarray(at + 4, at + 8))
    if (type === 'IDAT' || type === 'IEND') return false
    if (type === 'tEXt' && at + 8 + length <= png.length) {
      const body = new TextDecoder().decode(png.subarray(at + 8, at + 8 + length))
      if (body === wanted) return true
    }
    at += 12 + length
  }
  return false
}

// Whether a file's bytes carry the mark of the format. The mark sits at the start (the root tag, the
// head, the first element), so only the first part of a text file is read.
export function hasExportMark(format: ExportFormat, bytes: Uint8Array): boolean {
  if (format === 'png') return pngHasMark(bytes)
  const head = new TextDecoder().decode(bytes.subarray(0, 4096))
  if (format === 'svg') return head.includes(SVG_MARK_ATTRIBUTE)
  if (format === 'html') return head.includes(HTML_MARK_TAG)
  return head.includes(DRAWIO_MARK)
}
