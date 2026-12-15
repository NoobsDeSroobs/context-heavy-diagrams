import { useId, type CSSProperties, type MouseEvent } from 'react'
import { followingStrokes, type FollowingLayout } from '@shared/edges/followingLabel'

interface FollowingLabelProps {
  layout: FollowingLayout
  text: string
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
  text,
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
  const run = (
    <textPath href={`#${pathId}`} startOffset={layout.startOffset}>
      <tspan dy={layout.dy}>{text}</tspan>
    </textPath>
  )
  return (
    <svg
      width={box.width}
      height={box.height}
      viewBox={`${box.x} ${box.y} ${box.width} ${box.height}`}
      style={{ display: 'block', overflow: 'visible', pointerEvents: 'none' }}
    >
      <defs>
        <path id={pathId} d={layout.d} />
      </defs>
      <g onDoubleClick={onDoubleClick} style={{ cursor: 'text' }}>
        <text style={stroked('var(--ev-c-gray-2)', strokes.border, 'all')}>{run}</text>
        <text style={stroked('var(--color-background-soft)', strokes.background, 'none')}>
          {run}
        </text>
        <text style={{ ...base, fill: color, stroke: 'none', pointerEvents: 'none' }}>{run}</text>
      </g>
    </svg>
  )
}
