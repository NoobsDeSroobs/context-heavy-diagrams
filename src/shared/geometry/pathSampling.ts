// Geometry of an SVG path string without a DOM: the paths this app draws use only the absolute
// commands M, L, C, Q and Z (edgePath.ts, bendablePath.ts, orthogonalPath.ts), so a small parser is
// enough. The SVG export (ADR 0124) uses it to put an edge label at a fraction of the path's length
// and to find the extent of the drawing; on screen the browser measures the same string.

export interface Point {
  x: number
  y: number
}

const CURVE_STEPS = 24

// The path flattened to a polyline: each curve becomes CURVE_STEPS straight pieces.
export function flattenPath(d: string): Point[] {
  const tokens = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []
  const points: Point[] = []
  let command = ''
  let i = 0
  let start: Point | undefined
  const number = (): number => Number(tokens[i++])
  while (i < tokens.length) {
    const token = tokens[i]
    if (/^[MLCQZ]$/i.test(token)) {
      command = token.toUpperCase()
      i += 1
      if (command === 'Z' && start) points.push({ ...start })
      continue
    }
    const current = points[points.length - 1]
    if (command === 'M' || command === 'L') {
      const point = { x: number(), y: number() }
      if (command === 'M') start = point
      points.push(point)
      command = 'L'
    } else if (command === 'C' && current) {
      const c1 = { x: number(), y: number() }
      const c2 = { x: number(), y: number() }
      const end = { x: number(), y: number() }
      for (let s = 1; s <= CURVE_STEPS; s++) {
        const t = s / CURVE_STEPS
        const u = 1 - t
        points.push({
          x:
            u * u * u * current.x + 3 * u * u * t * c1.x + 3 * u * t * t * c2.x + t * t * t * end.x,
          y: u * u * u * current.y + 3 * u * u * t * c1.y + 3 * u * t * t * c2.y + t * t * t * end.y
        })
      }
    } else if (command === 'Q' && current) {
      const c = { x: number(), y: number() }
      const end = { x: number(), y: number() }
      for (let s = 1; s <= CURVE_STEPS; s++) {
        const t = s / CURVE_STEPS
        const u = 1 - t
        points.push({
          x: u * u * current.x + 2 * u * t * c.x + t * t * end.x,
          y: u * u * current.y + 2 * u * t * c.y + t * t * end.y
        })
      }
    } else {
      // A number with no command to use it on: not a path this app writes.
      i += 1
    }
  }
  return points
}

const round3 = (n: number): number => Math.round(n * 1000) / 1000

// The same path drawn from its end to its start (M, L, C and Q only; one subpath). A path with a Z
// or a second M comes back as its flattened polyline reversed.
export function reversePath(d: string): string {
  const tokens = d.match(/[MLCQZ]|-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []
  const nodes: Point[] = []
  const segments: { command: 'L' | 'C' | 'Q'; controls: Point[] }[] = []
  let command = ''
  let i = 0
  const point = (): Point => ({ x: Number(tokens[i++]), y: Number(tokens[i++]) })
  let simple = true
  while (i < tokens.length && simple) {
    const token = tokens[i]
    if (/^[MLCQZ]$/i.test(token)) {
      command = token.toUpperCase()
      i += 1
      if (command === 'Z' || (command === 'M' && nodes.length > 0)) simple = false
      continue
    }
    if (command === 'M' || command === 'L') {
      nodes.push(point())
      if (command === 'M') command = 'L'
      else segments.push({ command: 'L', controls: [] })
    } else if (command === 'C') {
      const controls = [point(), point()]
      nodes.push(point())
      segments.push({ command: 'C', controls })
    } else if (command === 'Q') {
      const controls = [point()]
      nodes.push(point())
      segments.push({ command: 'Q', controls })
    } else {
      simple = false
    }
  }
  if (!simple || nodes.length === 0) {
    const flat = flattenPath(d).reverse()
    return flat.map((p, n) => `${n === 0 ? 'M' : 'L'}${round3(p.x)},${round3(p.y)}`).join(' ')
  }
  const at = (p: Point): string => `${round3(p.x)},${round3(p.y)}`
  let out = `M${at(nodes[nodes.length - 1])}`
  for (let s = segments.length - 1; s >= 0; s--) {
    const { command: c, controls } = segments[s]
    out +=
      c === 'L'
        ? ` L${at(nodes[s])}`
        : ` ${c}${[...controls].reverse().map(at).join(' ')} ${at(nodes[s])}`
  }
  return out
}

// The inverse of pointAtRatio: the fraction (0-1) of the path's length at the point of the path
// nearest to `target`. Dragging an edge label uses it. A path that doubles back over
// itself has several answers; the first of equal distance wins.
export function ratioNearest(d: string, target: Point): number {
  const points = flattenPath(d)
  let total = 0
  let bestDistance = Infinity
  let bestAlong = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]
    const dx = points[i].x - a.x
    const dy = points[i].y - a.y
    const length = Math.hypot(dx, dy)
    const f =
      length === 0
        ? 0
        : Math.max(
            0,
            Math.min(1, ((target.x - a.x) * dx + (target.y - a.y) * dy) / (length * length))
          )
    const distance = Math.hypot(target.x - (a.x + dx * f), target.y - (a.y + dy * f))
    if (distance < bestDistance) {
      bestDistance = distance
      bestAlong = total + length * f
    }
    total += length
  }
  return total === 0 ? 0.5 : bestAlong / total
}

// The point at `ratio` (0-1) of the path's length, like SVGGeometryElement.getPointAtLength, with
// the length taken along the flattened polyline.
export function pointAtRatio(d: string, ratio: number): Point {
  const points = flattenPath(d)
  if (points.length === 0) return { x: 0, y: 0 }
  const lengths: number[] = [0]
  for (let i = 1; i < points.length; i++) {
    lengths.push(
      lengths[i - 1] + Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y)
    )
  }
  const total = lengths[lengths.length - 1]
  const target = Math.max(0, Math.min(1, ratio)) * total
  if (total === 0) return points[0]
  for (let i = 1; i < points.length; i++) {
    if (lengths[i] >= target) {
      const span = lengths[i] - lengths[i - 1]
      const f = span === 0 ? 0 : (target - lengths[i - 1]) / span
      return {
        x: points[i - 1].x + (points[i].x - points[i - 1].x) * f,
        y: points[i - 1].y + (points[i].y - points[i - 1].y) * f
      }
    }
  }
  return points[points.length - 1]
}
