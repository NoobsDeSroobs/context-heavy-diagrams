import { useCallback, useEffect, useRef, useState } from 'react'
import type { Edge, Node } from '@xyflow/react'
import {
  loadedNoteShadow,
  HUB_KEY,
  markSaved,
  planSave,
  recoveredNoteShadow,
  resolveConflicts,
  type DeletedNote,
  type NoteBaseline,
  type NoteShadow,
  type PlanNoteInput,
  type SavedNote,
  type SaveDocumentRequest,
  type SaveOutcome,
  type Stamp
} from '@shared/document/documentSave'
import {
  applySaveAsRefs,
  refNodesOf,
  type SaveAsOptions,
  type SaveAsPlan
} from '@shared/document/saveAsCopy'
import { derivedNotesPaths, type NoteOwner } from '@shared/notes/notePaths'
import { comparablePath, notePathsOf, notesOfRemovedElements } from '@shared/notes/orphanNotes'
import type {
  DiagramFile,
  DiagramSecurity,
  EdgeDirectionSet,
  EdgeLabelBackground,
  GravityPreset,
  VisibilitySet,
  Story,
  HighlightDefinition,
  JsonValue,
  LegendEntry,
  RequiredTagDefinition
} from '@shared/diagram'
import type { IconPackNote } from '@shared/icons/schema'
import { showAlert } from '../ui/alerts'
import type { CanvasApi } from '../canvas/canvasApi'
import { rewrites } from '../canvas/savedState'
import { noteName } from '../notes/notesLabels'
import type { ReferenceWindowEntry } from '../references/useReferences'
import { askConflictResolution, type ConflictItem } from './conflictPrompt'
import { toDiagramFile } from './diagramConversion'
import { SaveAbortedError, isSaveAborted } from './saveAborted'
import { askSaveAs } from './saveAsPrompt'

export interface SaveInputs {
  nodes: Node[]
  edges: Edge[]
  diagramMetadata: Record<string, JsonValue>
  requiredTags: RequiredTagDefinition[]
  highlights: HighlightDefinition[]
  legend: LegendEntry[]
  gravityPresets: GravityPreset[]
  diagramMaxConnectionPointsPerSide: number | undefined
  diagramFontFamily: string | undefined
  diagramEdgeLabelBackground: EdgeLabelBackground | undefined
  visibilitySets: VisibilitySet[]
  stories: Story[]
  edgeDirectionSets: EdgeDirectionSet[]
  activeEdgeDirectionSetId: string | undefined
  security: DiagramSecurity
  hubDirty: boolean
  setHubDirty: React.Dispatch<React.SetStateAction<boolean>>
  noteShadows: Record<string, NoteShadow>
  setNoteShadows: React.Dispatch<React.SetStateAction<Record<string, NoteShadow>>>
  setReferenceWindows: React.Dispatch<React.SetStateAction<ReferenceWindowEntry[]>>
  setCurrentPath: React.Dispatch<React.SetStateAction<string | null>>
  sessionIdRef: React.MutableRefObject<string>
  loadedSavedWithRef: React.MutableRefObject<string | undefined>
  // What the loaded file said about the icon packs it uses; the save rewrites the list (ADR 0188)
  // and keeps these notes for a pack this machine does not have.
  iconPackNotes: IconPackNote[]
  // Reloads the diagram file from disk keeping unsaved note edits — set once
  // loadDiagramIntoCanvas exists (it is declared after persistDiagram).
  reloadHubRef: React.MutableRefObject<((path: string) => Promise<void>) | null>
  hubBaselineRef: React.MutableRefObject<{ path: string | null; stamp: Stamp }>
  // What each element's note pointed at when the diagram was last loaded or saved: an element that
  // is gone from the diagram at the next save takes its note file with it.
  savedNotePathsRef: React.MutableRefObject<Record<string, string>>
  // The text of notes deleted that way, by the id of their element, so undoing the removal gets the
  // note back at the next save. In memory only.
  deletedNotesRef: React.MutableRefObject<Record<string, DeletedNote>>
  // The diagram was written: the outside-change notice no longer applies to it.
  clearOutsideChanges: () => void
  endNoteSession: () => void
}

export interface SaveState {
  showSavedFlash: boolean
  persistDiagram: (
    path: string,
    nodesToSave: Node[],
    opts?: { forceHub?: boolean; saveAs?: { options: SaveAsOptions; plan: SaveAsPlan } }
  ) => Promise<Node[]>
  handleSave: () => Promise<void>
  handleSaveAs: () => Promise<void>
  performSaveNow: (nodesToSave: Node[], currentPathNow: string | null) => Promise<string | null>
}

// Saving the diagram and the notes it owns (ADR 0040).
export function useSave(
  { store, setNodes, currentPath }: CanvasApi,
  {
    nodes,
    edges,
    diagramMetadata,
    requiredTags,
    highlights,
    legend,
    gravityPresets,
    diagramMaxConnectionPointsPerSide,
    diagramFontFamily,
    diagramEdgeLabelBackground,
    visibilitySets,
    stories,
    edgeDirectionSets,
    activeEdgeDirectionSetId,
    security,
    hubDirty,
    setHubDirty,
    noteShadows,
    setNoteShadows,
    setReferenceWindows,
    setCurrentPath,
    sessionIdRef,
    loadedSavedWithRef,
    iconPackNotes,
    reloadHubRef,
    hubBaselineRef,
    savedNotePathsRef,
    deletedNotesRef,
    clearOutsideChanges,
    endNoteSession
  }: SaveInputs
): SaveState {
  // Brief post-save confirmation next to the toolbar's Save button — see
  // flashSaved below. Purely transient UI state, not persisted, not reset
  // on load (nothing to reset — it's already false by the time any load
  // finishes).
  const [showSavedFlash, setShowSavedFlash] = useState(false)
  const savedFlashTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  // Saves the diagram and the notes it owns as one operation (ADR 0040) and syncs canvas
  // state to what was written. It is the one place a diagram is persisted, so every save-adjacent
  // flow (manual save, link creation, forward link navigation) goes through it.
  //
  // Flow: build the desired file set (a note's path follows its label, derived now, never stored),
  // plan (planSave: which files are written or moved, is the diagram itself rewritten), then main
  // verifies every file it would overwrite against the disk and applies the writes in the
  // crash-safe order. A conflict writes nothing; the user is asked once and the request is re-sent
  // with overwrite. Only files with something to save are touched: editing one note doesn't rewrite
  // the diagram unless a path in it changes. forceHub: the caller changed the diagram outside
  // normal dirty tracking (link creation).
  const persistDiagram = useCallback(
    async (
      path: string,
      nodesToSave: Node[],
      opts?: { forceHub?: boolean; saveAs?: { options: SaveAsOptions; plan: SaveAsPlan } }
    ): Promise<Node[]> => {
      // What was typed up to here is a step of its own, before the save adds any.
      endNoteSession()
      const read = store.settle()
      let savedNodes = nodesToSave

      // Save As: the references go where the plan puts them, and notes that were not
      // ticked are left out entirely, unsaved edits to them included.
      const saveAs = opts?.saveAs
      if (saveAs) {
        savedNodes = applySaveAsRefs(
          savedNodes as { id: string; data: Record<string, unknown> }[] as Node[],
          saveAs.plan,
          saveAs.options
        )
      }
      const dropNotes = saveAs !== undefined && !saveAs.options.notes

      // Save As / first save: paths relative to the old location are meaningless.
      const baseline = hubBaselineRef.current
      const newLocation = baseline.path !== path
      const owners: (NoteOwner & { nodeNotesPath: string | null })[] = []
      for (const n of dropNotes ? [] : savedNodes) {
        const nodeNotesPath = typeof n.data?.notes === 'string' ? n.data.notes : null
        if (nodeNotesPath === null && !noteShadows[n.id]) continue
        const label = typeof n.data?.label === 'string' ? n.data.label : ''
        owners.push({ id: n.id, label, nodeNotesPath })
      }
      // Names are made for all the notes together, so two never end up with the same one.
      const desiredPaths = derivedNotesPaths(path, owners)
      // An element brought back by undo after its note was deleted at an earlier save: the note's
      // text is written again, unless the person has edited it since.
      const shadowOf = (id: string): NoteShadow | undefined => {
        const shadow = noteShadows[id]
        const deleted = deletedNotesRef.current[id]
        return deleted && !shadow?.dirty ? recoveredNoteShadow(id, null, deleted.content) : shadow
      }
      const notes: PlanNoteInput[] = owners.map((o) => ({
        nodeId: o.id,
        desiredPath: desiredPaths.get(o.id) as string,
        nodeNotesPath: o.nodeNotesPath,
        shadow: shadowOf(o.id)
      }))
      // The notes of elements removed since the diagram was loaded or last saved go with them. Not
      // for a Save As: the old paths belong to the other folder.
      const deleteNotes = newLocation
        ? []
        : notesOfRemovedElements(savedNotePathsRef.current, savedNodes)
      const plan = planSave({
        hubDirty: hubDirty || !!opts?.forceHub || newLocation,
        newLocation,
        notes
      })

      // Sets (or, for null, removes) each listed node's note path.
      const withPaths = (list: Node[], paths: Record<string, string | null>): Node[] =>
        list.map((n) => {
          const p = paths[n.id]
          if (p === undefined || (n.data?.notes ?? null) === p) return n
          const data = { ...n.data }
          if (p === null) delete data.notes
          else data.notes = p
          return { ...n, data }
        })
      savedNodes = withPaths(savedNodes, plan.finalPaths)

      // Where each note's node points if that note does not reach its new path
      // (held back by a conflict, or nothing to move): its old path, or none. A note that could
      // not be copied to a new place has no old path to fall back on: that is the previous folder.
      const fallbackPaths: Record<string, string | null> = {}
      const sentContent: Record<string, string> = {}
      for (const op of plan.ops) {
        fallbackPaths[op.nodeId] = op.kind === 'copy' ? null : op.from
        if (op.kind === 'write') sentContent[op.nodeId] = op.content
      }
      const buildDiagram = (list: Node[]): DiagramFile => ({
        ...toDiagramFile(
          list,
          edges,
          diagramMetadata,
          requiredTags,
          highlights,
          legend,
          gravityPresets,
          diagramMaxConnectionPointsPerSide,
          edgeDirectionSets,
          activeEdgeDirectionSetId,
          security,
          diagramFontFamily,
          visibilitySets,
          stories,
          diagramEdgeLabelBackground
        ),
        savedWith: loadedSavedWithRef.current,
        iconPacks: iconPackNotes
      })
      const request: SaveDocumentRequest = {
        diagramPath: path,
        sessionId: sessionIdRef.current,
        diagram: buildDiagram(savedNodes),
        writeHub: plan.writeHub,
        expectedHubStamp: newLocation ? null : baseline.stamp,
        ops: plan.ops,
        fallbackPaths,
        overwrite: false,
        previousDiagramPath: newLocation ? baseline.path : null,
        deleteNotes,
        assets: saveAs?.plan.assets
      }

      // Records what actually reached disk on each note's shadow; text typed
      // while the save was in flight stays dirty (markSaved).
      const applyNoteResults = (results: Record<string, SavedNote>): void => {
        setNoteShadows((prev) => {
          const next = { ...prev }
          for (const [id, r] of Object.entries(results)) {
            const shadow = next[id]
            if (shadow) {
              next[id] = markSaved(
                shadow,
                r.path,
                r.stamp,
                sentContent[id] ?? shadow.baselineContent
              )
            }
          }
          return next
        })
      }
      const completed = new Set<string>()
      // Where each note ended up: not always where it was sent (a name already taken is not used).
      const landed: Record<string, string> = {}
      let hubWrittenEver = false
      const applySaved = (o: Extract<SaveOutcome, { status: 'saved' }>): void => {
        applyNoteResults(o.notes)
        for (const [id, r] of Object.entries(o.notes)) {
          completed.add(id)
          landed[id] = r.path
        }
        // Remember the text of each deleted note under the element that owned it.
        for (const gone of o.deletedNotes) {
          for (const [id, path] of Object.entries(savedNotePathsRef.current)) {
            if (comparablePath(path) === comparablePath(gone.path)) {
              deletedNotesRef.current[id] = gone
            }
          }
        }
        if (o.hubWritten) {
          hubBaselineRef.current = { path, stamp: o.hubStamp }
          hubWrittenEver = true
        }
        if (o.warnings.length > 0) showAlert(o.warnings.join('\n'))
      }
      const failure = (o: Extract<SaveOutcome, { status: 'failed' }>): Error => {
        applyNoteResults(o.notes)
        if (o.hubWritten) hubBaselineRef.current = { path, stamp: o.hubStamp }
        return new Error(
          `${o.error} (${Object.keys(o.notes).length} note file(s) had already been written; the diagram file ${o.hubWritten ? 'was' : 'was not'} written)`
        )
      }

      // Save everything that can be saved first; conflicts (edited here AND
      // changed on disk) are held back by main and handled at the end.
      const first = await window.api.saveDocument(request)
      if (first.status === 'failed') throw failure(first)
      applySaved(first)
      let aborted = false
      let hubToReload = false
      if (first.conflicts.length > 0) {
        // What is left unsaved now exists only in memory until the user decides,
        // so snapshot it BEFORE asking: a crash during the popup or after Cancel
        // must still be recoverable. The periodic autosave can't be relied on
        // here — it may not have run yet, and an older snapshot predates the
        // diagram file just written, so recovery would ignore it.
        try {
          const heldPaths: Record<string, string | null> = {}
          const drafts: Record<string, string> = {}
          const baselines: Record<string, NoteBaseline> = {}
          for (const op of plan.ops) {
            if (completed.has(op.nodeId)) continue
            heldPaths[op.nodeId] = fallbackPaths[op.nodeId]
            const shadow = noteShadows[op.nodeId]
            if (op.kind === 'write' && shadow) {
              drafts[op.nodeId] = op.content
              baselines[op.nodeId] = {
                originalPath: shadow.originalPath,
                stamp: shadow.baselineStamp,
                baselineContent: shadow.baselineContent
              }
            }
          }
          await window.api.writeRecoverySnapshot(
            path,
            sessionIdRef.current,
            buildDiagram(withPaths(savedNodes, heldPaths)),
            drafts,
            baselines
          )
        } catch {
          // Best effort — never let the safety net block the save flow.
        }
        const items: ConflictItem[] = first.conflicts.map((c) =>
          c.kind === 'hub'
            ? { key: HUB_KEY, kind: 'hub', label: 'The diagram file' }
            : {
                key: c.nodeId ?? '',
                kind: 'note',
                label: noteName(savedNodes.find((n) => n.id === c.nodeId)),
                existingPath: c.exists ? c.path : undefined
              }
        )
        const decisions = await askConflictResolution(items)
        if (decisions === null) {
          aborted = true
        } else {
          // Per-file resolution (ADR 0040): what to overwrite, what to take from disk.
          const pendingOps = plan.ops.filter((op) => first.remaining.nodeIds.includes(op.nodeId))
          const resolution = resolveConflicts(pendingOps, decisions)
          for (const id of resolution.adoptDiskNodeIds) {
            delete sentContent[id] // my text is being discarded, never recorded as saved
            // A new note takes the file that was already at its name; any other, its own file.
            const op = pendingOps.find((p) => p.nodeId === id)
            const found = op?.kind === 'write' && op.from === null
            const source = found ? op.to : noteShadows[id]?.originalPath
            if (!source) continue
            const disk = await window.api.readNotesWithStamp(path, source)
            setNoteShadows((prev) =>
              prev[id]
                ? { ...prev, [id]: loadedNoteShadow(id, source, disk.stamp, disk.content) }
                : prev
            )
            // Its element keeps the path: nothing is left to write for it.
            if (found) completed.add(id)
          }
          if (resolution.runOps.length > 0 || resolution.writeHub) {
            const second = await window.api.saveDocument({
              ...request,
              ops: resolution.runOps,
              writeHub: resolution.writeHub,
              overwrite: true
            })
            if (second.status === 'failed') throw failure(second)
            applySaved(second)
          }
          hubToReload = resolution.reloadHub
          // Everything is resolved now, so the snapshot taken before asking is stale
          // (it would offer to "recover" edits that were just saved or discarded). If
          // the diagram is being reloaded, autosave re-snapshots any kept note edits.
          await window.api.deleteRecoverySnapshot(path, sessionIdRef.current)
          await window.api.deleteRecoverySnapshot(null, sessionIdRef.current)
        }
      }

      // The user took the disk's version of the diagram: reload it (unsaved notes
      // are kept) and stop — the plan above was built from state that just changed.
      if (hubToReload) {
        await reloadHubRef.current?.(path)
        showAlert(
          'The diagram was reloaded from disk. Your unsaved note edits were kept — review, then save again.'
        )
        throw new SaveAbortedError()
      }

      // A note that did not complete (missing source, or still held back) leaves
      // its node pointing at the old path.
      const notDone: Record<string, string | null> = {}
      for (const op of plan.ops)
        if (!completed.has(op.nodeId)) notDone[op.nodeId] = fallbackPaths[op.nodeId]
      savedNodes = withPaths(withPaths(savedNodes, notDone), landed)

      // Notes of elements that no longer exist have nothing left to save, unless they hold edits:
      // those stay, and Diagnostics lists them (ADR 0040).
      const liveIds = new Set(savedNodes.map((n) => n.id))
      setNoteShadows((prev) =>
        Object.entries(prev).every(([id, shadow]) => liveIds.has(id) || shadow.dirty)
          ? prev
          : Object.fromEntries(
              Object.entries(prev).filter(([id, shadow]) => liveIds.has(id) || shadow.dirty)
            )
      )

      // The diagram's own state is only finalised if it was actually written (or
      // there was nothing to write). If it was held back it stays dirty.
      if (hubWrittenEver || !plan.writeHub) {
        // The next removal is judged against what is on disk now; a note written back is no longer
        // waiting for it.
        savedNotePathsRef.current = notePathsOf(savedNodes)
        for (const id of completed) delete deletedNotesRef.current[id]
        // What the save wrote back (a renamed note's path, say) is not an edit to undo. A note's
        // first link is one: undoing it takes the link away and leaves the file.
        const sent = new Map(nodesToSave.map((n) => [n.id, n.data]))
        const linked = savedNodes.filter(
          (n) => typeof n.data?.notes === 'string' && typeof sent.get(n.id)?.notes !== 'string'
        )
        const ids = new Set(linked.map((n) => n.id))
        const unlinked = savedNodes.map((n) => {
          if (!ids.has(n.id)) return n
          const data = { ...n.data }
          delete data.notes
          return { ...n, data }
        })
        const untouched = store.settle() === read
        store.amend(rewrites(nodesToSave, unlinked))
        store.quietly(() => {
          setNodes(unlinked)
        })
        if (ids.size > 0) {
          // What this save knows of the notes of the new links, put aside while they are undone.
          let aside: [string, string][] = []
          store.record(() => setNodes(savedNodes), {
            undone: () => {
              aside = Object.entries(savedNotePathsRef.current).filter(([id]) => ids.has(id))
              // No longer a note of the element: removing the element must not delete the file.
              for (const id of ids) delete savedNotePathsRef.current[id]
              // A copy with nothing unsaved goes too, or a later save would link it again.
              setNoteShadows((prev) =>
                Object.fromEntries(
                  Object.entries(prev).filter(([id, shadow]) => !ids.has(id) || shadow.dirty)
                )
              )
            },
            redone: () => {
              for (const [id, notePath] of aside) savedNotePathsRef.current[id] = notePath
            }
          })
        }
        // The file holds what was read, with the links this save made.
        if (!aborted) store.saved(untouched ? store.settle() : read)
        setHubDirty(false)
        clearOutsideChanges()
        if (saveAs) {
          // The copy has its own images, and no notes the person did not ask for.
          setReferenceWindows([])
          if (dropNotes) setNoteShadows({})
        }
      }
      // Something stayed unsaved (the user cancelled): not a "Saved" moment.
      if (aborted) throw new SaveAbortedError()
      return savedNodes
    },
    [
      edges,
      store,
      setNodes,
      diagramMetadata,
      requiredTags,
      highlights,
      legend,
      gravityPresets,
      diagramMaxConnectionPointsPerSide,
      diagramFontFamily,
      diagramEdgeLabelBackground,
      visibilitySets,
      stories,
      edgeDirectionSets,
      activeEdgeDirectionSetId,
      security,
      hubDirty,
      noteShadows,
      setHubDirty,
      setNoteShadows,
      setReferenceWindows,
      hubBaselineRef,
      savedNotePathsRef,
      deletedNotesRef,
      clearOutsideChanges,
      endNoteSession,
      sessionIdRef,
      loadedSavedWithRef,
      iconPackNotes,
      reloadHubRef
    ]
  )

  // Brief "Saved" confirmation next to the toolbar's Save button — without it a successful save gave
  // no feedback at all (there was only ever an alert on *failure*). Re-triggering the
  // timeout on every successful save (not just the first) means rapid
  // successive saves each restart the same visible flash rather than the
  // indicator disappearing mid-flash.
  const flashSaved = useCallback(() => {
    if (savedFlashTimeoutRef.current != null) clearTimeout(savedFlashTimeoutRef.current)
    setShowSavedFlash(true)
    savedFlashTimeoutRef.current = setTimeout(() => setShowSavedFlash(false), 2000)
  }, [])

  useEffect(() => {
    return () => {
      if (savedFlashTimeoutRef.current != null) clearTimeout(savedFlashTimeoutRef.current)
    }
  }, [])

  const performSave = useCallback(
    async (forceNewPath: boolean) => {
      try {
        let path = forceNewPath ? null : currentPath
        if (!path) {
          path = await window.api.pickSavePath()
          if (!path) return
        }
        await persistDiagram(path, nodes)
        setCurrentPath(path)
        flashSaved()
      } catch (error) {
        if (isSaveAborted(error)) return
        showAlert(`Save failed: ${error instanceof Error ? error.message : String(error)}`)
      }
    },
    [currentPath, nodes, persistDiagram, flashSaved, setCurrentPath]
  )

  const handleSave = useCallback(() => performSave(false), [performSave])

  // Save As asks what to copy, then saves the diagram and the copied files to the new
  // place. A diagram that has never been saved has nothing to copy: the plain picker.
  const handleSaveAs = useCallback(async () => {
    if (!currentPath) return performSave(true)
    try {
      const choice = await askSaveAs({
        currentPath,
        planFor: (newPath, options) =>
          window.api.planSaveAs({ currentPath, newPath, options, nodes: refNodesOf(nodes) })
      })
      if (!choice) return
      await persistDiagram(choice.path, nodes, {
        saveAs: { options: choice.options, plan: choice.plan }
      })
      setCurrentPath(choice.path)
      flashSaved()
    } catch (error) {
      if (isSaveAborted(error)) return
      showAlert(`Save failed: ${error instanceof Error ? error.message : String(error)}`)
    }
  }, [currentPath, nodes, performSave, persistDiagram, setCurrentPath, flashSaved])

  // Shared by the close-prompt's Save and the drop-prompt's "Save & Open Here": both need "pick a
  // path if there isn't one, then persist" outside an interactive Save click, so it takes its
  // inputs as arguments instead of closing over possibly stale `currentPath`/`nodes` (callers track
  // fresh values via refs, as persistDiagram does with nodesToSave). Returns the path saved to, or
  // null if cancelled or failed.
  const performSaveNow = useCallback(
    async (nodesToSave: Node[], currentPathNow: string | null): Promise<string | null> => {
      let path = currentPathNow
      if (!path) {
        path = await window.api.pickSavePath()
        if (!path) return null
      }
      try {
        await persistDiagram(path, nodesToSave)
        setCurrentPath(path)
        return path
      } catch (error) {
        if (isSaveAborted(error)) return null
        showAlert(`Save failed: ${error instanceof Error ? error.message : String(error)}`)
        return null
      }
    },
    [persistDiagram, setCurrentPath]
  )

  return { showSavedFlash, persistDiagram, handleSave, handleSaveAs, performSaveNow }
}
