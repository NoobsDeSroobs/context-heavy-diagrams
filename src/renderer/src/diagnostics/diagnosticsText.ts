// What the Diagnostics panel lists, as plain text for the clipboard: its text cannot be selected, as
// a Shift+click on the canvas would stretch the selection across it.

import type { CheckResult } from '@shared/conformance/check'
import type { OrphanedNoteEdit } from '@shared/document/documentSave'
import type { LayoutIssue } from '@shared/layout/layoutIssues'
import type { MissingFileEntry } from './DiagnosticsPanel'
import type { IconPackProblems, InstalledIconUse } from './iconPackProblems'

export interface DiagnosticsNotices {
  entries: string[]
  missingFiles: MissingFileEntry[]
  iconPackProblems: IconPackProblems
  conformanceResult: CheckResult | null
  layoutIssues: LayoutIssue[]
  orphanedEdits: OrphanedNoteEdit[]
}

const owner = (of: { ownerType: string; ownerLabel: string }): string =>
  `${of.ownerType} "${of.ownerLabel || '(unlabeled)'}"`

const section = (title: string, rows: string[]): string[] =>
  rows.length === 0 ? [] : [[title, ...rows.map((row) => `- ${row}`)].join('\n')]

const iconRows = ({ missingPacks, missingIcons, deprecatedIcons }: IconPackProblems): string[] => {
  const icon = (use: InstalledIconUse): string => `icon of ${owner(use)}`
  return [
    ...missingPacks.map((pack) => `the icon pack "${pack.name}" is not installed`),
    ...missingIcons.map((use) => `${icon(use)}: not in pack "${use.pack}": ${use.path}`),
    ...deprecatedIcons.map(
      (use) => `${icon(use)}: "${use.name}" in pack "${use.pack}" is deprecated: ${use.text}`
    )
  ]
}

// Empty when the panel has nothing to tell.
export function diagnosticsText(notices: DiagnosticsNotices): string {
  return [
    ...section(
      'Missing files',
      notices.missingFiles.map(
        (file) => `${owner(file)}: not found: ${file.relativePath} (${file.resolvedPath})`
      )
    ),
    ...section('Icon packs', iconRows(notices.iconPackProblems)),
    ...section(
      'Architecture check',
      (notices.conformanceResult?.findings ?? []).map(
        (f) => `${f.severity}: ${f.message}${f.detail ? ` [${f.detail}]` : ''}`
      )
    ),
    ...section(
      'Layout',
      notices.layoutIssues.map((issue) => issue.message)
    ),
    ...section(
      'Unsaved note text without an element',
      notices.orphanedEdits.map((edit) => edit.path ?? 'not saved yet')
    ),
    ...section('Notices', notices.entries)
  ].join('\n\n')
}
