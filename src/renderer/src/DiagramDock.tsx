import type { FeatureFlags } from '@shared/features/features'
import { memo } from 'react'
import type { Edge, Node } from '@xyflow/react'
import type {
  ConnectionPointSide,
  EdgeStyle,
  MetadataEntry,
  NodeStyle,
  RequiredTagDefinition
} from '@shared/diagram'
import type { ContainerLabelSide } from '@shared/nodes/containerLabel'
import type { LabelPosition } from '@shared/stencils/labelPlacement'
import ItemPalette from './palette/ItemPalette'
import PropertyPanel from './properties/PropertyPanel'
import type { TransformPatch } from './properties/transformPatch'

// The right-side dock that's part of the diagram's own editing surface —
// Item palette when nothing is selected, property panel once
// something is. Each mode gets its own width (set via CSS on the two
// `*-mode` classes), not one fixed value for the dock as a whole.
// memo()'d so unrelated CanvasInner renders (panel toggles, search,
// context menus, pan, edge hover) don't re-render the property panel —
// Relies on every prop being referentially stable, which
// Canvas.tsx now ensures (memoized selectedNodes/selectedEdges,
// useCallback handlers).
function DiagramDock({
  selectedNodes,
  selectedEdges,
  onAddEntity,
  onAddText,
  onAddContainer,
  onAddLine,
  onAddStencil,
  onSetStencilKind,
  onSetStencilLabelPosition,
  onSetStencilState,
  onSetContainerLabelSide,
  onCreateMultipleEntities,
  onCreateMultipleContainers,
  onUpdateNodeStyle,
  onUpdateEdgeStyle,
  onUpdateTransform,
  onUpdateLocked,
  onUpdateNodeMetadata,
  onUpdateEdgeMetadata,
  onSetConnectionPointCount,
  maxConnectionPointsPerSide,
  requiredTags,
  beginContinuousEdit,
  endContinuousEdit,
  onSetDefaultStyle,
  styleBrushActive,
  onToggleStyleBrush,
  features
}: {
  // Which beta features are on: a beta's kinds are offered only while it is.
  features: FeatureFlags
  selectedNodes: Node[]
  selectedEdges: Edge[]
  onAddEntity: () => void
  onAddText: () => void
  onAddContainer: () => void
  onAddLine: () => void
  onAddStencil: (kindId: string) => void
  onSetStencilKind: (nodeIds: string[], kindId: string) => void
  onSetStencilLabelPosition: (nodeIds: string[], position: LabelPosition) => void
  onSetStencilState: (
    nodeIds: string[],
    change: { outcome?: string; reach?: string; flowPosition?: string }
  ) => void
  onSetContainerLabelSide: (nodeIds: string[], side: ContainerLabelSide) => void
  onCreateMultipleEntities: () => void
  onCreateMultipleContainers: () => void
  onUpdateNodeStyle: (nodeIds: string[], patch: Partial<NodeStyle>) => void
  onUpdateEdgeStyle: (edgeIds: string[], patch: Partial<EdgeStyle>) => void
  onUpdateTransform: (nodeIds: string[], patch: TransformPatch) => void
  onUpdateLocked: (nodeIds: string[], locked: boolean) => void
  onUpdateNodeMetadata: (
    nodeId: string,
    metadata: Record<string, MetadataEntry> | undefined
  ) => void
  onUpdateEdgeMetadata: (
    edgeId: string,
    metadata: Record<string, MetadataEntry> | undefined
  ) => void
  onSetConnectionPointCount: (nodeId: string, side: ConnectionPointSide, totalCount: number) => void
  maxConnectionPointsPerSide: number
  requiredTags: RequiredTagDefinition[]
  beginContinuousEdit: () => void
  endContinuousEdit: () => void
  onSetDefaultStyle: (type: 'entity' | 'container' | 'text', style: NodeStyle) => void
  styleBrushActive: boolean
  onToggleStyleBrush: () => void
}): React.JSX.Element {
  const hasSelection = selectedNodes.length > 0 || selectedEdges.length > 0

  return (
    <div
      className={
        hasSelection ? 'diagram-dock diagram-dock-properties' : 'diagram-dock diagram-dock-palette'
      }
    >
      <div className="diagram-dock-scroll">
        {hasSelection ? (
          <PropertyPanel
            features={features}
            selectedNodes={selectedNodes}
            selectedEdges={selectedEdges}
            onUpdateNodeStyle={onUpdateNodeStyle}
            onUpdateEdgeStyle={onUpdateEdgeStyle}
            onUpdateTransform={onUpdateTransform}
            onUpdateLocked={onUpdateLocked}
            onUpdateNodeMetadata={onUpdateNodeMetadata}
            onUpdateEdgeMetadata={onUpdateEdgeMetadata}
            onSetConnectionPointCount={onSetConnectionPointCount}
            maxConnectionPointsPerSide={maxConnectionPointsPerSide}
            requiredTags={requiredTags}
            beginContinuousEdit={beginContinuousEdit}
            endContinuousEdit={endContinuousEdit}
            onSetDefaultStyle={onSetDefaultStyle}
            styleBrushActive={styleBrushActive}
            onToggleStyleBrush={onToggleStyleBrush}
            onSetStencilKind={onSetStencilKind}
            onSetStencilLabelPosition={onSetStencilLabelPosition}
            onSetStencilState={onSetStencilState}
            onSetContainerLabelSide={onSetContainerLabelSide}
          />
        ) : (
          <ItemPalette
            features={features}
            onAddEntity={onAddEntity}
            onAddText={onAddText}
            onAddContainer={onAddContainer}
            onAddLine={onAddLine}
            onAddStencil={onAddStencil}
            onCreateMultipleEntities={onCreateMultipleEntities}
            onCreateMultipleContainers={onCreateMultipleContainers}
          />
        )}
      </div>
    </div>
  )
}

export default memo(DiagramDock)
