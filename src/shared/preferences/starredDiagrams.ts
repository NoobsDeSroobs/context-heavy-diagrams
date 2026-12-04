// Starred diagrams: absolute paths the person has starred in File -> Recent Diagrams. A starred
// diagram stays in that list however many others are opened, is not counted against the list's
// limit and is not cleared by Clear Recent; only unstarring it removes it. Per machine, in the
// preferences, never in the diagram file.

// Stars the path, or unstars it when it is starred already. A new star goes last.
export function toggleStarred(list: readonly string[] | undefined, path: string): string[] {
  const current = list ?? []
  return current.includes(path) ? current.filter((p) => p !== path) : [...current, path]
}

export function isStarred(list: readonly string[] | undefined, path: string): boolean {
  return (list ?? []).includes(path)
}

// What File -> Recent Diagrams lists: the starred paths first, in the order they were starred, then
// the recent ones that are not starred, most recent first and cut to `limit` (the starred ones
// do not use it up).
export function recentMenuEntries(
  recent: readonly string[] | undefined,
  starred: readonly string[] | undefined,
  limit: number
): { starred: string[]; recent: string[] } {
  const stars = [...new Set(starred ?? [])]
  const isStar = new Set(stars)
  const rest = [...new Set(recent ?? [])].filter((p) => !isStar.has(p))
  return { starred: stars, recent: rest.slice(0, Math.max(1, limit)) }
}
