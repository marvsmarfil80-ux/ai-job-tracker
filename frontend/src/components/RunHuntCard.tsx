import { Play } from 'lucide-react'

type RunHuntCardProps = {
  busy: boolean
  running: boolean
  noneEnabled: boolean
  savingSources: boolean
  onRun: () => void
}

export default function RunHuntCard({
  busy,
  running,
  noneEnabled,
  savingSources,
  onRun,
}: RunHuntCardProps) {
  return (
    <>
      <button
        type="button"
        onClick={onRun}
        disabled={busy || running || noneEnabled || savingSources}
        title="Fetches job feeds only. No AI is used."
        className="btn-primary inline-flex items-center gap-1.5"
      >
        <Play size={16} aria-hidden="true" />
        {running ? 'Running...' : 'Run Hunt'}
      </button>
      {noneEnabled && (
        <span className="text-sm text-ink-muted">Turn on at least one source.</span>
      )}
    </>
  )
}
