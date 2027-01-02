import { useEffect, useState } from 'react'

// The value once it has stayed the same for `ms`, for work too slow to do at every change. The first
// value after none is given at once, and none is given as soon as there is none.
export function useSettled<T>(value: T | null, ms: number): T | null {
  const [settled, setSettled] = useState(value)
  const first = value === null || settled === null
  useEffect(() => {
    const timer = setTimeout(() => setSettled(() => value), first ? 0 : ms)
    return () => clearTimeout(timer)
  }, [value, first, ms])
  return value === null ? null : (settled ?? value)
}
