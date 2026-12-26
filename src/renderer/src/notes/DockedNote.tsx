import { useRef, type ReactNode } from 'react'
import { useFlash } from './useFlash'

// The note's place in the dock, which flashes when a link asks for the note already there.
export default function DockedNote({
  flash,
  children
}: {
  flash: number
  children: ReactNode
}): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useFlash(ref, flash)
  return (
    <div ref={ref} className="docked-note">
      {children}
    </div>
  )
}
