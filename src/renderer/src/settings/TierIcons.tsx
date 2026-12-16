// The mark of each tier: a page for the diagram's own settings, a person for yours. The shapes
// differ, so the tabs are told apart without the colour as well.
const common = {
  className: 'settings-tier-icon',
  viewBox: '0 0 16 16',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.5,
  'aria-hidden': true
} as const

export function DiagramTierIcon(): React.JSX.Element {
  return (
    <svg {...common} strokeLinejoin="round">
      <path d="M4 1.5h5.5L13 5v9.5H4z" />
      <path d="M9.5 1.5V5H13" />
    </svg>
  )
}

export function PreferencesTierIcon(): React.JSX.Element {
  return (
    <svg {...common} strokeLinecap="round">
      <circle cx="8" cy="5.5" r="2.7" />
      <path d="M2.5 14c.6-3 3-4.5 5.5-4.5s4.9 1.5 5.5 4.5" />
    </svg>
  )
}
