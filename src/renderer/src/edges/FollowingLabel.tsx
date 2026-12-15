import { useId, type CSSProperties, type MouseEvent } from 'react'
import { followingStrokes, type FollowingLayout } from '@shared/edges/followingLabel'

interface FollowingLabelProps {
  layout: FollowingLayout
  fontSize: number
  fontWeight?: string
  fontFamily?: string
  // The text colour, as the horizontal label's CSS colour.
  color: string
  onDoubleClick: (event: MouseEvent) => void
}

// An edge label that follows its edge: the text bent along the path, on a background that wraps the
// letters (the text stroked thick in the background colour, a slightly thicker stroke in the border
// colour under it). Every style is inline, not from a class: the PNG export clones the page and
// copies computed styles onto HTML elements only, so a class inside an SVG would be lost there.
export default function FollowingLabel({
  layout,
  fontSize,
  fontWeight,
  fontFamily,
  color,
  onDoubleClick
}: FollowingLabelProps): React.JSX.Element {
  const pathId = `following-${useId().replace(/[^A-Za-z0-9]/g, '')}`
  const { box } = layout
  const strokes = followingStrokes(fontSize)
  const base: CSSProperties = {
    fontSize,
    ...(fontWeight ? { fontWeight } : {}),
    ...(fontFamily ? { fontFamily } : {}),
    textAnchor: 'middle',
    whiteSpace: 'pre'
  }
  const stroked = (
    stroke: string,
    width: number,
    pointerEvents: 'all' | 'none'
  ): CSSProperties => ({
    ...base,
    fill: 'none',
    stroke,
    strokeWidth: width,
    strokeLinejoin: 'round',
    strokeLinecap: 'round',
    pointerEvents
  })
  // One <text> per run, each anchored at the middle of its own path (a step edge has several).
  const layer = (style: CSSProperties): React.JSX.Element[] =>
    layout.runs.map((run, i) => (
      <text key={i} style={style}>
        <textPath href={`#${pathId}-${i}`} startOffset={run.startOffset}>
          <tspan dy={layout.dy}>{run.text}</tspan>
        </textPath>
      </text>
    ))
  return (
    <svg
      width={box.width}
      height={box.height}
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      style={{ display: 'block', overflow: 'visible', pointerEvents: 'none' }}
    >
      <defs>
        {layout.runs.map((run, i) => (
          <path key={i} id={`${pathId}-${i}`} d={run.d} />
        ))}
      </defs>
      <g onDoubleClick={onDoubleClick} style={{ cursor: 'text' }}>
        {layer(stroked('var(--ev-c-gray-2)', strokes.border, 'all'))}
        {layer(stroked('var(--color-background-soft)', strokes.background, 'none'))}
        {layer({ ...base, fill: color, stroke: 'none', pointerEvents: 'none' })}
      </g>
    </svg>
  )
}
