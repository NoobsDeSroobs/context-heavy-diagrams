import { describe, expect, it } from 'vitest'
import type { PushResult } from '@shared/tagging/cascade'
import { changedByPush, pullLines, pushLines } from './cascadeText'

const none = { created: [], updated: [], reset: 0, moved: 0, changed: false }

describe('pushLines', () => {
  it('says what each linked diagram gets, and what was left alone', () => {
    const result: PushResult = {
      children: [
        {
          path: 'main/a.chd',
          tags: ['gdpr', 'tier'],
          change: { created: ['gdpr'], updated: ['tier'], reset: 2, moved: 1, changed: true }
        },
        { path: 'main/b.chd', tags: ['gdpr'], change: none },
        { path: 'main/c.chd', tags: [], change: none }
      ],
      external: ['other/d.chd'],
      unreadable: ['main/e.chd']
    }
    expect(pushLines(result)).toEqual([
      'main/a.chd: adds gdpr; replaces tier; resets 2 values to the default; moves 1 free tag aside as "(demoted)"',
      'main/b.chd: already up to date (gdpr)',
      'main/c.chd: nothing to push, every tag is None on the node linking to it',
      "Left alone, outside this diagram's folder: other/d.chd",
      'Could not be read: main/e.chd'
    ])
    expect(changedByPush(result)).toBe(1)
  })

  it('says what a write can cost, and which diagram could not be written', () => {
    const change = { created: ['gdpr'], updated: [], reset: 0, moved: 0, changed: true }
    const result: PushResult = {
      children: [
        { path: 'main/a.chd', tags: ['gdpr'], change, open: true, newer: true },
        { path: 'main/b.chd', tags: ['gdpr'], change, failed: 'read-only' },
        { path: 'main/c.chd', tags: ['gdpr'], change, textReferences: ['"Why" (a note)'] }
      ],
      external: [],
      unreadable: []
    }
    expect(pushLines(result)).toEqual([
      'main/a.chd: adds gdpr (open in a window, perhaps with unsaved work; saved by a newer version: what this one does not know can be lost)',
      'main/b.chd: not written: read-only',
      'main/c.chd: adds gdpr (text elements have no note or link, so these are removed: "Why" (a note))'
    ])
  })
})

describe('pullLines', () => {
  const source = { children: [{ path: 'a.chd', requiredTags: [] }], external: [], unreadable: [] }

  it('lists the tags added and the values a tag now allows', () => {
    expect(
      pullLines({ added: ['gdpr'], extended: [{ key: 'tier', values: ['high', 'low'] }] }, source)
    ).toEqual(['Adds gdpr', 'tier: allows high, low as well'])
  })

  it('says so when there is nothing to pull, and when nothing could be read', () => {
    expect(pullLines({ added: [], extended: [] }, source)).toEqual([
      'Already covers every required tag of the linked diagrams.'
    ])
    expect(
      pullLines({ added: [], extended: [] }, { children: [], external: [], unreadable: ['x.chd'] })
    ).toEqual(['No linked diagram could be read.', 'Could not be read: x.chd'])
  })
})
