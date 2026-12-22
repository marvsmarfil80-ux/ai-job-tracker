type ApplicationsView = 'active' | 'archived'

type ApplicationsViewToggleProps = {
  view: ApplicationsView
  archivedCount: number
  onChange: (view: ApplicationsView) => void
}

const segmentButton =
  'inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'

const segmentOn = 'bg-active text-active-ink'

const segmentOff = 'text-ink-muted enabled:hover:bg-btn-fill enabled:hover:text-ink'

export default function ApplicationsViewToggle({
  view,
  archivedCount,
  onChange,
}: ApplicationsViewToggleProps) {
  return (
    <div role="group" aria-label="Application view" className="inline-flex gap-1 rounded-full bg-sunken p-1">
      <button
        type="button"
        aria-pressed={view === 'active'}
        onClick={() => onChange('active')}
        className={`${segmentButton} ${view === 'active' ? segmentOn : segmentOff}`}
      >
        Active
      </button>
      <button
        type="button"
        aria-pressed={view === 'archived'}
        onClick={() => onChange('archived')}
        className={`${segmentButton} ${view === 'archived' ? segmentOn : segmentOff}`}
      >
        Archived
        {archivedCount > 0 && (
          <span className="ml-1.5 tabular-nums" aria-hidden="true">
            {archivedCount}
          </span>
        )}
      </button>
    </div>
  )
}
