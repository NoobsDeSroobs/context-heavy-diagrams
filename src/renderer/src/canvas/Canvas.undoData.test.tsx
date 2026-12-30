import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { checkNoStep, checkUndo } from './undoCheck'
import {
  choose,
  chord,
  container,
  diagramOf,
  elementMenu,
  entity,
  fill,
  measureElements,
  menu,
  node,
  open,
  openSection,
  select,
  selectAll,
  twoEntities
} from './undoFixtures'

// What undo covers: the text, looks and data of elements and edges.

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

beforeAll(measureElements)

// Long enough for a change held back to the next animation frame.
const frame = async (): Promise<void> => {
  await act(() => new Promise((done) => setTimeout(done, 50)))
}

const rename = (element: Element, value: string): void => {
  fireEvent.doubleClick(element)
  fill(document.querySelector('textarea, input.editable-label-input') as Element, value)
}

describe('text', () => {
  it('the label of an edge', async () => {
    const { api } = await open()
    await checkUndo(api, async () => rename(await screen.findByText('calls'), 'asks'))
  })

  it('the label of a container', async () => {
    const { api } = await open(diagramOf([container('c', 'Platform')]))
    await checkUndo(api, () => rename(screen.getByText('Platform'), 'Services'))
  })

  it('the text of a textbox', async () => {
    const { api } = await open(
      diagramOf([entity('t', 'Note to self', 0, { type: 'text', zIndex: 50 })])
    )
    await checkUndo(api, () => rename(screen.getByText('Note to self'), 'Note to all'))
  })
})

describe('the properties panel', () => {
  it('a choice in a dropdown', async () => {
    const { api, container: root } = await open()
    await checkUndo(api, async () => {
      await select(root, 'a')
      openSection('Font')
      choose('Align', 'Start')
    })
  })

  // Several changes in one visit to the field are one step.
  it('a number, typed in one visit', async () => {
    const { api, container: root } = await open()
    await checkUndo(api, async () => {
      await select(root, 'a')
      const width = within(openSection('Border')).getByLabelText('Width')
      fireEvent.focus(width)
      fireEvent.change(width, { target: { value: '4' } })
      fireEvent.change(width, { target: { value: '6' } })
      fireEvent.blur(width)
    })
  })

  it('a colour, picked in one visit', async () => {
    const { api, container: root } = await open()
    await checkUndo(api, async () => {
      await select(root, 'a')
      const swatch = openSection('Fill').querySelector('input[type="color"]') as Element
      fireEvent.focus(swatch)
      fireEvent.change(swatch, { target: { value: '#112233' } })
      await frame()
      fireEvent.change(swatch, { target: { value: '#445566' } })
      await frame()
      fireEvent.blur(swatch)
    })
  })

  // Takes a step today.
  it('no step for a visit to a field that changes nothing', async () => {
    const { api, container: root } = await open()
    await checkNoStep(
      api,
      async () => {
        await select(root, 'a')
        fill(within(openSection('Border')).getByLabelText('Width'), '4')
      },
      () => {
        const width = within(openSection('Border')).getByLabelText('Width')
        fireEvent.focus(width)
        fireEvent.blur(width)
      },
      'not undone yet'
    )
  })
})

describe('styles and icons', () => {
  const styled = (): ReturnType<typeof diagramOf> =>
    diagramOf([
      entity('a', 'Billing', 0, { style: { fill: '#aa0000' } }),
      entity('b', 'Ticketing', 300)
    ])

  it('the style brush', async () => {
    const { api, container: root } = await open(styled())
    await checkUndo(api, async () => {
      await select(root, 'a')
      chord('c', { shiftKey: true })
      fireEvent.click(node(root, 'b'))
    })
  })

  it('pasting a style onto the selection', async () => {
    const { api, container: root } = await open(styled())
    await checkUndo(api, async () => {
      await select(root, 'a')
      chord('c', { shiftKey: true })
      selectAll()
      chord('v', { shiftKey: true })
    })
  })

  it('removing an icon', async () => {
    const { api, container: root } = await open(
      diagramOf([
        entity('a', 'Billing', 0, {
          data: { label: 'Billing', icons: { topRight: { source: 'builtin', id: 'star' } } }
        })
      ])
    )
    await checkUndo(api, () => {
      elementMenu(root, 'a', 'Add icon')
      fireEvent.click(screen.getByRole('button', { name: 'Remove icon' }))
    })
  })

  it('adding a connection point', async () => {
    const { api, container: root } = await open()
    await checkUndo(api, () => elementMenu(root, 'a', 'Add connection point here'))
  })
})

describe('kinds and sides', () => {
  const behaviour = (): ReturnType<typeof diagramOf> =>
    diagramOf([entity('s', 'Check', 0, { type: 'stencil', data: { label: 'Check' } })])

  it('the kind of a behaviour', async () => {
    const { api, container: root } = await open(behaviour())
    await checkUndo(api, async () => {
      await select(root, 's')
      choose('Kind', 'Decision')
    })
  })

  // Only a shape whose label sits outside it has a position for the label.
  it('the label position of a behaviour', async () => {
    const { api, container: root } = await open(
      diagramOf([
        entity('s', 'Begin', 0, { type: 'stencil', data: { label: 'Begin', kind: 'event-start' } })
      ])
    )
    await checkUndo(api, async () => {
      await select(root, 's')
      choose('Label position', 'Above')
    })
  })

  it('the label side of a container', async () => {
    const { api, container: root } = await open(diagramOf([container('c', 'Platform')]))
    await checkUndo(api, async () => {
      await select(root, 'c')
      choose('Label side', 'Bottom')
    })
  })
})

describe('tags and references', () => {
  const tagged = (): ReturnType<typeof diagramOf> =>
    diagramOf([entity('a', 'Billing', 0, { metadata: { owner: { value: 'Sam' } } })])

  it('adding a tag to an element', async () => {
    const { api, container: root } = await open(tagged())
    await checkUndo(api, async () => {
      await select(root, 'a')
      fireEvent.change(screen.getByPlaceholderText('New key…'), { target: { value: 'team' } })
      fireEvent.change(screen.getByPlaceholderText('Value…'), { target: { value: 'core' } })
      fireEvent.click(screen.getByRole('button', { name: 'Add' }))
    })
  })

  it('changing the value of a tag', async () => {
    const { api, container: root } = await open(tagged())
    await checkUndo(api, async () => {
      await select(root, 'a')
      rename(document.querySelector('.metadata-value') as Element, 'Alex')
    })
  })

  it('removing a tag', async () => {
    const { api, container: root } = await open(tagged())
    await checkUndo(api, async () => {
      await select(root, 'a')
      fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    })
  })

  it('removing a reference', async () => {
    const { api, container: root } = await open(
      diagramOf([
        entity('a', 'Billing', 0, { data: { label: 'Billing', references: ['shot.png'] } })
      ])
    )
    await checkUndo(api, async () => {
      await select(root, 'a')
      openSection('References \\(1\\)')
      fireEvent.click(screen.getByRole('button', { name: 'Remove reference' }))
    })
  })
})

describe('links and notes', () => {
  const linked = (): ReturnType<typeof diagramOf> =>
    diagramOf([entity('a', 'Billing', 0, { data: { label: 'Billing', linkedDiagram: 'sub.chd' } })])

  it('removing a link', async () => {
    const { api, container: root } = await open(linked())
    await checkUndo(api, () => elementMenu(root, 'a', 'Remove link'))
  })

  // Saved at once, with no step.
  it('a link to an existing diagram', async () => {
    const { api, container: root } = await open(twoEntities(), {
      pickExistingLinkedDiagram: vi.fn(async () => 'sub.chd')
    })
    await checkUndo(
      api,
      async () => {
        elementMenu(root, 'a', 'Link to diagram…')
        fireEvent.click(screen.getByRole('button', { name: 'Link to existing diagram…' }))
        await waitFor(() => expect(api.saveDocument).toHaveBeenCalled())
      },
      'saved at once, not undone yet'
    )
  })
})

describe('edges', () => {
  const routed = (): ReturnType<typeof diagramOf> =>
    diagramOf(
      [entity('a', 'Billing', 0), entity('b', 'Ticketing', 300)],
      [
        {
          id: 'e1',
          type: 'labeled',
          source: 'a',
          target: 'b',
          sourceHandle: 'right',
          targetHandle: 'left',
          label: 'calls',
          points: [{ x: 200, y: 150 }]
        }
      ]
    )

  const edge = (): Promise<Element> =>
    waitFor(() => {
      const found = document.querySelector('.react-flow__edge')
      expect(found).toBeTruthy()
      return found as Element
    })

  const edgeMenu = async (item: string): Promise<void> => {
    fireEvent.contextMenu(await edge())
    fireEvent.click(screen.getByRole('button', { name: item }))
  }

  it('reversing the direction', async () => {
    const { api } = await open(routed())
    await checkUndo(api, () => {
      selectAll()
      menu('Edit', 'Reverse edge direction')
    })
  })

  it.each(['Attach automatically', 'Reset route', 'Add point here'])('%s', async (item) => {
    const { api } = await open(routed())
    await checkUndo(api, () => edgeMenu(item))
  })

  it('a choice in the edge properties', async () => {
    const { api } = await open(routed())
    await checkUndo(api, async () => {
      fireEvent.click(await edge())
      choose('Routing', 'Step')
    })
  })
})

describe('several changes in one visit to a field', () => {
  it('are one step for a number', async () => {
    const { api, container: root } = await open(diagramOf([entity('a', 'Billing', 0)]))
    await checkUndo(api, async () => {
      await select(root, 'a')
      openSection('Transform')
      const field = screen.getByLabelText('X')
      fireEvent.focus(field)
      fireEvent.change(field, { target: { value: '40' } })
      fireEvent.change(field, { target: { value: '80' } })
      fireEvent.blur(field)
    })
  })

  it('are one step for a colour', async () => {
    const { api, container: root } = await open(diagramOf([entity('a', 'Billing', 0)]))
    await checkUndo(api, async () => {
      await select(root, 'a')
      const fillColour = openSection('Fill').querySelector('input[type="color"]') as HTMLElement
      fireEvent.focus(fillColour)
      for (const value of ['#111111', '#222222']) {
        fireEvent.change(fillColour, { target: { value } })
        await act(() => new Promise((done) => setTimeout(done, 50)))
      }
      fireEvent.blur(fillColour)
    })
  })
})

describe('more on edges and boxes', () => {
  it('adding a gap in an edge', async () => {
    const { api } = await open(twoEntities())
    await checkUndo(api, async () => {
      fireEvent.click(
        await waitFor(() => {
          const found = document.querySelector('.react-flow__edge')
          expect(found).toBeTruthy()
          return found as Element
        })
      )
      openSection('Portal')
      fireEvent.click(screen.getByRole('button', { name: 'Add portal' }))
    })
  })

  it('a typed angle', async () => {
    const { api, container: root } = await open(
      diagramOf([entity('t', 'Words', 0, { type: 'text' })])
    )
    await checkUndo(api, async () => {
      await select(root, 't')
      openSection('Transform')
      fill(screen.getByLabelText('Rotation'), '45')
    })
  })
})
