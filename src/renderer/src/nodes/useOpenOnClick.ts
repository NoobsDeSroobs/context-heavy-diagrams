import { useCallback, type MouseEvent } from 'react'
import { useDiagramContext } from '../canvas/useDiagramContext'

// Ctrl/Cmd+click on an element opens its note; with Shift as well, its linked diagram (or the choice
// of making one). `note` and `link` say which of the two this kind of element has. An opened note
// that is not written in makes no file. multiSelectionKeyCode is Shift (Canvas), so Ctrl/Cmd+click
// is free of React Flow's own selection toggle.
export function useOpenOnClick(
  id: string,
  { note = false, link = false }: { note?: boolean; link?: boolean }
): (event: MouseEvent<HTMLElement>) => void {
  const { openNotesPanel, handleLinkClick } = useDiagramContext()
  return useCallback(
    (event: MouseEvent<HTMLElement>) => {
      if (!(event.ctrlKey || event.metaKey)) return
      if (event.shiftKey) {
        if (!link) return
        // Shift also adds to the selection, which this click is not for.
        event.stopPropagation()
        handleLinkClick(id, event.clientX, event.clientY)
        return
      }
      // The presenter hides the panel a note opens in.
      if (note && !event.currentTarget.closest('.is-presenting')) openNotesPanel(id)
    },
    [id, note, link, openNotesPanel, handleLinkClick]
  )
}
