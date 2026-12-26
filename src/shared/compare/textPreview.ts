// A few lines showing what changed between two versions of a text (a Note): the lines that
// differ, each long one cut just before its difference. A preview to see that something changed
// and roughly what, not a diff; git does the real one.

const MAX_LINES = 6
const MAX_WIDTH = 80
// A difference this far into a line would be cut off, so the line starts a little before it.
const FAR = 30
const LEAD = 15
// Past this many pairs of lines, a run is not compared line by line: the table gets too big.
const MAX_CELLS = 4_000_000

function clip(line: string): string {
  const text = line.trim()
  return text.length > MAX_WIDTH ? `${text.slice(0, MAX_WIDTH - 1)}…` : text
}

function lines(text: string): string[] {
  return text.replace(/\r\n/g, '\n').split('\n')
}

// Same text apart from line endings: not a change (git may have converted them).
export function sameText(before: string, after: string): boolean {
  return lines(before).join('\n') === lines(after).join('\n')
}

function sharedStart(a: string, b: string): number {
  let at = 0
  while (at < a.length && a[at] === b[at]) at += 1
  return at
}

// Both sides of a change from where they can be told apart: whole when they differ early, else
// from a word shortly before the difference.
export function fromDifference(before: string, after: string): [string, string] {
  const at = sharedStart(before, after)
  if (at <= FAR) return [before, after]
  const word = before.lastIndexOf(' ', at - LEAD) + 1
  const from = word > 0 && at - word <= FAR ? word : at - LEAD
  return [`…${before.slice(from)}`, `…${after.slice(from)}`]
}

// A run of lines that differ, between lines both versions have.
interface Run {
  was: string[]
  now: string[]
}

// The runs that differ, in order, by the longest common subsequence of the lines.
function runs(before: string[], after: string[]): Run[] {
  let start = 0
  while (start < before.length && start < after.length && before[start] === after[start]) start += 1
  let endWas = before.length
  let endNow = after.length
  while (endWas > start && endNow > start && before[endWas - 1] === after[endNow - 1]) {
    endWas -= 1
    endNow -= 1
  }
  const was = before.slice(start, endWas)
  const now = after.slice(start, endNow)
  if (was.length * now.length > MAX_CELLS) return [{ was, now }]

  // common[i][j]: how many lines was from i and now from j still share.
  const common = Array.from({ length: was.length + 1 }, () => new Uint32Array(now.length + 1))
  for (let i = was.length - 1; i >= 0; i--) {
    for (let j = now.length - 1; j >= 0; j--) {
      common[i][j] =
        was[i] === now[j] ? common[i + 1][j + 1] + 1 : Math.max(common[i + 1][j], common[i][j + 1])
    }
  }
  const found: Run[] = []
  let run: Run | undefined
  let i = 0
  let j = 0
  while (i < was.length || j < now.length) {
    if (i < was.length && j < now.length && was[i] === now[j]) {
      run = undefined
      i += 1
      j += 1
      continue
    }
    if (!run) found.push((run = { was: [], now: [] }))
    if (j >= now.length || (i < was.length && common[i + 1][j] >= common[i][j + 1])) {
      run.was.push(was[i++])
    } else {
      run.now.push(now[j++])
    }
  }
  return found
}

// An old line and what it became; either side may be missing.
type Pair = [string | undefined, string | undefined]

// A line is paired with the new line that starts the same way for longest, so one added between
// two edits does not put them out of step; the rest are paired in order.
function pairs({ was, now }: Run): Pair[] {
  const found: Pair[] = []
  let waiting: string[] = []
  let next = 0
  const pairUpTo = (end: number): void => {
    const added = now.slice(next, end)
    for (let i = 0; i < Math.max(waiting.length, added.length); i++) {
      found.push([waiting[i], added[i]])
    }
    waiting = []
  }
  for (const line of was) {
    let best = -1
    let longest = FAR
    for (let k = next; k < now.length; k++) {
      const shared = sharedStart(line, now[k])
      if (shared > longest) {
        best = k
        longest = shared
      }
    }
    if (best < 0) {
      waiting.push(line)
      continue
    }
    pairUpTo(best)
    found.push([line, now[best]])
    next = best + 1
  }
  pairUpTo(now.length)
  return found
}

function shown([before, after]: Pair): string[] {
  if (before === undefined) return [`+ ${clip(after ?? '')}`]
  if (after === undefined) return [`− ${clip(before)}`]
  const [was, now] = fromDifference(before.trim(), after.trim())
  return [`− ${clip(was)}`, `+ ${clip(now)}`]
}

// `− old` and `+ new` for each changed line, at most `max` lines of them, then how many more
// there were. An old line and its new one are never split.
export function previewTextChange(before: string, after: string, max = MAX_LINES): string[] {
  const filled = (line: string): boolean => line.trim() !== ''
  const changed = runs(lines(before), lines(after)).flatMap((run) =>
    pairs({ was: run.was.filter(filled), now: run.now.filter(filled) })
  )
  const preview: string[] = []
  let hidden = 0
  for (const pair of changed) {
    const next = shown(pair)
    if (hidden === 0 && preview.length + next.length <= max) preview.push(...next)
    else hidden += next.length
  }
  if (hidden > 0) preview.push(`… ${hidden} more changed line${hidden === 1 ? '' : 's'}`)
  return preview
}
