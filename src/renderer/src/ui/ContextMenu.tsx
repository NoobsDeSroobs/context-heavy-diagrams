import { Fragment, useEffect, useRef, useState } from 'react'

export interface ContextMenuItem {
  label: string
  // Ignored on an item with a submenu, which only opens its flyout.
  onSelect?: () => void
  submenu?: ContextMenuItem[]
  // Renders a dim divider directly above this item — for setting one item
  // (or a group) visually apart from the rest, e.g. a destructive action
  // after a run of non-destructive ones. First item ignores this even if
  // set (nothing to separate from).
  separatorBefore?: boolean
}

interface ContextMenuProps {
  x: number
  y: number
  items: ContextMenuItem[]
  onClose: () => void
}

// Room a flyout needs beside and below its parent before it opens to the left or upwards instead.
const FLYOUT_WIDTH = 180
const FLYOUT_HEIGHT = 80

// Generic, reusable — introduced for the first context-menu need
// (right-click "Add icon"); later menu items ("Open note", "Add
// connection point", …) extend the same menu rather than building their own.
export default function ContextMenu({ x, y, items, onClose }: ContextMenuProps): React.JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  // The open flyout, one level deep. As in the menu bar, hovering opens one and never closes it.
  const [flyout, setFlyout] = useState<{ label: string; left: boolean; up: boolean } | null>(null)

  useEffect(() => {
    const onPointerDown = (event: PointerEvent): void => {
      if (ref.current && !ref.current.contains(event.target as Node)) onClose()
    }
    const onKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('pointerdown', onPointerDown)
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('pointerdown', onPointerDown)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [onClose])

  const openFlyout = (label: string, anchor: HTMLElement): void => {
    const rect = anchor.getBoundingClientRect()
    setFlyout({
      label,
      left: rect.right + FLYOUT_WIDTH > window.innerWidth,
      up: rect.top + FLYOUT_HEIGHT > window.innerHeight
    })
  }

  const leaf = (item: ContextMenuItem): React.JSX.Element => (
    <button
      className="context-menu-item"
      onClick={() => {
        // Close first, then run the action — not the other way round.
        // An item whose onSelect() itself opens a *new* context menu
        // (e.g. EntityNode/TextNode's "Link to diagram…", which opens a
        // create-new/link-existing chooser) sets the same contextMenu
        // state this menu is rendered from; calling onClose() after
        // onSelect() would immediately null that new menu back out in
        // the same synchronous batch, since both go through the same
        // setState call. Closing first means onSelect()'s own state
        // update is always the one that wins.
        onClose()
        item.onSelect?.()
      }}
    >
      {item.label}
    </button>
  )

  return (
    <div ref={ref} className="context-menu nodrag nopan" style={{ left: x, top: y }}>
      {items.map((item, index) => (
        <Fragment key={item.label}>
          {item.separatorBefore && index > 0 && <div className="context-menu-separator" />}
          {item.submenu ? (
            <div className="context-menu-anchor">
              <button
                className="context-menu-item context-menu-parent"
                aria-haspopup="menu"
                aria-expanded={flyout?.label === item.label}
                onMouseEnter={(event) => openFlyout(item.label, event.currentTarget)}
                onClick={(event) => openFlyout(item.label, event.currentTarget)}
              >
                {item.label}
                <span aria-hidden="true">▸</span>
              </button>
              {flyout?.label === item.label && (
                <div
                  className={`context-menu context-submenu${flyout.left ? ' to-left' : ''}${flyout.up ? ' upwards' : ''}`}
                >
                  {item.submenu.map((sub) => (
                    <Fragment key={sub.label}>{leaf(sub)}</Fragment>
                  ))}
                </div>
              )}
            </div>
          ) : (
            leaf(item)
          )}
        </Fragment>
      ))}
    </div>
  )
}
