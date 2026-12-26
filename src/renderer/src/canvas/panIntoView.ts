import type { Edge, Node, ReactFlowInstance } from '@xyflow/react'
import { absolutePosition } from '../nodes/nodePosition'

export interface FlowBox {
  x: number
  y: number
  width: number
  height: number
}

// The part of the canvas these elements take up, in flow coordinates; an edge takes up the two
// elements it joins. Null when none of them is there.
export function boxAround(
  nodeIds: readonly string[],
  edgeIds: readonly string[],
  nodes: Node[],
  edges: Edge[]
): FlowBox | null {
  const byId = new Map(nodes.map((n) => [n.id, n]))
  const ends = edges.filter((e) => edgeIds.includes(e.id)).flatMap((e) => [e.source, e.target])
  const boxes = [...nodeIds, ...ends].flatMap((id) => {
    const node = byId.get(id)
    if (!node) return []
    const at = absolutePosition(node, byId)
    const width = node.measured?.width ?? node.width ?? 0
    const height = node.measured?.height ?? node.height ?? 0
    return [{ x: at.x, y: at.y, right: at.x + width, bottom: at.y + height }]
  })
  if (boxes.length === 0) return null
  const x = Math.min(...boxes.map((b) => b.x))
  const y = Math.min(...boxes.map((b) => b.y))
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.right)) - x,
    height: Math.max(...boxes.map((b) => b.bottom)) - y
  }
}

// Moves the view to a box that is not fully in it, keeping the zoom; one already in view leaves the
// view alone. A box too big for the view at this zoom is zoomed out to, when asked for.
export function panIntoView(
  rfInstance: ReactFlowInstance,
  box: FlowBox,
  { zoomOutToFit = false }: { zoomOutToFit?: boolean } = {}
): void {
  const pane = document.querySelector('.react-flow')?.getBoundingClientRect()
  if (!pane || pane.width <= 0 || pane.height <= 0) return
  const topLeft = rfInstance.flowToScreenPosition({ x: box.x, y: box.y })
  const bottomRight = rfInstance.flowToScreenPosition({
    x: box.x + box.width,
    y: box.y + box.height
  })
  const isFullyInViewport =
    topLeft.x >= pane.left &&
    topLeft.y >= pane.top &&
    bottomRight.x <= pane.right &&
    bottomRight.y <= pane.bottom
  if (isFullyInViewport) return
  const zoom = rfInstance.getZoom()
  if (zoomOutToFit && (box.width * zoom > pane.width || box.height * zoom > pane.height)) {
    void rfInstance.fitBounds(box, { duration: 300, padding: 0.1 })
    return
  }
  void rfInstance.setCenter(box.x + box.width / 2, box.y + box.height / 2, {
    zoom,
    duration: 300
  })
}
