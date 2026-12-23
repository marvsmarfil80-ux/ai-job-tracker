import { Rss } from 'lucide-react'
import { formatDateTime } from '../lib/time'
import { sourceLabel } from '../lib/sources'
import EmptyState from './EmptyState'
import SourceSwitch from './SourceSwitch'
import type { SourceInfo } from '../types'

type SourcesListProps = {
  sources: SourceInfo[]
  savingIds: number[]
  error: string | null
  onToggle: (source: SourceInfo, enabled: boolean) => void
}

export default function SourcesList({
  sources,
  savingIds,
  error,
  onToggle,
}: SourcesListProps) {
  const enabledCount = sources.filter((source) => source.enabled).length

  return (
    <section className="rounded-card bg-surface p-6 shadow-card">
      <p className="text-sm text-ink-muted">Connected sources</p>
      <h2 className="mt-1 flex items-center gap-2 text-lg text-ink">
        <Rss size={16} aria-hidden="true" className="shrink-0 text-ink-muted" />
        Sources
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        {enabledCount} of {sources.length} sources will be searched.
      </p>

      {error !== null && (
        <p role="alert" className="mt-3 text-sm text-err-ink">
          {error}
        </p>
      )}

      {sources.length === 0 ? (
        <EmptyState title="No sources are configured." hint="" />
      ) : (
        <div className="mt-2 divide-y divide-line">
          {sources.map((source) => (
            <div
              key={source.id}
              className="flex flex-wrap items-center justify-between gap-3 py-4"
            >
              <div className="flex min-w-0 items-center gap-3">
                <Rss size={18} aria-hidden="true" className="shrink-0 text-ink-muted" />
                <p
                  className={`text-sm font-medium ${
                    source.enabled ? 'text-ink' : 'text-ink-muted'
                  }`}
                >
                  {sourceLabel(source.name)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
                <div className="text-[13px] text-ink-muted">
                  <p>
                    Runs today: {source.runs_today} of {source.effective_max_runs_per_day}
                  </p>
                  <p className="mt-1">
                    Last run: {source.last_run_at ? formatDateTime(source.last_run_at) : 'Never'}
                  </p>
                </div>
                <SourceSwitch
                  name={sourceLabel(source.name)}
                  checked={source.enabled}
                  saving={savingIds.includes(source.id)}
                  onToggle={(next) => onToggle(source, next)}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}
