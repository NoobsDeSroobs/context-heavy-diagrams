import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import type { SaveDocumentRequest } from '@shared/document/documentSave'
import { checkUndo } from './undoCheck'
import {
  chord,
  choose,
  diagramOf,
  elementMenu,
  entity,
  fill,
  measureElements,
  menu,
  open,
  openSection,
  select,
  twoEntities
} from './undoFixtures'

// The rows that change the diagram as a whole, not one element.

beforeAll(measureElements)

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const click = (name: string | RegExp): void => {
  fireEvent.click(screen.getByRole('button', { name }))
}

const type = (label: string, value: string): void => {
  fireEvent.change(screen.getByRole('textbox', { name: label }), { target: { value } })
}

const settings = async (): Promise<void> => {
  menu('View', 'Diagram settings')
  await screen.findByRole('combobox', { name: 'Font' })
}

const tagged = (rest: Partial<DiagramFile> = {}): DiagramFile =>
  diagramOf([entity('a', 'Billing', 0, { metadata: { owner: { value: 'Sam' } } })], [], rest)

describe('diagram settings', () => {
  it('a choice', async () => {
    const { api } = await open(twoEntities())
    await checkUndo(api, async () => {
      await settings()
      choose('Horizontal label background', 'Shrinkwrap')
    })
  })

  it('a required tag', async () => {
    const { api } = await open(tagged())
    await checkUndo(api, async () => {
      await settings()
      click('Add required tag')
    })
  })

  it('adding an edge direction set', async () => {
    const { api } = await open(twoEntities())
    await checkUndo(api, async () => {
      await settings()
      openSection('Edge direction sets')
      click('Add direction set')
    })
  })
})

describe('highlights', () => {
  const highlighted = (): DiagramFile =>
    tagged({ highlights: [{ key: 'owner', value: 'Sam', color: '#ff0000' }] })

  const show = async (): Promise<void> => {
    click('Show highlights')
    await screen.findByText('Highlights')
  }

  it('adding a highlight', async () => {
    const { api } = await open(tagged())
    await checkUndo(api, async () => {
      await show()
      click('Add highlight')
      click('owner = Sam')
    })
  })

  it('its colour', async () => {
    const { api } = await open(highlighted())
    await checkUndo(api, async () => {
      await show()
      fireEvent.change(screen.getByTitle('Color'), { target: { value: '#00ff00' } })
    })
  })

  it('removing it', async () => {
    const { api } = await open(highlighted())
    await checkUndo(api, async () => {
      await show()
      click('Remove')
    })
  })
})

describe('the legend', () => {
  const described = (): DiagramFile =>
    twoEntities({ legend: [{ id: 'dot', kind: 'entity', label: 'GDPR', color: '#e6194b' }] })

  const show = async (): Promise<void> => {
    click('Show legend')
    await screen.findByText('GDPR')
  }

  it('the colour of an entry', async () => {
    const { api } = await open(described())
    await checkUndo(api, async () => {
      await show()
      fireEvent.change(screen.getByLabelText('Change color'), { target: { value: '#00ff00' } })
    })
  })

  it('removing an entry', async () => {
    const { api } = await open(described())
    await checkUndo(api, async () => {
      await show()
      click('Remove')
    })
  })

  it('the line new edges are drawn with', async () => {
    const { api } = await open(
      twoEntities({
        legend: [{ id: 'data', kind: 'line', label: 'Data flow', lineStyle: 'dashed' }]
      })
    )
    await checkUndo(api, async () => {
      click('Default style for newly drawn edges')
      fireEvent.click(await screen.findByRole('button', { name: 'Data flow' }))
    })
  })
})

describe('visibility sets', () => {
  const withSet = (member: boolean): DiagramFile =>
    diagramOf([entity('a', 'Billing', 0, member ? { visibilitySetIds: ['s1'] } : {})], [], {
      visibilitySets: [{ id: 's1', name: 'Today' }]
    })

  const show = async (): Promise<void> => {
    click('Show visibility sets')
    await screen.findByRole('textbox', { name: 'New set name' })
  }

  it('adding a set', async () => {
    const { api } = await open(twoEntities())
    await checkUndo(api, async () => {
      await show()
      type('New set name', 'Proposed')
      click('Add set')
    })
  })

  it('putting an element in a set', async () => {
    const { api, container: root } = await open(withSet(false))
    await checkUndo(api, async () => {
      await show()
      await select(root, 'a')
      click('Add the selection to Today')
    })
  })

  it('taking an element out of a set', async () => {
    const { api, container: root } = await open(withSet(true))
    await checkUndo(api, async () => {
      await show()
      await select(root, 'a')
      click('Remove the selection from Today')
    })
  })

  // Undo gives the elements their membership back, but the set itself stays gone.
  it('deleting a set', async () => {
    vi.stubGlobal('confirm', () => true)
    const { api } = await open(withSet(true))
    await checkUndo(api, async () => {
      await show()
      click('Delete Today')
    })
  })
})

describe('stories', () => {
  const show = async (): Promise<void> => {
    menu('View', 'Stories')
    await screen.findByRole('textbox', { name: 'New story name' })
  }

  it('adding a story', async () => {
    const { api } = await open(twoEntities({ visibilitySets: [{ id: 's1', name: 'Today' }] }))
    await checkUndo(api, async () => {
      await show()
      type('New story name', 'Integration')
      click('Add story')
    })
  })
})

describe('the security matrix', () => {
  const assessed = (): DiagramFile =>
    diagramOf([entity('a', 'Billing', 0), entity('b', 'Ticketing', 300)], [], {
      security: { threats: [{ id: 't1', name: 'Theft' }], matrixEntityIds: ['a'] }
    } as Partial<DiagramFile>)

  const show = async (): Promise<void> => {
    fireEvent.change(screen.getByRole('combobox', { name: 'Switch view' }), {
      target: { value: 'matrix' }
    })
    await screen.findByRole('button', { name: 'Manage matrix…' })
  }

  const manage = async (): Promise<void> => {
    await show()
    click('Manage matrix…')
  }

  // A cell is stored on its entity, so undo already covers it.
  it('assessing a cell', async () => {
    const { api } = await open(assessed())
    await checkUndo(api, async () => {
      await show()
      const cell = document.querySelector('.threat-matrix-table tbody td') as HTMLElement
      fireEvent.click(cell)
      fireEvent.change(screen.getByLabelText('Probability'), { target: { value: '2' } })
    })
  })

  it('renaming a threat', async () => {
    const { api } = await open(assessed())
    await checkUndo(api, async () => {
      await manage()
      fill(screen.getByDisplayValue('Theft'), 'Fire')
    })
  })

  it('adding an entity to the matrix', async () => {
    const { api } = await open(assessed())
    await checkUndo(api, async () => {
      await manage()
      click(/Add all 1 entity/)
    })
  })

  it('removing a threat', async () => {
    const { api } = await open(assessed())
    await checkUndo(api, async () => {
      await manage()
      click('Remove "Theft"')
      click('Delete')
    })
  })
})

describe('renaming and deleting in the lists', () => {
  const withSet = (): DiagramFile => twoEntities({ visibilitySets: [{ id: 's1', name: 'Today' }] })

  it('renaming a set', async () => {
    const { api } = await open(withSet())
    await checkUndo(api, async () => {
      click('Show visibility sets')
      fill(await screen.findByRole('textbox', { name: 'Set name' }), 'Now')
    })
  })

  const storied = (): DiagramFile => ({
    ...withSet(),
    stories: [{ id: 'story1', name: 'Integration', steps: [] }]
  })

  const stories = async (): Promise<void> => {
    menu('View', 'Stories')
    await screen.findByRole('textbox', { name: 'New story name' })
  }

  it('adding a step to a story', async () => {
    const { api } = await open(storied())
    await checkUndo(api, async () => {
      await stories()
      click('+ Step')
    })
  })

  it('deleting a story', async () => {
    vi.stubGlobal('confirm', () => true)
    const { api } = await open(storied())
    await checkUndo(api, async () => {
      await stories()
      click('Delete Integration')
    })
  })

  const directed = (): DiagramFile =>
    twoEntities({
      edgeDirectionSets: [{ id: 'd1', name: 'Data flow', style: {} }],
      activeEdgeDirectionSetId: 'd1'
    })

  const directions = async (): Promise<void> => {
    await settings()
    openSection('Edge direction sets')
  }

  it('renaming an edge direction set', async () => {
    const { api } = await open(directed())
    await checkUndo(api, async () => {
      await directions()
      fill(screen.getByDisplayValue('Data flow'), 'Calls')
    })
  })

  it('deleting an edge direction set', async () => {
    vi.stubGlobal('confirm', () => true)
    const { api } = await open(directed())
    await checkUndo(api, async () => {
      await directions()
      fireEvent.click(screen.getByTitle(/^Delete this reading/))
    })
  })

  it('showing another reading is nothing to undo or save, until it is made the one to open', async () => {
    const saveDocument = vi.fn().mockResolvedValue({
      status: 'saved',
      hubWritten: true,
      hubStamp: '2:2',
      notes: {},
      skippedMoves: [],
      warnings: [],
      conflicts: [],
      remaining: { hub: false, nodeIds: [] },
      deletedNotes: []
    })
    // No connections, which would be given their record for each set on opening.
    await open(
      diagramOf([entity('a', 'Billing', 0)], [], {
        edgeDirectionSets: [
          { id: 'd1', name: 'Data flow', style: {} },
          { id: 'd2', name: 'Trigger', style: {} }
        ],
        activeEdgeDirectionSetId: 'd1'
      }),
      { saveDocument }
    )
    await directions()
    const button = 'Open the diagram with this reading'
    const saved = async (times: number): Promise<SaveDocumentRequest> => {
      chord('s')
      await waitFor(() => expect(saveDocument).toHaveBeenCalledTimes(times))
      await act(async () => {})
      return saveDocument.mock.calls[times - 1][0]
    }
    fireEvent.change(screen.getByRole('combobox', { name: 'Reading shown' }), {
      target: { value: 'd2' }
    })
    expect(await saved(1)).toMatchObject({
      writeHub: false,
      diagram: { activeEdgeDirectionSetId: 'd1' }
    })
    click(button)
    expect(screen.queryByRole('button', { name: button })).toBeNull()
    expect(await saved(2)).toMatchObject({
      writeHub: true,
      diagram: { activeEdgeDirectionSetId: 'd2' }
    })
    chord('z')
    expect(await saved(3)).toMatchObject({ diagram: { activeEdgeDirectionSetId: 'd1' } })
  })

  it('removing a highlight group', async () => {
    vi.stubGlobal('confirm', () => true)
    const { api } = await open(
      diagramOf(
        [
          entity('a', 'Billing', 0, { metadata: { owner: { value: 'Sam' } } }),
          entity('b', 'Ticketing', 300, { metadata: { owner: { value: 'Kim' } } })
        ],
        [],
        {
          highlights: [
            { key: 'owner', value: 'Sam', color: '#ff0000' },
            { key: 'owner', value: 'Kim', color: '#00ff00' }
          ]
        }
      )
    )
    await checkUndo(api, async () => {
      click('Show highlights')
      fireEvent.click(await screen.findByRole('button', { name: 'Remove group owner' }))
    })
  })
})

describe('changes from elsewhere', () => {
  it('putting one element back from a comparison', async () => {
    let revert: (request: unknown) => void = () => {}
    const { api } = await open(twoEntities(), {
      onCompareRevertRequest: (callback: (request: unknown) => void) => {
        revert = callback
        return () => {}
      },
      answerCompareRevert: vi.fn()
    })
    const earlier = twoEntities()
    earlier.nodes[0].data.label = 'Invoicing'
    await checkUndo(api, () =>
      act(async () => {
        revert({ requestId: 'r', base: earlier, kind: 'node', id: 'a', change: 'modified' })
      })
    )
  })

  it('reloading after the file changed', async () => {
    const changed = twoEntities()
    changed.nodes[0].data.label = 'Invoicing'
    const { api } = await open(twoEntities(), {
      // Opened as it was, then read again changed.
      openDiagramAtPath: vi
        .fn()
        .mockResolvedValueOnce({ diagram: twoEntities(), stamp: '1:1' })
        .mockResolvedValue({ diagram: changed, stamp: '3:3' })
    })
    await checkUndo(
      api,
      async () => {
        menu('File', 'Reload')
        await screen.findByText('Invoicing')
      },
      'saved at once'
    )
  })

  // The link is made by the save that writes the note, so that is when there is something to undo.
  it('creating a note', async () => {
    const { api, container: root } = await open(twoEntities(), {
      readNotesWithStamp: vi.fn().mockResolvedValue({ content: '', stamp: null }),
      saveDocument: vi.fn(async (request: SaveDocumentRequest) => ({
        status: 'saved',
        hubWritten: true,
        hubStamp: '2:2',
        notes: Object.fromEntries(
          request.ops.map((op) => [op.nodeId, { path: op.to, stamp: '2:2' }])
        ),
        skippedMoves: [],
        warnings: [],
        conflicts: [],
        remaining: { hub: false, nodeIds: [] },
        deletedNotes: []
      }))
    })
    await checkUndo(api, async () => {
      elementMenu(root, 'a', 'Open note')
      await waitFor(() => expect(document.querySelector('.notes-panel-toolbar')).toBeTruthy())
      const toolbar = document.querySelector('.notes-panel-toolbar') as HTMLElement
      fireEvent.click(within(toolbar).getByRole('button', { name: 'Edit' }))
      const text = document.querySelector('.notes-panel-textarea') as HTMLElement
      fireEvent.change(text, { target: { value: 'Why this exists' } })
    })
  })
})
