import { contextBridge, ipcRenderer, webUtils } from 'electron'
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
import type { PlanSaveAsRequest, SaveAsPlan } from '@shared/document/saveAsCopy'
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
import type { AddIconResult, InstalledIconResult, PackList } from '@shared/icons/installedPacks'
import type { AppPreferences } from '@shared/preferences/preferences'
import type { FirstStartQuestion } from '@shared/firstStart/questions'
import type { RemovalSummary } from '@shared/removeData/summary'
import type { SecurityCrawlResult } from '@shared/threat-matrix/threatMatrixMath'
import type { LinkedSearchLink, LinkedSearchResult } from '@shared/search/linkedSearch'
import type { SearchCriteria } from '@shared/search/search'

// Custom APIs for renderer. See docs/decisions/0005-diagram-identity-and-linking.md
// for the single-file model. pickSavePath and saveDocument are deliberately
// separate (not one combined "save as" call) — the save flow needs to pick
// the path first, then plan the whole save (diagram + its notes, ADR 0040)
// against it.
const api = {
  // Saves the diagram and its notes as one plan (ADR 0040). Everything that
  // doesn't conflict is saved; `conflicts` in the outcome lists what was held back
  // — resolve per file, then call again with overwrite: true for just those.
  saveDocument(request: SaveDocumentRequest): Promise<SaveOutcome> {
    return ipcRenderer.invoke('document:save', request)
  },

  pickSavePath(suggested?: string): Promise<string | null> {
    return ipcRenderer.invoke('diagram:pickSavePath', suggested)
  },

  // What a Save As would copy, and whether it can be made.
  planSaveAs(request: PlanSaveAsRequest): Promise<SaveAsPlan> {
    return ipcRenderer.invoke('document:planSaveAs', request)
  },

  // Custom icons are only read and listed now: both need
  // the diagram's own path to resolve its sibling assets/ folder. A new icon goes into a pack.
  listCustomIcons(diagramPath: string): Promise<string[]> {
    return ipcRenderer.invoke('icons:listCustom', diagramPath)
  },

  readIconAsDataUrl(diagramPath: string, relativePath: string): Promise<string> {
    return ipcRenderer.invoke('icons:readAsDataUrl', diagramPath, relativePath)
  },

  // Installed icon packs (ADR 0188): read here, changed only in the icon pack manager, which is its
  // own window with its own bridge (iconPacks.ts).
  openIconPackManager(): Promise<void> {
    return ipcRenderer.invoke('iconPacks:open')
  },

  listIconPacks(): Promise<PackList> {
    return ipcRenderer.invoke('iconPacks:list')
  },

  // One icon of an installed pack, as the file has it (ADR 0188); the page cleans it before drawing.
  readInstalledIcon(pack: string, path: string): Promise<InstalledIconResult> {
    return ipcRenderer.invoke('iconPacks:readIcon', pack, path)
  },

  // Asks the person for an icon file and adds it to the Misc icons pack (ADR 0188). It sends nothing
  // and can write into that one pack only; every other change to a pack is the manager's.
  addMiscIcon(): Promise<AddIconResult> {
    return ipcRenderer.invoke('iconPacks:addMisc')
  },

  onIconPacksChanged(callback: () => void): () => void {
    const listener = (): void => callback()
    ipcRenderer.on('iconPacks:changed', listener)
    return () => ipcRenderer.off('iconPacks:changed', listener)
  },

  // The first-start question about the default icon pack: main asks once, the window
  // shows it and answers. Yes installs the pack that comes with the app, in the manager; nothing
  // else can be installed this way, and an answer from a window that was not asked is ignored.
  onIconPackOffer(callback: () => void): () => void {
    const listener = (): void => callback()
    ipcRenderer.on('iconPacks:offer', listener)
    return () => ipcRenderer.off('iconPacks:offer', listener)
  },

  answerIconPackOffer(accept: boolean): Promise<void> {
    return ipcRenderer.invoke('iconPacks:answerOffer', accept)
  },

  // The questions an installer could not ask: main says which, the window shows them and answers
  // yes or no. No path goes either way, and an answer from a window that was not asked is ignored.
  onFirstStartQuestions(callback: (questions: FirstStartQuestion[]) => void): () => void {
    const listener = (_event: unknown, questions: FirstStartQuestion[]): void => callback(questions)
    ipcRenderer.on('firstStart:ask', listener)
    return () => ipcRenderer.off('firstStart:ask', listener)
  },

  answerFirstStartQuestion(question: FirstStartQuestion, accept: boolean): Promise<string | null> {
    return ipcRenderer.invoke('firstStart:answer', question, accept)
  },

  // Reference images — same sibling-folder model as
  // custom icons, into assets/references/. pickAndCopy allows multi-select
  // and returns every copied file's relative path (null on cancel).
  pickAndCopyReferences(diagramPath: string): Promise<string[] | null> {
    return ipcRenderer.invoke('references:pickAndCopy', diagramPath)
  },

  readReferenceAsDataUrl(diagramPath: string, relativePath: string): Promise<string> {
    return ipcRenderer.invoke('references:readAsDataUrl', diagramPath, relativePath)
  },

  // Note files (named by shared/notes/notePaths.ts).
  // Reading only: notes are *written* (and renamed to follow a label) as part
  // of saveDocument (ADR 0040).
  readNotes(diagramPath: string, relativePath: string): Promise<string> {
    return ipcRenderer.invoke('notes:read', diagramPath, relativePath)
  },

  // Content plus the file's change fingerprint — the note's baseline (ADR 0040).
  readNotesWithStamp(
    diagramPath: string,
    relativePath: string
  ): Promise<{ content: string; stamp: Stamp }> {
    return ipcRenderer.invoke('notes:readWithStamp', diagramPath, relativePath)
  },

  // No dialog — used by a window's own initial-load mount effect, given
  // an absolute path via ?path= query string (ADR 0023).
  // Returns the diagram and its file's change fingerprint (the hub's baseline).
  openDiagramAtPath(
    path: string
  ): Promise<{ diagram: DiagramFile; stamp: Stamp; notice?: string }> {
    return ipcRenderer.invoke('diagram:openPath', path)
  },

  // Side-effect-free reread of the saved file, to compare with —
  // unlike openDiagramAtPath, never records the file as
  // opened/recent. Resolves null if the path no longer resolves.
  rereadDiagramForDiff(path: string): Promise<DiagramFile | null> {
    return ipcRenderer.invoke('diagram:rereadForDiff', path)
  },

  // The one "did a file change on disk since I last looked" check (ADR 0040),
  // for the diagram (relPath null) and/or notes (folder-relative paths).
  checkFiles(
    diagramPath: string,
    entries: { relPath: string | null; stamp: Stamp }[]
  ): Promise<{ changed: boolean; stamp: Stamp }[]> {
    return ipcRenderer.invoke('files:check', diagramPath, entries)
  },

  // Linked diagrams — see docs/decisions/0005-diagram-identity-and-linking.md.
  // createLinkedDiagram/pickExistingLinkedDiagram both return a relative
  // path (relative to diagramPath's own directory) to store on the node,
  // same convention as custom icon/note paths.
  createLinkedDiagram(diagramPath: string, label: string): Promise<string> {
    return ipcRenderer.invoke('links:createNew', diagramPath, label)
  },

  pickExistingLinkedDiagram(diagramPath: string): Promise<string | null> {
    return ipcRenderer.invoke('links:pickExisting', diagramPath)
  },

  // Bulk existence check for the Diagnostics "missing files" section
  // — linked diagrams, custom icons, reference images, notes
  // files. One result per input relative path, in input order.
  checkResourceFiles(
    diagramPath: string,
    relativePaths: string[]
  ): Promise<{ relativePath: string; resolvedPath: string; found: boolean }[]> {
    return ipcRenderer.invoke('resources:checkExist', diagramPath, relativePaths)
  },

  // Recursive security-matrix rollup — walk each linked matrix
  // entity's subtree and return a CrawledMatrix per root column. Read-only;
  // never records the visited files as "opened". `links` is the subset of
  // the diagram's matrix entities that carry a `data.linkedDiagram`.
  crawlLinkedSecurity(
    diagramPath: string,
    links: { entityId: string; relativePath: string }[]
  ): Promise<SecurityCrawlResult> {
    return ipcRenderer.invoke('security:crawlLinked', diagramPath, links)
  },

  // Deep search — the criteria the open diagram was just searched
  // with, run over the subtree behind each of the open diagram's links; returns
  // which links have a match somewhere below. Read-only.
  searchLinkedDiagrams(
    diagramPath: string,
    links: LinkedSearchLink[],
    criteria: SearchCriteria
  ): Promise<LinkedSearchResult> {
    return ipcRenderer.invoke('search:linkedDiagrams', diagramPath, links, criteria)
  },

  // Multi-window model — see ADR 0023. All three open a new window (or
  // focus an existing one already showing that path) rather than ever
  // replacing the diagram in the window they were called from.
  newWindow(): Promise<void> {
    return ipcRenderer.invoke('windows:openNew')
  },

  // isCurrentWindowEmpty: pass true when the calling window's own diagram
  // has zero nodes/edges — reuses that window instead of leaving it
  // sitting there empty next to the newly-opened one (main only actually
  // reuses it if the picked path isn't already open elsewhere).
  openInNewWindow(isCurrentWindowEmpty: boolean): Promise<void> {
    return ipcRenderer.invoke('windows:pickAndOpen', isCurrentWindowEmpty)
  },

  // The compare window (ADR 0132): the editor hands over two whole versions, and the window asks
  // for them by the id in its URL.
  openCompareWindow(session: CompareSession): Promise<void> {
    return ipcRenderer.invoke('compare:open', session)
  },
  compareWithGit(
    diagramPath: string,
    revision: string
  ): Promise<{ ok: boolean; message?: string }> {
    return ipcRenderer.invoke('compare:openGit', diagramPath, revision)
  },
  // Put one element back as the earlier version has it: asked for here, done in the editor window
  // of the same diagram (compare:revert), which answers with answerCompareRevert.
  revertFromCompare(
    sessionId: string,
    kind: RevertKind,
    id: string,
    change: RevertChange,
    matches?: RevertIdMatches
  ): Promise<RevertResult> {
    return ipcRenderer.invoke('compare:revert', sessionId, kind, id, change, matches)
  },
  onCompareRevertRequest(callback: (request: RevertRequest) => void): () => void {
    const listener = (_event: unknown, request: RevertRequest): void => callback(request)
    ipcRenderer.on('compare:revertRequest', listener)
    return () => ipcRenderer.off('compare:revertRequest', listener)
  },
  answerCompareRevert(requestId: string, result: RevertResult): Promise<void> {
    return ipcRenderer.invoke('compare:revertResult', requestId, result)
  },
  getCompareSession(id: string): Promise<CompareSession | null> {
    return ipcRenderer.invoke('compare:getSession', id)
  },

  openLinkedInNewWindow(
    diagramPath: string,
    relativePath: string
  ): Promise<{ found: true } | { found: false; resolvedPath: string }> {
    return ipcRenderer.invoke('windows:openLinked', diagramPath, relativePath)
  },

  // File -> Recent Diagrams — absolute path, no dialog. found:false means
  // the file is gone and main has already pruned it from the list.
  // isCurrentWindowEmpty: same reuse-if-nothing-to-lose rule as
  // openInNewWindow above.
  openRecentDiagram(path: string, isCurrentWindowEmpty: boolean): Promise<{ found: boolean }> {
    return ipcRenderer.invoke('windows:openRecent', path, isCurrentWindowEmpty)
  },

  // File -> Close resets this window's content in-place, not via a page
  // navigation — clears main's stale "this window shows path X"
  // registration so reopening that same file afterward actually reloads
  // it instead of just focusing the (now blank) window.
  clearWindowPath(): Promise<void> {
    return ipcRenderer.invoke('windows:clearPath')
  },

  // Shows this window's diagram file in the OS file manager.
  showDiagramInFolder(path: string): Promise<boolean> {
    return ipcRenderer.invoke('windows:showInFolder', path)
  },

  // Drag-and-drop — recent Electron versions removed the
  // renderer's direct File.path access for security; webUtils is the
  // preload-context-only replacement. Synchronous, not IPC — no main
  // round-trip needed just to resolve a path.
  getPathForFile(file: File): string {
    return webUtils.getPathForFile(file)
  },

  handleDroppedFiles(
    paths: string[],
    callingWindowEmpty: boolean,
    callingWindowDirty: boolean,
    callingWindowPath: string | null,
    callingWindowSessionId: string
  ): Promise<void> {
    return ipcRenderer.invoke(
      'windows:handleDroppedFiles',
      paths,
      callingWindowEmpty,
      callingWindowDirty,
      callingWindowPath,
      callingWindowSessionId
    )
  },

  // "Save changes, Open Here" (drop onto a dirty window) — main shows the dialog
  // but can't perform the save itself, so it asks back via this event;
  // once the renderer's own save flow finishes, confirmSavedThenOpen
  // tells main it's now safe to navigate this window to the dropped path.
  onPerformSaveThenOpenDropped(callback: (path: string) => void): () => void {
    const listener = (_event: unknown, path: string): void => callback(path)
    ipcRenderer.on('window:performSaveThenOpenDropped', listener)
    return () => ipcRenderer.off('window:performSaveThenOpenDropped', listener)
  },

  confirmSavedThenOpen(path: string): Promise<void> {
    return ipcRenderer.invoke('windows:confirmSavedThenOpen', path)
  },

  // Moving required tags between a diagram and the diagrams its nodes link to, one level (epic 0230).
  // The links and what to push come from the caller's own live state, which may hold unsaved edits.
  readLinkedRequiredTags(diagramPath: string, relativePaths: string[]): Promise<PullSource> {
    return ipcRenderer.invoke('requiredTags:readChildren', diagramPath, relativePaths)
  },

  previewPushRequiredTags(diagramPath: string, requests: PushRequest[]): Promise<PushResult> {
    return ipcRenderer.invoke('requiredTags:previewPush', diagramPath, requests)
  },

  pushRequiredTags(diagramPath: string, requests: PushRequest[]): Promise<PushResult> {
    return ipcRenderer.invoke('requiredTags:push', diagramPath, requests)
  },

  // Crash recovery — see ADR 0040. path is null for a diagram
  // that hasn't been saved yet, in which case sessionId is what actually
  // keys the recovery snapshot (see recovery.ts's keyFor). noteDrafts
  // rides alongside diagram, not inside it — see recovery.ts's own comment
  // on RecoveryEnvelope for why.
  writeRecoverySnapshot(
    path: string | null,
    sessionId: string,
    diagram: DiagramFile,
    noteDrafts: Record<string, string>,
    noteBaselines?: Record<string, NoteBaseline>
  ): Promise<void> {
    return ipcRenderer.invoke('recovery:write', path, sessionId, diagram, noteDrafts, noteBaselines)
  },

  deleteRecoverySnapshot(path: string | null, sessionId: string): Promise<void> {
    return ipcRenderer.invoke('recovery:delete', path, sessionId)
  },

  checkRecoveryForPath(path: string): Promise<RecoverySnapshot | null> {
    return ipcRenderer.invoke('recovery:checkForPath', path)
  },

  // Startup orphan scan (main-driven) tells a freshly created window to
  // load a recovered diagram instead of starting blank — subscribed once
  // per window, unsubscribed on unmount.
  onRecoveredOrphan(callback: (snapshot: RecoverySnapshot) => void): () => void {
    const listener = (_event: unknown, snapshot: RecoverySnapshot): void => callback(snapshot)
    ipcRenderer.on('recovery:loadOrphan', listener)
    return () => ipcRenderer.off('recovery:loadOrphan', listener)
  },

  // Real OS close (close button, Alt+F4) — main asks the renderer whether
  // it's safe to close; this event fires that request. requestCloseDecision
  // shows the native Save/Discard/Cancel dialog and returns the choice;
  // closeApproved tells main it's now safe to actually close the window.
  onCloseRequested(callback: () => void): () => void {
    const listener = (): void => callback()
    ipcRenderer.on('window:closeRequested', listener)
    return () => ipcRenderer.off('window:closeRequested', listener)
  },

  // `detail`: an optional one-line change-count
  // ("3 modified, 1 added") shown in the native dialog's detail text.
  requestCloseDecision(detail?: string): Promise<'save' | 'discard' | 'cancel'> {
    return ipcRenderer.invoke('windows:requestCloseDecision', detail)
  },

  closeApproved(path: string | null, sessionId: string): Promise<void> {
    return ipcRenderer.invoke('windows:closeApproved', path, sessionId)
  },

  // Real per-OS preferences file, replacing localStorage
  // — see appPreferences.ts. readPreferences returns null when the file
  // doesn't exist yet (fresh install, or upgrading from a build predating it);
  // the renderer's usePreferences falls back to its own already-present
  // localStorage in that case, one-time migration, before defaults.
  readPreferences(): Promise<AppPreferences | null> {
    return ipcRenderer.invoke('preferences:read')
  },

  writePreferences(preferences: AppPreferences): Promise<void> {
    return ipcRenderer.invoke('preferences:write', preferences)
  },

  // Cross-window live sync — the replacement for the `storage` event a
  // shared localStorage key gave for free.
  onPreferencesChanged(callback: (preferences: AppPreferences) => void): () => void {
    const listener = (_event: unknown, preferences: AppPreferences): void => callback(preferences)
    ipcRenderer.on('preferences:changed', listener)
    return () => ipcRenderer.off('preferences:changed', listener)
  },

  // About screen — package.json's version via Electron's own
  // app.getVersion(). Not cached here; called once per About
  // open, cheap enough not to bother.
  getAppVersion(): Promise<string> {
    return ipcRenderer.invoke('app:getVersion')
  },

  // Help -> Remove all app data. Neither takes a path: main decides what is removed.
  describeDataRemoval(): Promise<RemovalSummary> {
    return ipcRenderer.invoke('removeData:describe')
  },
  removeAllData(): Promise<RemovalSummary> {
    return ipcRenderer.invoke('removeData:run')
  },

  // Help -> Debug log: the warnings and errors since the app started, kept in memory by main only.
  // The page reports its own errors one way (reportLog); main scrubs what it is given.
  listLog(): Promise<LogEntry[]> {
    return ipcRenderer.invoke('log:list')
  },

  clearLog(): Promise<void> {
    return ipcRenderer.invoke('log:clear')
  },

  reportLog(level: 'warn' | 'error', message: string, hint?: string): void {
    ipcRenderer.send('log:report', level, message, hint)
  },

  onLogEntry(callback: (entry: LogEntry) => void): () => void {
    const listener = (_event: unknown, entry: LogEntry): void => callback(entry)
    ipcRenderer.on('log:entry', listener)
    return () => ipcRenderer.off('log:entry', listener)
  },

  onLogCleared(callback: () => void): () => void {
    const listener = (): void => callback()
    ipcRenderer.on('log:cleared', listener)
    return () => ipcRenderer.off('log:cleared', listener)
  },

  // AI -> Set up a folder for AI agents: folder picker + file
  // writes happen in main; null means the user cancelled the picker.
  enableAiInFolder(): Promise<AiFolderResult | null> {
    return ipcRenderer.invoke('ai:enableInFolder')
  },

  // AI -> Install Claude Desktop extension (ADR 0110): main shows the dialogs
  // and asks the OS to open the bundled .mcpb.
  installClaudeExtension(): Promise<ClaudeExtensionOutcome> {
    return ipcRenderer.invoke('ai:installExtension')
  },

  // AI -> Install the MCP server for -> Other apps (ADR 0110): whether the dialog can open, the OS
  // folder picker it uses, and the settings main makes for the folder and the two switches.
  mcpServerAvailability(): Promise<McpServerAvailability> {
    return ipcRenderer.invoke('ai:mcpServerAvailability')
  },

  pickMcpFolder(): Promise<string | null> {
    return ipcRenderer.invoke('ai:pickMcpFolder')
  },

  mcpServerSettings(choice: McpSettingsChoice): Promise<McpSettingsResult> {
    return ipcRenderer.invoke('ai:mcpServerSettings', choice)
  },

  // Diagram metamodels (ADR 0131): where they live, choosing that folder, and making a new one
  // from the template (a save dialog; the file is never overwritten).
  getMetamodelsFolder(): Promise<MetamodelsFolderInfo> {
    return ipcRenderer.invoke('metamodels:getFolder')
  },

  listMetamodels(): Promise<MetamodelListing[]> {
    return ipcRenderer.invoke('metamodels:list')
  },

  loadMetamodel(id: string): Promise<string | null> {
    return ipcRenderer.invoke('metamodels:load', id)
  },

  chooseMetamodelsFolder(): Promise<string | null> {
    return ipcRenderer.invoke('metamodels:chooseFolder')
  },

  createMetamodel(): Promise<NewMetamodelResult> {
    return ipcRenderer.invoke('metamodels:create')
  },

  // Style palette export/import — returns false/null
  // on cancel, same "no error, just nothing happened" convention as
  // diagram:pickSavePath.
  exportStylePalette(json: string): Promise<boolean> {
    return ipcRenderer.invoke('stylePalette:exportToFile', json)
  },

  importStylePalette(): Promise<{ name: string; content: string } | null> {
    return ipcRenderer.invoke('stylePalette:importFromFile')
  },

  // PNG export — dataUrl is a data:image/png;base64,...
  // string from html-to-image's toPng(), same false-on-cancel convention
  // as exportStylePalette.
  exportPngToFile(dataUrl: string, suggestedFilename: string): Promise<boolean> {
    return ipcRenderer.invoke('export:pngToFile', dataUrl, suggestedFilename)
  },

  // SVG export (ADR 0124) — the finished document text; same false-on-cancel convention.
  exportSvgToFile(svg: string, suggestedFilename: string): Promise<boolean> {
    return ipcRenderer.invoke('export:svgToFile', svg, suggestedFilename)
  },
  exportDrawioToFile(xml: string, suggestedFilename: string): Promise<boolean> {
    return ipcRenderer.invoke('export:drawioToFile', xml, suggestedFilename)
  },
  // The HTML export: the finished page, and the notes it holds (read only from inside the diagram's folder).
  exportHtmlToFile(html: string, suggestedFilename: string): Promise<boolean> {
    return ipcRenderer.invoke('export:htmlToFile', html, suggestedFilename)
  },
  readNotesForExport(
    diagramPath: string,
    relativePaths: string[]
  ): Promise<Record<string, string>> {
    return ipcRenderer.invoke('export:readNotes', diagramPath, relativePaths)
  },

  // Copy/paste — the real OS clipboard. The preload is
  // sandboxed (ADR 0112), which has no `clipboard` module, so main does it
  // (main/canvas/clipboard.ts); the read is synchronous because paste is.
  copyToClipboard(text: string): void {
    ipcRenderer.send('clipboard:writeText', text)
  },

  readClipboardText(): string {
    return ipcRenderer.sendSync('clipboard:readText')
  },

  // The only thing the renderer needs to know about the host OS (to hide menu
  // items that exist for Windows/macOS only). Replaces the broad
  // @electron-toolkit/preload bridge, which exposed arbitrary IPC and a copy of
  // process.env to the page (ADR 0112).
  platform: process.platform
}

// Use `contextBridge` APIs to expose Electron APIs to
// renderer only if context isolation is enabled, otherwise
// just add to the DOM global.
if (process.contextIsolated) {
  try {
    contextBridge.exposeInMainWorld('api', api)
  } catch (error) {
    console.error(error)
  }
} else {
  // @ts-ignore (define in dts)
  window.api = api
}
