import { memo, useCallback, useRef, useState } from 'react'
import { NodeResizer, useReactFlow, type NodeProps } from '@xyflow/react'
import type { NodeStyle } from '@shared/diagram'
import EditableLabel from '../ui/EditableLabel'
import LockBadge from '../tagging/LockBadge'
import { useDiagramContext } from '../canvas/useDiagramContext'
import { useDragStep } from '../canvas/useDragStep'
import { isolateStyle } from '../search/search'
import { nodeContainerCss, nodeLabelCss } from '../styling/nodeStyleCss'

export const TEXT_MIN_WIDTH = 40
export const TEXT_MIN_HEIGHT = 24

// Resizable, rotatable, never connectable — see docs/decisions/0004-shape-text-node-split.md.
// It explains the picture and is no part of what it shows: no note, no link to another diagram.
// Rotation has no native React Flow slot, so it's stored in data.rotation.
//
// Known v1 limitation: NodeResizer's drag math doesn't account for this
// node's own rotation, so resizing an already-rotated node can feel
// slightly off. Accepted for now.
function TextNode({ id, data, selected }: NodeProps): React.JSX.Element {
  const { updateNodeData, getNode } = useReactFlow()
  const {
    openContextMenu,
    detachFromParent,
    theme,
    entityHighlightNodeId,
    searchMatchIds,
    isolateActive,
    isolateOpacity,
    selectAllOfType,
    groupResize,
    noteLinkItems
  } = useDiagramContext()
  const { write: writeDrag, end: endDrag } = useDragStep()
  const rotation = typeof data?.rotation === 'number' ? (data.rotation as number) : 0
  const locked = data?.locked === true
  const nodeRef = useRef<HTMLDivElement>(null)
  const [rotating, setRotating] = useState(false)
  const style = data?.style as NodeStyle | undefined

  const onContextMenu = useCallback(
    (event: React.MouseEvent) => {
      event.preventDefault()
      const detachItem = getNode(id)?.parentId
        ? [{ label: 'Detach from parent', onSelect: () => detachFromParent(id) }]
        : []
      openContextMenu(event.clientX, event.clientY, [
        ...detachItem,
        {
          label: 'Select all text',
          separatorBefore: true,
          onSelect: () => selectAllOfType('text')
        },
        ...noteLinkItems(id)
      ])
    },
    [id, openContextMenu, noteLinkItems, detachFromParent, getNode, selectAllOfType]
  )

  const onRotateStart = useCallback(
    (event: React.MouseEvent) => {
      event.stopPropagation()
      const nodeEl = nodeRef.current
      if (!nodeEl) return
      setRotating(true)

      const rect = nodeEl.getBoundingClientRect()
      const center = { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }

      const onMouseMove = (moveEvent: MouseEvent): void => {
        const angle =
          (Math.atan2(moveEvent.clientY - center.y, moveEvent.clientX - center.x) * 180) / Math.PI +
          90
        writeDrag(() => updateNodeData(id, { rotation: Math.round(angle) }))
      }
      const onMouseUp = (): void => {
        setRotating(false)
        endDrag()
        window.removeEventListener('mousemove', onMouseMove)
        window.removeEventListener('mouseup', onMouseUp)
      }
      window.addEventListener('mousemove', onMouseMove)
      window.addEventListener('mouseup', onMouseUp)
    },
    [id, updateNodeData, writeDrag, endDrag]
  )

  return (
    <div
      ref={nodeRef}
      className={`text-node${rotating ? ' rotating' : ''}${entityHighlightNodeId === id ? ' entity-highlighted' : ''}${searchMatchIds.has(id) ? ' search-match' : ''}`}
      style={{
        transform: `rotate(${rotation}deg)`,
        ...nodeContainerCss(style, theme),
        ...isolateStyle(id, isolateActive, searchMatchIds, isolateOpacity)
      }}
      onContextMenu={onContextMenu}
    >
      <NodeResizer
        isVisible={selected && !locked}
        minWidth={TEXT_MIN_WIDTH}
        minHeight={TEXT_MIN_HEIGHT}
        onResizeStart={() => groupResize.start(id)}
        onResize={(_, params) => groupResize.resize(id, params)}
        onResizeEnd={groupResize.end}
      />
      {selected && !locked && (
        <div
          className="text-node-rotate-handle nodrag nopan"
          onMouseDown={onRotateStart}
          title="Drag to rotate"
        />
      )}
      {locked && <LockBadge />}
      <EditableLabel
        className="text-node-label"
        inputClassName="text-node-label-input"
        multiline
        style={nodeLabelCss(style, theme)}
        value={String(data?.label ?? '')}
        onCommit={(label) => {
          updateNodeData(id, { label })
        }}
      />
    </div>
  )
}

export default memo(TextNode)
