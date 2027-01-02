import { useCallback, useEffect, useState } from 'react'
import { flushSync } from 'react-dom'
import type { Edge, Node } from '@xyflow/react'
import type {
  EdgeDirectionSet,
  VisibilitySet,
  HighlightDefinition,
  LegendEntry
} from '@shared/diagram'
import { buildExportLegendItems, stencilLegendRows } from '@shared/legend/legendItems'
import { effectiveDiagramFont } from '@shared/styling/fontStack'
import { directionSetLegendRow } from '../edges/edgeDirectionSets'
import { showAlert } from '../ui/alerts'
import type { CanvasApi } from '../canvas/canvasApi'
import type { AppPreferences } from '../preferences/preferences'
import type { Theme } from '../styling/theme'
import type { ImageExportChoice } from './ExportImageDialog'
import { visibleFilter } from '@shared/visibility/visibility'
import { setIdsOf } from '../visibility/hiding'
import { buildDiagramSvg } from './exportSvg'
import { buildDiagramDrawio } from './exportDrawio'
import { buildDiagramHtml } from './exportHtml'
import { shownDiagram, type Shown } from './shown'
import { captureDiagramPng, resolveEffectiveBackgroundColor, rgbStringToHex } from './exportPng'

export interface ImageExportInputs {
  nodes: Node[]
  edges: Edge[]
  highlights: HighlightDefinition[]
  legend: LegendEntry[]
  diagramFontFamily: string | undefined
  visibilitySets: VisibilitySet[]
  // Which sets are hidden now: the exports draw what is shown (ADR 0194).
  hiddenSetIds: Set<string>
  edgeDirectionSets: EdgeDirectionSet[]
  activeEdgeDirectionSetId: string | undefined
  enabledHighlightIds: Set<string>
  // The canvas marks the edges that cross a container's border, so an SVG export does too.
  showCrossings: boolean
  theme: Theme
  preferences: Pick<
    AppPreferences,
    'edgeStraightSegmentLength' | 'defaultFontFamily' | 'portalMark' | 'animateEdges'
  >
  flowWrapperRef: React.RefObject<HTMLDivElement | null>
  updateNodeInternals: (nodeIds: string[]) => void
}

export interface ImageExportState {
  exportDialogFormat: 'png' | 'svg' | null
  setExportDialogFormat: React.Dispatch<React.SetStateAction<'png' | 'svg' | null>>
  exportPngEffectiveColorHex: string
  isExportingPng: boolean
  handleExportPng: (choice: ImageExportChoice) => Promise<void>
  handleExportSvg: (choice: ImageExportChoice) => Promise<void>
  handleExportDrawio: () => Promise<void>
  handleExportHtml: () => Promise<void>
}

// Exporting the diagram as a PNG or an SVG (ADR 0124).
export function useImageExport(
  { store, setNodes, setEdges, currentPath }: CanvasApi,
  {
    nodes,
    edges,
    highlights,
    legend,
    diagramFontFamily,
    visibilitySets,
    hiddenSetIds,
    edgeDirectionSets,
    activeEdgeDirectionSetId,
    enabledHighlightIds,
    showCrossings,
    theme,
    preferences,
    flowWrapperRef,
    updateNodeInternals
  }: ImageExportInputs
): ImageExportState {
  // Which image export the dialog is open for, if any (PNG; SVG, ADR 0124).
  const [exportDialogFormat, setExportDialogFormat] = useState<'png' | 'svg' | null>(null)
  const [exportPngEffectiveColorHex, setExportPngEffectiveColorHex] = useState('#ffffff')
  // onlyRenderVisibleElements keeps React Flow from mounting
  // off-screen nodes/edges — a large win on big diagrams, but PNG export
  // (handleExportPng) clones the .react-flow__viewport DOM subtree, so
  // every off-screen element would be missing from the capture. Flipped
  // true for the duration of a capture so the whole diagram is in the DOM.
  const [isExportingPng, setIsExportingPng] = useState(false)

  // PNG export. Selection outlines and resize/connection-point handles render inside
  // each node based on node.selected, so everything is deselected first (flushSync, so the DOM
  // updates before html-to-image reads it; a plain setNodes/setEdges would commit only after this
  // function returns). That keeps them out of the image without knowing how each node type draws
  // its selected state. Restored afterwards, including on failure. `choice` comes from
  // ExportImageDialog, which is where these values are edited; preferences.pngExport* only remembers
  // the last choice so the dialog reopens prefilled.
  const handleExportPng = useCallback(
    async (choice: ImageExportChoice) => {
      const viewportEl = flowWrapperRef.current?.querySelector<HTMLElement>('.react-flow__viewport')
      if (!viewportEl) return
      // What is hidden is left out of the picture, its bounds and its legend (ADR 0194).
      const visible = visibleFilter(visibilitySets, hiddenSetIds)
      const visibleNodes = nodes.filter((n) => visible(setIdsOf(n)))
      const visibleIds = new Set(visibleNodes.map((n) => n.id))
      const visibleEdges = edges.filter(
        (e) => visible(setIdsOf(e)) && visibleIds.has(e.source) && visibleIds.has(e.target)
      )
      const previouslySelectedNodeIds = nodes.filter((n) => n.selected).map((n) => n.id)
      const previouslySelectedEdgeIds = edges.filter((e) => e.selected).map((e) => e.id)
      try {
        flushSync(() => {
          // Mount every node/edge (onlyRenderVisibleElements) so
          // the .react-flow__viewport clone below isn't missing off-screen
          // content.
          setIsExportingPng(true)
          setNodes((current) => current.map((n) => (n.selected ? { ...n, selected: false } : n)))
          setEdges((current) => current.map((e) => (e.selected ? { ...e, selected: false } : e)))
        })
        // Just-mounted off-screen nodes need their handle bounds measured
        // before their edges will render (EdgeWrapper returns null for an
        // edge whose endpoints aren't initialized — see loadDiagramIntoCanvas)
        // — same synchronous-measure fix, then wait a frame for the commit.
        updateNodeInternals(nodes.map((n) => n.id))
        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()))
        )
        const legendItems = buildExportLegendItems(
          legend,
          highlights,
          enabledHighlightIds,
          directionSetLegendRow(edgeDirectionSets, activeEdgeDirectionSetId),
          stencilLegendRows(
            visibleNodes.map((n) => ({
              type: n.type,
              data: {
                kind: typeof n.data?.kind === 'string' ? n.data.kind : undefined,
                outcome: n.data?.outcome,
                reach: n.data?.reach
              }
            }))
          )
        )
        const dataUrl = await captureDiagramPng(
          visibleNodes,
          visibleEdges.map((e) => ({ source: e.source, target: e.target })),
          viewportEl,
          {
            paddingPx: choice.paddingPx,
            transparentBackground: choice.transparentBackground,
            backgroundColorOverride: choice.backgroundColorOverride,
            legend:
              legendItems.length > 0
                ? { items: legendItems, corner: choice.legendCorner, diagramPath: currentPath }
                : undefined
          }
        )
        const suggestedFilename = currentPath
          ? currentPath
              .split(/[\\/]/)
              .pop()!
              .replace(/\.chd$/, '.png')
          : 'diagram.png'
        await window.api.exportPngToFile(dataUrl, suggestedFilename)
      } catch (error) {
        showAlert(`PNG export failed: ${error instanceof Error ? error.message : String(error)}`)
      } finally {
        setIsExportingPng(false)
        setNodes((current) =>
          current.map((n) =>
            previouslySelectedNodeIds.includes(n.id) ? { ...n, selected: true } : n
          )
        )
        setEdges((current) =>
          current.map((e) =>
            previouslySelectedEdgeIds.includes(e.id) ? { ...e, selected: true } : e
          )
        )
      }
    },
    [
      flowWrapperRef,
      nodes,
      edges,
      setNodes,
      setEdges,
      currentPath,
      legend,
      highlights,
      enabledHighlightIds,
      edgeDirectionSets,
      activeEdgeDirectionSetId,
      visibilitySets,
      hiddenSetIds,
      updateNodeInternals
    ]
  )

  // The exports that render from data (SVG, ADR 0124, HTML and draw.io) instead of the DOM need no
  // deselecting, no mounting of off-screen elements and no waiting for a frame.
  const currentDiagram = useCallback(
    () => shownDiagram(store.get(), hiddenSetIds),
    [store, hiddenSetIds]
  )

  const currentlyShown = useCallback(
    (): Shown => ({
      theme,
      enabledHighlightIds: [...enabledHighlightIds],
      crossings: showCrossings,
      animate: preferences.animateEdges !== 'off',
      edgeStraightSegmentLength: preferences.edgeStraightSegmentLength,
      portalMark: preferences.portalMark,
      fontFamily: effectiveDiagramFont(diagramFontFamily, preferences.defaultFontFamily)
    }),
    [
      theme,
      enabledHighlightIds,
      showCrossings,
      preferences.animateEdges,
      preferences.edgeStraightSegmentLength,
      preferences.portalMark,
      preferences.defaultFontFamily,
      diagramFontFamily
    ]
  )

  const handleExportSvg = useCallback(
    async (choice: ImageExportChoice) => {
      try {
        const diagram = currentDiagram()
        const fileName = currentPath ? currentPath.split(/[\\/]/).pop()! : 'diagram.chd'
        const svg = await buildDiagramSvg(diagram, currentlyShown(), {
          paddingPx: choice.paddingPx,
          transparentBackground: choice.transparentBackground,
          backgroundColorHex: choice.backgroundColorOverride ?? exportPngEffectiveColorHex,
          legendCorner: choice.legendCorner,
          diagramPath: currentPath,
          title: fileName.replace(/\.chd$/, '')
        })
        await window.api.exportSvgToFile(svg, fileName.replace(/\.chd$/, '') + '.svg')
      } catch (error) {
        showAlert(`SVG export failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    },
    [currentDiagram, currentlyShown, currentPath, exportPngEffectiveColorHex]
  )

  // draw.io export: no dialog, since a draw.io file has no padding, background or legend
  // to choose. What draw.io cannot hold is shown after the file is written.
  const handleExportDrawio = useCallback(async () => {
    try {
      const diagram = currentDiagram()
      const fileName = (currentPath ? currentPath.split(/[\\/]/).pop()! : 'diagram.chd').replace(
        /\.chd$/,
        ''
      )
      const { xml, notes } = await buildDiagramDrawio(diagram, currentlyShown(), {
        diagramPath: currentPath,
        title: fileName
      })
      const saved = await window.api.exportDrawioToFile(xml, fileName + '.drawio')
      if (saved && notes.length > 0) {
        const list = notes.map((n) => `- ${n}`).join('\n')
        showAlert(`Exported to draw.io. Not carried over, or only approximated:\n\n${list}`)
      }
    } catch (error) {
      showAlert(`draw.io export failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }, [currentDiagram, currentlyShown, currentPath])

  // HTML export: no dialog either. The page is a snapshot of what is shown now, in the theme shown,
  // with the highlights, gates and edge animation as they are on the canvas.
  const handleExportHtml = useCallback(async () => {
    try {
      const diagram = currentDiagram()
      const fileName = (currentPath ? currentPath.split(/[\\/]/).pop()! : 'diagram.chd').replace(
        /\.chd$/,
        ''
      )
      const html = await buildDiagramHtml(diagram, currentlyShown(), {
        diagramPath: currentPath,
        title: fileName,
        madeWith: `Context-Heavy Diagrams on ${new Date().toISOString().slice(0, 10)}`
      })
      await window.api.exportHtmlToFile(html, fileName + '.html')
    } catch (error) {
      showAlert(`HTML export failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }, [currentDiagram, currentlyShown, currentPath])

  // Refs can't be read during render (React lint rule, and genuinely
  // unsafe under concurrent rendering) — so ExportImageDialog's color-swatch
  // preview is computed here, once, right as the dialog opens, rather than
  // inline in JSX on every render.
  useEffect(() => {
    if (!exportDialogFormat) return
    const viewportEl = flowWrapperRef.current?.querySelector<HTMLElement>('.react-flow__viewport')
    setExportPngEffectiveColorHex(
      viewportEl ? rgbStringToHex(resolveEffectiveBackgroundColor(viewportEl)) : '#ffffff'
    )
  }, [exportDialogFormat, flowWrapperRef])

  return {
    exportDialogFormat,
    setExportDialogFormat,
    exportPngEffectiveColorHex,
    isExportingPng,
    handleExportPng,
    handleExportSvg,
    handleExportDrawio,
    handleExportHtml
  }
}
