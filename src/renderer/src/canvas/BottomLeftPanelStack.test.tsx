import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'
import HighlightsPanel from '../tagging/HighlightsPanel'
import VisibilitySetsPanel from '../visibility/VisibilitySetsPanel'
import ExpandableHint from '../ui/ExpandableHint'
import BottomLeftPanelStack from './BottomLeftPanelStack'

afterEach(cleanup)

const noop = (): void => {}

describe('BottomLeftPanelStack', () => {
  it('holds its panels in the order given, so the first is the bottom one', () => {
    render(
      <BottomLeftPanelStack>
        <div data-testid="legend" />
        <div data-testid="highlights" />
        <div data-testid="sets" />
      </BottomLeftPanelStack>
    )
    const stack = document.querySelector('.bottom-left-panel-stack')!
    expect([...stack.children].map((el) => el.getAttribute('data-testid'))).toEqual([
      'legend',
      'highlights',
      'sets'
    ])
  })

  it('leaves the placement to the stack: a panel carries no position of its own', () => {
    render(
      <BottomLeftPanelStack>
        <HighlightsPanel
          highlights={[]}
          enabledIds={new Set()}
          usedTags={[]}
          onAdd={noop}
          onUpdateColor={noop}
          onRemove={noop}
          onRemoveGroup={noop}
          onToggle={noop}
          onToggleGroup={noop}
          onAddOrResyncGroup={noop}
          onClose={noop}
        />
        <VisibilitySetsPanel
          sets={[]}
          hiddenIds={new Set()}
          members={new Map()}
          selectionCount={0}
          onAdd={() => null}
          onRename={() => null}
          onDelete={noop}
          onToggle={noop}
          onAddSelection={noop}
          onRemoveSelection={noop}
          onRemoveMember={noop}
          onSelectMember={noop}
          onCopyLink={noop}
          onClose={noop}
        />
      </BottomLeftPanelStack>
    )
    for (const panel of document.querySelectorAll('.highlights-panel')) {
      expect((panel as HTMLElement).getAttribute('style')).toBeNull()
    }
    expect(document.querySelectorAll('.bottom-left-panel-stack > .highlights-panel')).toHaveLength(
      2
    )
  })
})

describe('ExpandableHint', () => {
  it('shows the lead and expands to the rest and back', () => {
    render(<ExpandableHint lead="Short." more="The rest." />)
    expect(screen.queryByText(/The rest\./)).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: 'Read more' }))
    expect(screen.getByText(/The rest\./)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Read less' }))
    expect(screen.queryByText(/The rest\./)).toBeNull()
  })
})
