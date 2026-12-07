import { ArrowRight } from 'lucide-react'
import type { JobOut } from '../types'
import { sourceLabel } from '../lib/sources'

export default function RecommendedJobRow({ job, rank }: { job: JobOut; rank: number }) {
  return (
    <div className="flex items-start gap-3 py-4 sm:gap-4">
      <span className="w-6 shrink-0 pt-0.5 text-sm tabular-nums text-ink-subtle">{rank}</span>
      <div className="min-w-0 flex-1">
        <p className="wrap-break-word text-[15px] font-medium leading-snug text-ink">{job.title}</p>
        <p className="mt-1 wrap-break-word text-sm text-ink-muted">
          {job.company ?? 'Company not listed'}
          <span className="whitespace-nowrap">
            {' '}· via {sourceLabel(job.source)}{' '}
            <ArrowRight size={14} className="inline-block align-[-2px]" />
          </span>
        </p>
        {job.reason && (
          <p className="mt-2 line-clamp-2 wrap-break-word text-sm leading-relaxed text-ink-muted">{job.reason}</p>
        )}
      </div>
      <span className="shrink-0 font-display text-xl tabular-nums text-accent-ink">{job.score ?? '-'}</span>
    </div>
  )
}
