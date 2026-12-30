import { act, fireEvent, screen, waitFor, within } from '@testing-library/react'
import { expect, vi } from 'vitest'
import type { DiagramFile } from '@shared/diagram'
import { renderCanvas } from './canvasHarness'
import { savingBridge } from './undoCheck'

// Test helpers for the undo tests: small diagrams, and the gestures on them the way a person makes
// them.

type FileNode = DiagramFile['nodes'][number]

// jsdom lays nothing out, and React Flow draws no edge between elements it has not measured. Call
// before the tests of a file that needs edges on screen.
export function measureElements(): void {
  class Measuring {
    constructor(private readonly report: ResizeObserverCallback) {}
    observe(target: Element): void {
      const entry = { target, contentRect: { width: 1200, height: 800 } }
      this.report([entry as ResizeObserverEntry], this as unknown as ResizeObserver)
    }
    unobserve(): void {
      // nothing is kept
    }
    disconnect(): void {
      // nothing is kept
    }
  }
  globalThis.ResizeObserver = Measuring as unknown as typeof ResizeObserver
  // What an edge asks of its own line.
  Object.assign(SVGElement.prototype, {
    getTotalLength: () => 100,
    getPointAtLength: (length: number) => ({ x: length, y: 0 })
  })
  Object.defineProperties(HTMLElement.prototype, {
    offsetWidth: {
      configurable: true,
      get(this: HTMLElement) {
        return parseFloat(this.style.width) || 10
      }
    },
    offsetHeight: {
      configurable: true,
      get(this: HTMLElement) {
        return parseFloat(this.style.height) || 10
      }
    }
  })
}

export const entity = (
  id: string,
  label: string,
  x: number,
  extra: Partial<FileNode> = {}
): FileNode => ({
  id,
  type: 'entity',
  position: { x, y: 0 },
  size: { width: 140, height: 60 },
  zIndex: 40,
  ...extra,
  data: { label, ...extra.data }
})

export const container = (id: string, label: string, extra: Partial<FileNode> = {}): FileNode => ({
  id,
  type: 'container',
  position: { x: -40, y: -40 },
  size: { width: 600, height: 300 },
  zIndex: 10,
  ...extra,
  data: { label, ...extra.data }
})

export const diagramOf = (
  nodes: FileNode[],
  edges: DiagramFile['edges'] = [],
  rest: Partial<DiagramFile> = {}
): DiagramFile => ({ version: 1, ...rest, nodes, edges })

export const twoEntities = (rest: Partial<DiagramFile> = {}): DiagramFile =>
  diagramOf(
    [entity('a', 'Billing', 0), entity('b', 'Ticketing', 300)],
    [{ id: 'e1', type: 'labeled', source: 'a', target: 'b', label: 'calls' }],
    rest
  )

export async function open(
  diagram: DiagramFile = twoEntities(),
  over: Record<string, unknown> = {}
): Promise<ReturnType<typeof renderCanvas>> {
  const rendered = renderCanvas(diagram, { ...savingBridge(), ...over })
  await waitFor(() =>
    expect(rendered.container.querySelectorAll('.react-flow__node')).toHaveLength(
      diagram.nodes.length
    )
  )
  await act(async () => {})
  return rendered
}

// A stand-in clipboard, for copy and paste.
export const clipboardBridge = (): Record<string, unknown> => {
  let held = ''
  return {
    copyToClipboard: vi.fn((text: string) => {
      held = text
    }),
    readClipboardText: vi.fn(() => held)
  }
}

export const node = (root: HTMLElement, id: string): HTMLElement =>
  root.querySelector(`.react-flow__node[data-id="${id}"]`) as HTMLElement

export async function select(root: HTMLElement, id: string): Promise<void> {
  fireEvent.click(node(root, id))
  await waitFor(() => expect(node(root, id).className).toContain('selected'))
}

export const chord = (key: string, extra: Record<string, boolean> = {}): void => {
  fireEvent.keyDown(window, { key, ctrlKey: true, ...extra })
}

export const selectAll = (): void => chord('a')

// The keys React Flow listens for itself, on the document.
export const tap = (key: string): void => {
  fireEvent.keyDown(document.body, { key, code: key })
  fireEvent.keyUp(document.body, { key, code: key })
}

// An item of an element's own context menu.
export function elementMenu(root: HTMLElement, id: string, item: string): void {
  fireEvent.contextMenu(node(root, id).firstElementChild as Element)
  const menu = document.querySelector('.context-menu') as HTMLElement
  fireEvent.click(within(menu).getByRole('button', { name: item }))
}

// An item of the menu bar, through its submenus.
export function menu(top: string, ...items: string[]): void {
  fireEvent.click(screen.getByRole('button', { name: top }))
  for (const item of items) fireEvent.click(screen.getByText(item))
}

// A section of a panel, opened if it was closed: which sections are open is remembered.
export function openSection(title: string): HTMLElement {
  const header = screen.getByRole('button', { name: new RegExp(`${title}$`) })
  if (header.getAttribute('aria-expanded') !== 'true') fireEvent.click(header)
  return header.parentElement as HTMLElement
}

// Picks an entry of one of the panel's dropdown lists.
export function choose(label: string, option: string): void {
  fireEvent.click(screen.getByRole('combobox', { name: label }))
  fireEvent.click(screen.getByRole('option', { name: option }))
}

// Types into a field and leaves it, which is what commits it.
export function fill(field: Element, value: string): void {
  fireEvent.focus(field)
  fireEvent.change(field, { target: { value } })
  fireEvent.blur(field)
}
