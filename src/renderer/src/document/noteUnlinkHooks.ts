import type { NoteShadow } from '@shared/document/documentSave'
import type { StepHooks } from '../canvas/diagramStore'

// What has to be forgotten when a step takes the note link away from elements that stay, and
// remembered again when the link comes back: `undone` is the link gone, `redone` the link back.
export function noteUnlinkHooks(
  ids: ReadonlySet<string>,
  savedNotePathsRef: React.MutableRefObject<Record<string, string>>,
  setNoteShadows: React.Dispatch<React.SetStateAction<Record<string, NoteShadow>>>
): StepHooks {
  // What the last save knew of these notes, put aside while the links are gone.
  let aside: [string, string][] = []
  return {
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
  }
}
