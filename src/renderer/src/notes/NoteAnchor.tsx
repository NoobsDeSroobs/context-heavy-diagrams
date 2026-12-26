import { useContext, useEffect, type AnchorHTMLAttributes, type MouseEvent } from 'react'
import { parseNoteLink } from '@shared/notes/noteLinks'
import { NoteLinkContext } from './noteLinkContext'

// The link of a note's preview. One into the diagram is followed here and never navigates the window
// (ADR 0112); any other stays an ordinary link.
export default function NoteAnchor({
  href,
  children,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement> & { node?: unknown }): React.JSX.Element {
  // react-markdown's syntax node is not an attribute of the link.
  const rest = { ...props }
  delete rest.node
  const actions = useContext(NoteLinkContext)
  const link = actions ? parseNoteLink(href) : null
  const hover = actions?.hover
  const isLink = link !== null
  // A link that goes away under the pointer never sees it leave.
  useEffect(() => (isLink ? () => hover?.(null) : undefined), [isLink, hover])

  if (!actions || !link) {
    return (
      <a href={href} {...rest}>
        {children}
      </a>
    )
  }
  const dead = actions.isDead(link)
  const follow = (event: MouseEvent): void => {
    event.preventDefault()
    actions.follow(link)
  }
  return (
    <a
      href={href}
      className={dead ? 'note-link note-link-dead' : 'note-link'}
      onClick={follow}
      onAuxClick={(event) => event.preventDefault()}
      onMouseEnter={() => actions.hover(link)}
      onMouseLeave={() => actions.hover(null)}
    >
      {children}
    </a>
  )
}
