import { describe, expect, it } from 'vitest'
import { diagnosticsText, type DiagnosticsNotices } from './diagnosticsText'
import { NO_ICON_PACK_PROBLEMS } from './iconPackProblems'

const nothing: DiagnosticsNotices = {
  entries: [],
  missingFiles: [],
  iconPackProblems: NO_ICON_PACK_PROBLEMS,
  conformanceResult: null,
  layoutIssues: [],
  orphanedEdits: []
}

describe('diagnosticsText', () => {
  it('is empty with nothing to tell', () => {
    expect(diagnosticsText(nothing)).toBe('')
  })

  it('lists each part under its heading, every row of it', () => {
    expect(
      diagnosticsText({
        ...nothing,
        entries: ['Legend is empty'],
        layoutIssues: [
          { kind: 'overlap', message: '"A" and "B" overlap', ids: ['a', 'b'] },
          { kind: 'edge-crossing', message: 'two edges cross', ids: ['e', 'f'] }
        ]
      })
    ).toBe('Layout\n- "A" and "B" overlap\n- two edges cross\n\nNotices\n- Legend is empty')
  })
})
