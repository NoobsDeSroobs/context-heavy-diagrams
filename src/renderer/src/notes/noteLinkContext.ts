import { createContext } from 'react'
import type { NoteLink } from '@shared/notes/noteLinks'

// What a link in a note's preview needs: whether it leads anywhere, and what hovering and clicking
// it do. Null where links are only text (the peek card).
export interface NoteLinkActions {
  isDead: (link: NoteLink) => boolean
  hover: (link: NoteLink | null) => void
  follow: (link: NoteLink) => void
}

export const NoteLinkContext = createContext<NoteLinkActions | null>(null)
