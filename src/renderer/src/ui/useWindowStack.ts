import { useCallback, useEffect, useRef, useState } from 'react'

// Above the canvas and the dock, below modal dialogs (z 100).
const BASE_Z = 60

export interface WindowStack {
  // Keys in the order they were last brought forward, the front one last.
  raised: string[]
  raise: (key: string) => void
}

// Which floating window is in front: the one opened or clicked last. One stack for every kind of
// window, each known by a key.
export function useWindowStack(): WindowStack {
  const [raised, setRaised] = useState<string[]>([])
  const raise = useCallback((key: string) => {
    setRaised((prev) =>
      prev[prev.length - 1] === key ? prev : [...prev.filter((k) => k !== key), key]
    )
  }, [])
  return { raised, raise }
}

// Puts a window that has just opened at the front, and gives the open windows back to front with
// the z-index of each.
export function useStackOrder(
  openKeys: string[],
  { raised, raise }: WindowStack
): { order: string[]; zIndexOf: (key: string) => number } {
  const seen = useRef<Set<string>>(new Set())
  const joined = openKeys.join('\n')
  useEffect(() => {
    const now = new Set(joined === '' ? [] : joined.split('\n'))
    for (const key of now) if (!seen.current.has(key)) raise(key)
    seen.current = now
  }, [joined, raise])

  // A key not raised yet has just opened.
  const rank = (key: string): number => {
    const index = raised.indexOf(key)
    return index < 0 ? raised.length : index
  }
  const order = [...openKeys].sort((a, b) => rank(a) - rank(b))
  return { order, zIndexOf: (key) => BASE_Z + order.indexOf(key) }
}
