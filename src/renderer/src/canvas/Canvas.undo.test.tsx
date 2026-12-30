import { cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { checkSteps, checkUndo } from './undoCheck'
import {
  chord,
  clipboardBridge,
  container,
  diagramOf,
  elementMenu,
  entity,
  fill,
  menu,
  node,
  open,
  openSection,
  select,
  selectAll,
  tap,
  twoEntities
} from './undoFixtures'

// What undo covers: creating, removing and arranging elements.

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const nodes = (root: HTMLElement): number => root.querySelectorAll('.react-flow__node').length
const nodeCount = (root: HTMLElement, count: number): Promise<void> =>
  waitFor(() => expect(nodes(root)).toBe(count))

const button = (name: string | RegExp): HTMLElement => screen.getByRole('button', { name })

const inContainer = (): ReturnType<typeof diagramOf> =>
  diagramOf([
    container('c', 'Platform'),
    entity('a', 'Billing', 60, { parentId: 'c', position: { x: 60, y: 80 } }),
    entity('b', 'Ticketing', 300, { parentId: 'c', position: { x: 300, y: 80 } })
  ])

describe('creating', () => {
  it.each(['Entity', 'Container', 'Textbox', 'Behaviour', 'Line'])(
    'a new %s from the palette',
    async (name) => {
      const { api, container: root } = await open()
      await checkUndo(api, async () => {
        fireEvent.click(button(name === 'Behaviour' ? /^Behaviour/ : name))
        await nodeCount(root, 3)
      })
    }
  )

  it('a new element and then its name are two steps', async () => {
    const { api, container: root } = await open()
    await checkSteps(api, [
      async () => {
        fireEvent.click(button('Entity'))
        await nodeCount(root, 3)
      },
      () => {
        const added = root.querySelectorAll('.react-flow__node')[2] as HTMLElement
        let input = added.querySelector('textarea')
        if (!input) {
          fireEvent.doubleClick(added.querySelector('.entity-node-label') as Element)
          input = added.querySelector('textarea')
        }
        fill(input as Element, 'Invoicing')
      }
    ])
  })

  it('several elements at once, from a pasted list', async () => {
    const { api, container: root } = await open()
    await checkUndo(api, async () => {
      fireEvent.contextMenu(button('Entity'))
      const list = document.querySelector('.bulk-create-textarea') as HTMLTextAreaElement
      fireEvent.change(list, { target: { value: 'One\nTwo\nThree' } })
      fireEvent.keyDown(list, { key: 'Enter', ctrlKey: true })
      await nodeCount(root, 5)
    })
  })

  it('a duplicate of the selection', async () => {
    const { api, container: root } = await open()
    await checkUndo(api, async () => {
      await select(root, 'a')
      chord('d')
      await nodeCount(root, 3)
    })
  })

  it('a paste', async () => {
    const { api, container: root } = await open(twoEntities(), clipboardBridge())
    await checkUndo(api, async () => {
      await select(root, 'a')
      chord('c')
      await waitFor(() => expect(api.copyToClipboard).toHaveBeenCalled())
      chord('v')
      await nodeCount(root, 3)
    })
  })
})

describe('removing', () => {
  it('a deleted element, with its edge', async () => {
    const { api, container: root } = await open()
    await checkUndo(api, async () => {
      await select(root, 'a')
      tap('Delete')
      await nodeCount(root, 1)
    })
  })

  it('a cut element', async () => {
    const { api, container: root } = await open(twoEntities(), clipboardBridge())
    await checkUndo(api, async () => {
      await select(root, 'a')
      chord('x')
      await nodeCount(root, 1)
    })
  })

  it('a deleted container, whose elements move up a level', async () => {
    const { api, container: root } = await open(inContainer())
    await checkUndo(api, async () => {
      await select(root, 'c')
      tap('Delete')
      await nodeCount(root, 2)
    })
  })
})

describe('arranging', () => {
  it('the order in the layer panel', async () => {
    const { api } = await open()
    await checkUndo(api, () => {
      menu('View', 'Layers')
      const rows = document.querySelectorAll('.layer-row')
      const body = document.querySelector('.layer-panel-body') as HTMLElement
      // jsdom lays nothing out: every row is at 0, so a pointer below it means "after the last".
      fireEvent.dragStart(rows[0])
      fireEvent.dragOver(body, { clientY: 1 })
      fireEvent.drop(body, { clientY: 1 })
    })
  })

  const apart = (): ReturnType<typeof diagramOf> =>
    diagramOf(
      [entity('a', 'Billing', 0), entity('b', 'Ticketing', 300, { position: { x: 300, y: 170 } })],
      [{ id: 'e1', type: 'labeled', source: 'a', target: 'b' }]
    )

  it('aligning the selection', async () => {
    const { api } = await open(apart())
    await checkUndo(api, () => {
      selectAll()
      menu('Edit', 'Align / Distribute…')
      fireEvent.click(button('Align Vertically'))
    })
  })

  it('tidying the selection up', async () => {
    const { api } = await open(apart())
    await checkUndo(api, () => {
      selectAll()
      chord('l', { shiftKey: true })
    })
  })

  it('attaching contained elements to a container', async () => {
    const { api, container: root } = await open(
      diagramOf([container('c', 'Platform'), entity('a', 'Billing', 60)])
    )
    await checkUndo(api, () => elementMenu(root, 'c', 'Attach contained entities'))
  })

  it('detaching an element from its container', async () => {
    const { api, container: root } = await open(inContainer())
    await checkUndo(api, () => elementMenu(root, 'a', 'Detach from parent'))
  })

  it('locking an element', async () => {
    const { api, container: root } = await open()
    await checkUndo(api, async () => {
      await select(root, 'a')
      fireEvent.click(screen.getByRole('checkbox', { name: 'Locked' }))
    })
  })

  it.each(['X', 'Y', 'Width', 'Height'])('a typed %s', async (field) => {
    const { api, container: root } = await open()
    await checkUndo(api, async () => {
      await select(root, 'a')
      fill(within(openSection('Transform')).getByLabelText(field), '222')
    })
  })

  // Takes no step today; it does count as unsaved.
  it('a move with the arrow keys', async () => {
    const { api, container: root } = await open()
    await checkUndo(
      api,
      async () => {
        await select(root, 'a')
        const before = node(root, 'a').style.transform
        fireEvent.keyDown(node(root, 'a'), { key: 'ArrowRight' })
        await waitFor(() => expect(node(root, 'a').style.transform).not.toBe(before))
      },
      'not undone yet'
    )
  })
})
