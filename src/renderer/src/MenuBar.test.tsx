import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'
import MenuBar, { type MenuBarMenu } from './MenuBar'

afterEach(cleanup)

function recentMenu(onToggleStarred = vi.fn(), onToggleRecent = vi.fn()): MenuBarMenu[] {
  return [
    {
      label: 'File',
      items: [
        {
          label: 'Recent Diagrams',
          submenu: [
            { label: 'work/a.chd', star: { on: true, onToggle: onToggleStarred } },
            { label: 'work/b.chd', star: { on: false, onToggle: onToggleRecent } }
          ]
        }
      ]
    }
  ]
}

function openRecent(menus: MenuBarMenu[]): void {
  render(<MenuBar menus={menus} />)
  fireEvent.click(screen.getByText('File'))
  fireEvent.click(screen.getByText('Recent Diagrams'))
}

describe('a star beside a menu row', () => {
  it('is lit on a starred row and not on the others, and says what it will do', () => {
    openRecent(recentMenu())
    const unstar = screen.getByRole('button', { name: 'Unstar work/a.chd' })
    const star = screen.getByRole('button', { name: 'Star work/b.chd' })
    expect(unstar.getAttribute('aria-pressed')).toBe('true')
    expect(star.getAttribute('aria-pressed')).toBe('false')
  })

  it('toggles that row only, without opening it, and closes the menu', () => {
    const onToggleStarred = vi.fn()
    const onToggleRecent = vi.fn()
    openRecent(recentMenu(onToggleStarred, onToggleRecent))
    fireEvent.click(screen.getByRole('button', { name: 'Star work/b.chd' }))
    expect(onToggleRecent).toHaveBeenCalledTimes(1)
    expect(onToggleStarred).not.toHaveBeenCalled()
    expect(screen.queryByText('work/b.chd')).toBeNull()
  })

  it('is not drawn on a row without one', () => {
    render(<MenuBar menus={[{ label: 'File', items: [{ label: 'Open…' }] }]} />)
    fireEvent.click(screen.getByText('File'))
    expect(screen.queryByRole('button', { name: /star/i })).toBeNull()
  })
})
