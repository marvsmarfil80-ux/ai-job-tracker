import { ArrowRight } from 'lucide-react'
import type { JobOut } from '../types'
import { useSourceLabel } from '../lib/sources'

export default function RecommendedJobRow({ job, rank }: { job: JobOut; rank: number }) {
  const sourceLabel = useSourceLabel()
  return (
    <div className="flex items-start gap-3 py-3 sm:gap-4">
      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sunken font-display text-sm tabular-nums text-ink">
        {rank}
      </span>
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
          <p className="mt-1 line-clamp-1 wrap-break-word text-sm leading-relaxed text-ink-muted">{job.reason}</p>
        )}
      </div>
      <span className="shrink-0 rounded-full bg-accent-soft px-3 py-1 font-display text-base tabular-nums text-accent-soft-ink">
        <span className="sr-only">Score </span>
        {job.score ?? '-'}
      </span>
    </div>
  )
}
