import type { PackSummary, SubsetSummary } from '@shared/icons/installedPacks'
import type { IconMeta } from '@shared/icons/pack'
import { hasAllWords, searchText, searchWords } from '@shared/icons/iconSearch'

// How many icons of one subset are drawn before "Show all": a pack can hold thousands, and the
// picker draws a window onto the list, not every element (ADR 0188).
export const SUBSET_ROW_CAP = 60

export const iconTitle = (file: string): string => file.replace(/\.svg$/i, '')

// What the picker calls an icon: the name its subset.json gives it, else the file's name.
export const iconLabel = (file: string, meta: IconMeta | undefined): string =>
  meta?.name || iconTitle(file)

// The hover text of an icon: its name alone for a plain icon; with a name of its own, the file name
// too (so a name seen in a message still finds it); then the description and what is deprecated.
export function iconTooltip(file: string, meta: IconMeta | undefined): string {
  const lines = [iconLabel(file, meta)]
  if (meta?.name && meta.name !== iconTitle(file)) lines.push(`File: ${iconTitle(file)}`)
  if (meta?.description) lines.push(meta.description)
  if (meta?.deprecated) lines.push(`Deprecated: ${meta.deprecated}`)
  return lines.join('\n')
}

// The icon files of a subset that the search shows. With no query, all of them. A query is split into
// words and an icon is shown when each word is in the pack's name, the subset's name or the icon's
// name, terms, description or deprecation text: "compute lambda" finds Lambda under Compute, and a
// word that names the subset or its pack shows the whole subset, since the person asked for that group.
export function matchingIcons(pack: PackSummary, subset: SubsetSummary, query: string): string[] {
  const words = searchWords(query)
  if (words.length === 0) return subset.icons
  const group = searchText(pack.meta.name, subset.meta.name)
  return subset.icons.filter((file) => {
    const meta = subset.iconMeta[file]
    return hasAllWords(
      searchText(
        group,
        iconTitle(file),
        meta?.name ?? '',
        ...(meta?.terms ?? []),
        meta?.description ?? '',
        meta?.deprecated ? `deprecated ${meta.deprecated}` : ''
      ),
      words
    )
  })
}

// The packs a diagram's references can use: a second folder with a pack's name is not one.
export const usablePacks = (packs: PackSummary[]): PackSummary[] =>
  packs.filter((pack) => pack.duplicateOf === null)
