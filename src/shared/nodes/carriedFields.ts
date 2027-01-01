import type { DiagramNode } from './schema.ts'

// What a type of element does not carry. A container groups; an entity describes: a container takes
// no icons and no link to another diagram. Text explains the picture and has no context of its own:
// it takes no note and no link. A file from an earlier version may hold them: the reader drops them
// (a note's file stays on disk), and the writer never writes them.
export const carriesIcons = (type: string | undefined): boolean => type !== 'container'
export const carriesNote = (type: string | undefined): boolean => type !== 'text'
export const carriesLink = (type: string | undefined): boolean =>
  type !== 'container' && type !== 'text'

// The node without the fields its type does not carry; the same node when it holds none.
export function withoutUncarriedFields(node: DiagramNode): DiagramNode {
  const dropIcons = !carriesIcons(node.type) && node.data.icons !== undefined
  const dropNote = !carriesNote(node.type) && node.data.notes !== undefined
  const dropLink = !carriesLink(node.type) && node.data.linkedDiagram !== undefined
  if (!dropIcons && !dropNote && !dropLink) return node
  const data = { ...node.data }
  if (dropIcons) delete data.icons
  if (dropNote) delete data.notes
  if (dropLink) delete data.linkedDiagram
  return { ...node, data }
}
