import { useEffect } from 'react'
import type { DiagramStore } from './diagramStore'

const TYPED = new Set(['text', 'number', 'color', 'range', 'search', 'url', 'email'])

const isField = (target: EventTarget | null): target is HTMLInputElement | HTMLTextAreaElement =>
  target instanceof HTMLTextAreaElement ||
  (target instanceof HTMLInputElement && TYPED.has(target.type))

// Editing a field is one undo step: from entering it to leaving it, to Enter, or for a slider and a
// colour picker to letting go. Listens on the document, so that every field of every panel counts.
export function useFocusSteps(store: DiagramStore): void {
  useEffect(() => {
    const hold = (field: Element): void =>
      store.hold(() => field.isConnected && document.activeElement === field)
    const settle = (field: Element): void => {
      store.release()
      hold(field)
    }
    const onFocusIn = (e: FocusEvent): void => {
      if (isField(e.target)) hold(e.target)
    }
    const onFocusOut = (e: FocusEvent): void => {
      if (isField(e.target)) store.release()
    }
    const onKeyDown = (e: KeyboardEvent): void => {
      if (e.key === 'Enter' && e.target instanceof HTMLInputElement && isField(e.target)) {
        settle(e.target)
      }
    }
    const onChange = (e: Event): void => {
      const field = e.target
      if (field instanceof HTMLInputElement && (field.type === 'range' || field.type === 'color')) {
        settle(field)
      }
    }
    // Every gesture is a mouse one, so letting go of the button ends it, should its own end never
    // be reported: it would swallow every change after it. A moment later, so that what the drop
    // writes is still part of it.
    const onPointerUp = (): void => {
      setTimeout(() => {
        store.end()
        if (isField(document.activeElement)) hold(document.activeElement)
      })
    }
    window.addEventListener('pointerup', onPointerUp, true)
    document.addEventListener('focusin', onFocusIn)
    document.addEventListener('focusout', onFocusOut)
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('change', onChange)
    return () => {
      window.removeEventListener('pointerup', onPointerUp, true)
      document.removeEventListener('focusin', onFocusIn)
      document.removeEventListener('focusout', onFocusOut)
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('change', onChange)
    }
  }, [store])
}
