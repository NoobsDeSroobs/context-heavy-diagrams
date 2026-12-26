import { useEffect, type RefObject } from 'react'

// Flashes an element's frame each time `count` goes up. The class is taken off first and the layout
// read, so a flash already running starts again.
export function useFlash(ref: RefObject<HTMLElement | null>, count: number): void {
  useEffect(() => {
    const element = ref.current
    if (!element || count === 0) return
    element.classList.remove('note-flash')
    void element.offsetWidth
    element.classList.add('note-flash')
  }, [ref, count])
}
