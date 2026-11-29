import type { DiagramNode } from './schema.ts'

// A container groups; an entity describes. A container carries a label, tags, a note and reference
// images, but no icons and no link to another diagram. A file from an earlier version may hold them:
// the reader drops them, and the writer never writes them.
export function carriesIconsAndLink(type: string | undefined): boolean {
  return type !== 'container'
}

// The node without the fields its type does not carry; the same node when it holds none.
export function withoutUncarriedFields(node: DiagramNode): DiagramNode {
  if (carriesIconsAndLink(node.type)) return node
  if (node.data.icons === undefined && node.data.linkedDiagram === undefined) return node
  const { icons, linkedDiagram, ...data } = node.data
  void icons
  void linkedDiagram
  return { ...node, data }
}
