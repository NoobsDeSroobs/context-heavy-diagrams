// Keeps the ids of installed icons from meeting each other (ADR 0188). The cleaner writes a mark in
// front of every id and every reference to one; each drawing of an icon (on the canvas, in the picker,
// in an export) replaces the marks with a prefix of its own, so a gradient or a clip path of one
// drawing is never taken for that of another. Plain text work, so the app and the command line share it.

// Stands for the id prefix in cleaned markup. Anything else in the file that equals it is replaced
// by a prefix made of safe characters too, which does no harm.
export const ID_MARK = '\u0001'

// A short, stable number for a text (FNV-1a), to tell two places apart that read alike once the
// characters an id cannot hold are replaced (`EC2` and `ec2` are two files on Linux).
function shortHash(text: string): string {
  let hash = 0x811c9dc5
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i)
    hash = Math.imul(hash, 0x01000193) >>> 0
  }
  return hash.toString(36)
}

// The prefix of one drawing of one icon: the icon's place in its pack, a hash of that place, and a
// number the caller keeps unique per drawing, so the same icon on the canvas and in the picker does
// not repeat its ids (a gradient defined in a hidden element would not work from another place).
export function iconIdPrefix(place: string, use: number): string {
  const text = place.replace(/[^A-Za-z0-9_-]+/g, '_').slice(0, 40)
  return `ic-${text}-${shortHash(place)}-${use}-`
}

export function isolateIcon(cleaned: string, place: string, use: number): string {
  return cleaned.split(ID_MARK).join(iconIdPrefix(place, use))
}
