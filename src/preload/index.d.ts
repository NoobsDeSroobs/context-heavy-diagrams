import type { DiagramFile } from '@shared/diagram'
import type { PullSource, PushRequest, PushResult } from '@shared/tagging/cascade'
import type { CompareSession } from '@shared/compare/session'
import type { LogEntry } from '@shared/log/logBuffer'
import type {
  RevertChange,
  RevertIdMatches,
  RevertKind,
  RevertRequest,
  RevertResult
} from '@shared/compare/revert'
import type {
  NoteBaseline,
  RecoverySnapshot,
  SaveDocumentRequest,
  SaveOutcome,
  Stamp
} from '@shared/document/documentSave'
import type {
  AiFolderResult,
  ClaudeExtensionOutcome,
  McpServerAvailability,
  McpSettingsChoice,
  McpSettingsResult
} from '@shared/ai/aiFolderResult'
import type {
  NewMetamodelResult,
  MetamodelListing,
  MetamodelsFolderInfo
} from '@shared/conformance/metamodelsFolder'
import type { PlanSaveAsRequest, SaveAsPlan } from '@shared/document/saveAsCopy'
import type {
  AddIconResult,
  InstalledIconResult,
  InstallProgress,
  InstallResult,
  PackList,
  RemoveResult
} from '@shared/icons/installedPacks'
import type { AppPreferences } from '@shared/preferences/preferences'
import type { FirstStartQuestion } from '@shared/firstStart/questions'
import type { RemovalSummary } from '@shared/removeData/summary'
import type { SecurityCrawlResult } from '@shared/threat-matrix/threatMatrixMath'
import type { LinkedSearchLink, LinkedSearchResult } from '@shared/search/linkedSearch'
import type { SearchCriteria } from '@shared/search/search'

export interface DiagramApi {
  // `notice` says what reading the file left out.
  openDiagramAtPath(path: string): Promise<{ diagram: DiagramFile; stamp: Stamp; notice?: string }>
  rereadDiagramForDiff(path: string): Promise<DiagramFile | null>
  saveDocument(request: SaveDocumentRequest): Promise<SaveOutcome>
  pickSavePath(suggested?: string): Promise<string | null>
  planSaveAs(request: PlanSaveAsRequest): Promise<SaveAsPlan>
  listCustomIcons(diagramPath: string): Promise<string[]>
  readIconAsDataUrl(diagramPath: string, relativePath: string): Promise<string>
  openIconPackManager(): Promise<void>
  addMiscIcon(): Promise<AddIconResult>
  listIconPacks(): Promise<PackList>
  readInstalledIcon(pack: string, path: string): Promise<InstalledIconResult>
  onIconPacksChanged(callback: () => void): () => void
  onIconPackOffer(callback: () => void): () => void
  answerIconPackOffer(accept: boolean): Promise<void>
  onFirstStartQuestions(callback: (questions: FirstStartQuestion[]) => void): () => void
  answerFirstStartQuestion(question: FirstStartQuestion, accept: boolean): Promise<string | null>
  // Only the icon pack manager's own bridge (preload/iconPacks.ts) has these.
  installIconPack(): Promise<InstallResult>
  installTablerPack(): Promise<InstallResult>
  onIconPackInstallEnded(callback: (result: InstallResult) => void): () => void
  cancelIconPackInstall(): Promise<void>
  removeIconPack(folder: string): Promise<RemoveResult>
  showIconPacksFolder(): Promise<void>
  onIconPackProgress(callback: (progress: InstallProgress) => void): () => void
  pickAndCopyReferences(diagramPath: string): Promise<string[] | null>
  readReferenceAsDataUrl(diagramPath: string, relativePath: string): Promise<string>
  readNotes(diagramPath: string, relativePath: string): Promise<string>
  readNotesWithStamp(
    diagramPath: string,
    relativePath: string
  ): Promise<{ content: string; stamp: Stamp }>
  checkFiles(
    diagramPath: string,
    entries: { relPath: string | null; stamp: Stamp }[]
  ): Promise<{ changed: boolean; stamp: Stamp }[]>
  createLinkedDiagram(diagramPath: string, label: string): Promise<string>
  pickExistingLinkedDiagram(diagramPath: string): Promise<string | null>
  checkResourceFiles(
    diagramPath: string,
    relativePaths: string[]
  ): Promise<{ relativePath: string; resolvedPath: string; found: boolean }[]>
  crawlLinkedSecurity(
    diagramPath: string,
    links: { entityId: string; relativePath: string }[]
  ): Promise<SecurityCrawlResult>

  searchLinkedDiagrams(
    diagramPath: string,
    links: LinkedSearchLink[],
    criteria: SearchCriteria
  ): Promise<LinkedSearchResult>

  newWindow(): Promise<void>
  openInNewWindow(isCurrentWindowEmpty: boolean): Promise<void>
  openCompareWindow(session: CompareSession): Promise<void>
  compareWithGit(diagramPath: string, revision: string): Promise<{ ok: boolean; message?: string }>
  revertFromCompare(
    sessionId: string,
    kind: RevertKind,
    id: string,
    change: RevertChange,
    matches?: RevertIdMatches
  ): Promise<RevertResult>
  onCompareRevertRequest(callback: (request: RevertRequest) => void): () => void
  answerCompareRevert(requestId: string, result: RevertResult): Promise<void>
  getCompareSession(id: string): Promise<CompareSession | null>
  openLinkedInNewWindow(
    diagramPath: string,
    relativePath: string
  ): Promise<{ found: true } | { found: false; resolvedPath: string }>
  openRecentDiagram(path: string, isCurrentWindowEmpty: boolean): Promise<{ found: boolean }>
  clearWindowPath(): Promise<void>
  showDiagramInFolder(path: string): Promise<boolean>
  getPathForFile(file: File): string
  handleDroppedFiles(
    paths: string[],
    callingWindowEmpty: boolean,
    callingWindowDirty: boolean,
    callingWindowPath: string | null,
    callingWindowSessionId: string
  ): Promise<void>
  onPerformSaveThenOpenDropped(callback: (path: string) => void): () => void
  confirmSavedThenOpen(path: string): Promise<void>
  readLinkedRequiredTags(diagramPath: string, relativePaths: string[]): Promise<PullSource>
  previewPushRequiredTags(diagramPath: string, requests: PushRequest[]): Promise<PushResult>
  pushRequiredTags(diagramPath: string, requests: PushRequest[]): Promise<PushResult>
  writeRecoverySnapshot(
    path: string | null,
    sessionId: string,
    diagram: DiagramFile,
    noteDrafts: Record<string, string>,
    noteBaselines?: Record<string, NoteBaseline>
  ): Promise<void>
  deleteRecoverySnapshot(path: string | null, sessionId: string): Promise<void>
  checkRecoveryForPath(path: string): Promise<RecoverySnapshot | null>
  onRecoveredOrphan(callback: (snapshot: RecoverySnapshot) => void): () => void
  onCloseRequested(callback: () => void): () => void
  requestCloseDecision(detail?: string): Promise<'save' | 'discard' | 'cancel'>
  closeApproved(path: string | null, sessionId: string): Promise<void>
  readPreferences(): Promise<AppPreferences | null>
  writePreferences(preferences: AppPreferences): Promise<void>
  onPreferencesChanged(callback: (preferences: AppPreferences) => void): () => void
  getAppVersion(): Promise<string>
  describeDataRemoval(): Promise<RemovalSummary>
  removeAllData(): Promise<RemovalSummary>
  listLog(): Promise<LogEntry[]>
  clearLog(): Promise<void>
  reportLog(level: 'warn' | 'error', message: string, hint?: string): void
  onLogEntry(callback: (entry: LogEntry) => void): () => void
  onLogCleared(callback: () => void): () => void
  enableAiInFolder(): Promise<AiFolderResult | null>
  installClaudeExtension(): Promise<ClaudeExtensionOutcome>
  mcpServerAvailability(): Promise<McpServerAvailability>
  pickMcpFolder(): Promise<string | null>
  mcpServerSettings(choice: McpSettingsChoice): Promise<McpSettingsResult>
  getMetamodelsFolder(): Promise<MetamodelsFolderInfo>
  listMetamodels(): Promise<MetamodelListing[]>
  loadMetamodel(id: string): Promise<string | null>
  chooseMetamodelsFolder(): Promise<string | null>
  createMetamodel(): Promise<NewMetamodelResult>
  exportStylePalette(json: string): Promise<boolean>
  importStylePalette(): Promise<{ name: string; content: string } | null>
  exportPngToFile(dataUrl: string, suggestedFilename: string): Promise<boolean>
  exportSvgToFile(svg: string, suggestedFilename: string): Promise<boolean>
  exportDrawioToFile(xml: string, suggestedFilename: string): Promise<boolean>
  exportHtmlToFile(html: string, suggestedFilename: string): Promise<boolean>
  readNotesForExport(diagramPath: string, relativePaths: string[]): Promise<Record<string, string>>
  copyToClipboard(text: string): void
  readClipboardText(): string
  platform: NodeJS.Platform
}

declare global {
  interface Window {
    api: DiagramApi
  }
}
