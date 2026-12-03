// Whether the pack that comes with the app is newer than the installed one. A pack's `version` is
// free text (docs/icon-packs.md), so only a plain dotted number (`5.3.1`, optionally followed by
// anything, as in `5.3.1-beta`) is compared; the app never guesses at another form.

function numbers(version: string): number[] | null {
  const match = /^\s*v?(\d+(?:\.\d+)*)/.exec(version)
  return match ? match[1].split('.').map(Number) : null
}

// True when `offered` is a higher dotted number than `installed`. An installed pack with no version
// at all counts as older, so the person can bring it up to date once; one with text that is not a
// number is never offered anything, since the app cannot tell what it is.
export function isNewerVersion(offered: string, installed: string): boolean {
  const next = numbers(offered)
  if (next === null) return false
  if (installed.trim() === '') return true
  const current = numbers(installed)
  if (current === null) return false
  for (let i = 0; i < Math.max(next.length, current.length); i++) {
    const a = next[i] ?? 0
    const b = current[i] ?? 0
    if (a !== b) return a > b
  }
  return false
}
