import { TABLER_PACK } from '@shared/icons/iconRefs'
import {
  iconPackProblemCount,
  type InstalledIconUse,
  type IconPackProblems
} from './iconPackProblems'

// Who uses the icon: a node you can find on the canvas, or a legend entry.
function UseTarget({
  use,
  onRevealNode
}: {
  use: InstalledIconUse
  onRevealNode: (nodeId: string) => void
}): React.JSX.Element {
  return use.ownerKind === 'node' ? (
    <button
      type="button"
      className="diagnostics-missing-file-target"
      title="Find this element on the canvas"
      onClick={() => onRevealNode(use.ownerId)}
    >
      <span className="diagnostics-missing-file-kind">Icon</span>
      <span className="diagnostics-missing-file-owner">
        {use.ownerType} &ldquo;{use.ownerLabel || '(unlabeled)'}&rdquo;
      </span>
    </button>
  ) : (
    <span className="diagnostics-missing-file-target diagnostics-missing-file-target-static">
      <span className="diagnostics-missing-file-kind">Icon</span>
      <span className="diagnostics-missing-file-owner">
        legend &ldquo;{use.ownerLabel || '(unlabeled)'}&rdquo;
      </span>
    </span>
  )
}

// The "Icon packs" part of the Diagnostics panel (ADR 0188): the installed packs the diagram's icons
// name that this machine lacks, with the pack's own "if missing" text from the file and a way to
// the manager, the icons missing from a pack that is installed, and the icons a pack says are going
// out (a hint with the pack's own text; the diagram is fine as it is).
export default function IconPacksSection({
  problems,
  onRevealNode,
  onOpenManager
}: {
  problems: IconPackProblems
  onRevealNode: (nodeId: string) => void
  onOpenManager: () => void
}): React.JSX.Element | null {
  const { missingPacks, missingIcons, deprecatedIcons } = problems
  if (iconPackProblemCount(problems) === 0) return null
  return (
    <div className="diagnostics-missing-files">
      <p className="diagnostics-section-title">Icon packs ({iconPackProblemCount(problems)})</p>
      <ul className="diagnostics-missing-file-list">
        {missingPacks.map((pack) => {
          const first = pack.uses.find((use) => use.ownerKind === 'node')
          return (
            <li key={pack.name} className="diagnostics-missing-file">
              <span className="diagnostics-missing-file-target diagnostics-missing-file-target-static">
                <span className="diagnostics-missing-file-kind">Icon pack</span>
                <span className="diagnostics-missing-file-owner">
                  &ldquo;{pack.name}&rdquo;
                  {pack.note?.version ? ` (version ${pack.note.version})` : ''} is not installed
                </span>
              </span>
              <span className="diagnostics-missing-file-error">
                {pack.note?.ifMissing ||
                  (pack.name === TABLER_PACK
                    ? 'The built-in icons: install them with "Install Tabler icons" in the icon pack manager.'
                    : 'Install the pack from its files, or the icons are left empty.')}{' '}
                Used by {pack.uses.length} icon{pack.uses.length === 1 ? '' : 's'}.
              </span>
              <div className="diagnostics-missing-file-actions">
                <button type="button" onClick={onOpenManager}>
                  Icon packs…
                </button>
                {first && (
                  <button type="button" onClick={() => onRevealNode(first.ownerId)}>
                    Find one
                  </button>
                )}
              </div>
            </li>
          )
        })}
        {missingIcons.map((use, index) => (
          <li
            key={`${use.ownerId}:${use.pack}:${use.path}:${index}`}
            className="diagnostics-missing-file"
          >
            <UseTarget use={use} onRevealNode={onRevealNode} />
            <span className="diagnostics-missing-file-error">
              not in pack &ldquo;{use.pack}&rdquo;: {use.path}
            </span>
          </li>
        ))}
        {deprecatedIcons.map((use, index) => (
          <li
            key={`deprecated:${use.ownerId}:${use.pack}:${use.path}:${index}`}
            className="diagnostics-missing-file"
          >
            <UseTarget use={use} onRevealNode={onRevealNode} />
            <span className="diagnostics-missing-file-error">
              &ldquo;{use.name}&rdquo; in pack &ldquo;{use.pack}&rdquo; is deprecated: {use.text}
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}
