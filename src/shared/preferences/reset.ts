import { DEFAULT_PREFERENCES, type AppPreferences } from './preferences.ts'

// Every preference, and whether Reset preferences keeps it. Kept is what the person made or
// collected, and what a default would change behind their back. The rest are switches and sizes
// that are quick to set again. A new preference does not type-check until it is listed here.
export const KEPT_ON_RESET: Record<keyof AppPreferences, boolean> = {
  stylePalettes: true,
  activeStylePaletteId: true,
  defaultStyles: true,
  defaultEdgeStyle: true,
  gravityPresetsUserDefault: true,
  starredDiagrams: true,
  recentDiagrams: true,
  // A lower limit would drop entries from the recent list.
  recentDiagramsLimit: true,
  // A lower limit would drop steps from the undo history.
  undoSteps: true,
  metamodelsFolder: true,
  lastOpenedDirectory: true,
  windowState: true,
  // The default is on, so a reset would switch the AI menu on for someone who switched it off.
  aiFeaturesEnabled: true,

  edgeStraightSegmentLength: false,
  maxConnectionPointsPerSide: false,
  scanForUnsavedRecoveryOnStartup: false,
  selectedEdgeHighlightColor: false,
  canvasBackgroundColor: false,
  pngExportPaddingPx: false,
  pngExportTransparentBackground: false,
  pngExportBackgroundColorOverride: false,
  pngExportLegendCorner: false,
  dragSelectRequiresFullEnclosure: false,
  minZoom: false,
  maxZoom: false,
  isolateOpacity: false,
  peekCardWidth: false,
  peekCardMaxHeight: false,
  utilityDockWidth: false,
  showMinimap: false,
  showZoomControls: false,
  defaultFontFamily: false,
  animateEdges: false,
  portalMark: false,
  features: false
}

// The change Reset preferences makes. A preference that is absent by default is named with
// undefined, so that it is cleared. The theme is not a preference in this sense: the window holds it.
export function resetPreferencesPatch(): Partial<AppPreferences> {
  const keys = Object.keys(KEPT_ON_RESET) as (keyof AppPreferences)[]
  return Object.fromEntries(
    keys.filter((key) => !KEPT_ON_RESET[key]).map((key) => [key, DEFAULT_PREFERENCES[key]])
  )
}
