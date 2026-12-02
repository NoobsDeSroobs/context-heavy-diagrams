import type { IconMeta, PackMeta, SubsetMeta } from './pack'

// What the icon pack manager shows and is told (ADR 0188). Never saved in a diagram.

export interface SubsetSummary {
  // The folder name: what a diagram's reference uses.
  folder: string
  meta: SubsetMeta
  iconCount: number
  // The icon files, by name, for the picker.
  icons: string[]
  // What the subset's subset.json says about icons that are there, by file name (with `.svg`). Only
  // icons that have something to show are in it.
  iconMeta: Record<string, IconMeta>
}

export interface PackSummary {
  // The folder name inside `icon-packs`.
  folder: string
  meta: PackMeta
  subsets: SubsetSummary[]
  iconCount: number
  // Other folders give this pack's name too: the pack is the first by folder name, and this one is
  // not used by a diagram.
  duplicateOf: string | null
  // What in pack.json or a subset.json could not be used.
  problems: string[]
}

export interface PackList {
  // Where the packs are on this machine.
  folder: string
  packs: PackSummary[]
  // The version of the Tabler icons that come with the app, or '' when it cannot be read. The manager
  // offers an update when an installed Tabler pack is older.
  tablerVersion: string
}

export type InstallPhase = 'reading' | 'copying' | 'finishing'

export interface InstallProgress {
  phase: InstallPhase
  done: number
  total: number
}

export type InstallResult =
  | { status: 'cancelled' }
  | { status: 'failed'; message: string }
  | {
      status: 'installed'
      // The folder name the pack has in `icon-packs`, and the name a diagram knows it by.
      folder: string
      name: string
      // True when a pack of that name was already there and was added to.
      updated: boolean
      added: number
      // Things left out, each a sentence for the person.
      skipped: string[]
    }

// The outcome of adding one icon to the Misc icons pack: what a diagram stores to refer to it.
export type AddIconResult =
  | { status: 'cancelled' }
  | { status: 'failed'; message: string }
  | { status: 'added'; pack: string; path: string }

// One icon read from an installed pack (ADR 0188). The text is the file as it is: the renderer
// cleans it before drawing. `no-pack` and `no-icon` are what a diagnostic tells apart; `refused` is a
// path or file the app will not use at all.
export type InstalledIconResult =
  { ok: true; svg: string } | { ok: false; reason: 'no-pack' | 'no-icon' | 'too-large' | 'refused' }

// 'trash' is the system's; 'kept' is a hidden folder in the packs folder, for a machine with none.
export type RemoveResult = { ok: true; where: 'trash' | 'kept' } | { ok: false; message: string }
