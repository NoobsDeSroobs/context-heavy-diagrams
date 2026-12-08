import { useState } from 'react'

// An explanation that is one line until the person asks for the rest, so a panel opens short.
export default function ExpandableHint({
  className,
  lead,
  more
}: {
  className?: string
  lead: string
  more: string
}): React.JSX.Element {
  const [open, setOpen] = useState(false)
  return (
    <p className={className}>
      {lead}
      {open && ` ${more}`}{' '}
      <button
        type="button"
        className="expandable-hint-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {open ? 'Read less' : 'Read more'}
      </button>
    </p>
  )
}
