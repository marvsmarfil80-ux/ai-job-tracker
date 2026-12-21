import { Play } from 'lucide-react'

type RunHuntCardProps = {
  busy: boolean
  running: boolean
  onRun: () => void
}

export default function RunHuntCard({ busy, running, onRun }: RunHuntCardProps) {
  return (
    <button
      type="button"
      onClick={onRun}
      disabled={busy || running}
      title="Fetches job feeds only. No AI is used."
      className="btn-primary inline-flex items-center gap-1.5"
    >
      <Play size={16} aria-hidden="true" />
      {running ? 'Running...' : 'Run Hunt'}
    </button>
  )
}
