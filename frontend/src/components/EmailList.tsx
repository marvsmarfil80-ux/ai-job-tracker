import { ChevronLeft, ChevronRight, CircleCheck, Clock, Link2, TriangleAlert } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { EmailOut, EmailStatus } from '../lib/emails'
import {
  emailClassText,
  emailClassTone,
  emailKindLabel,
  emailStatusText,
  emailStatusTone,
  matchReasonLabel,
  parseSender,
} from '../lib/emails'
import type { Tone } from '../lib/hunt'
import { rangeText } from '../lib/jobs'
import { formatDateTime } from '../lib/time'
import EmptyState from './EmptyState'
import SkeletonBlock from './SkeletonBlock'

type EmailListProps = {
  items: EmailOut[]
  offset: number
  total: number
  selectedId: number | null
  disabled: boolean
  refreshing: boolean
  filtersActive: boolean
  onSelect: (id: number) => void
  onPrevious: () => void
  onNext: () => void
  onClearFilters: () => void
}

const pagerButton =
  'inline-flex h-9 items-center gap-1 rounded-lg border border-control bg-surface px-3 text-sm font-medium text-ink enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const chipClasses: Record<Tone, string> = {
  ok: 'bg-ok-soft text-ok-ink',
  warn: 'bg-warn-soft text-warn-ink',
  err: 'bg-err-soft text-err-ink',
  info: 'bg-info-soft text-info-ink',
  idle: 'bg-idle-soft text-idle-ink',
}

const statusIcons: Record<EmailStatus, LucideIcon> = {
  processed: CircleCheck,
  unprocessed: Clock,
  error: TriangleAlert,
}

const statusTextClasses: Record<EmailStatus, string> = {
  processed: 'text-ok-ink',
  unprocessed: 'text-warn-ink',
  error: 'text-err-ink',
}

const skeletonRows = [0, 1, 2, 3, 4]

export function EmailListSkeleton() {
  return (
    <section
      aria-hidden="true"
      className="overflow-hidden rounded-card border border-line bg-surface shadow-card"
    >
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="h-3 w-20" />
      </div>
      <div className="divide-y divide-line">
        {skeletonRows.map((row) => (
          <div key={row} className="flex items-start gap-3 border-l-2 border-transparent px-5 py-4">
            <SkeletonBlock className="h-9 w-9 shrink-0 rounded-xl" />
            <div className="min-w-0 flex-1 space-y-2">
              <SkeletonBlock className="h-4 w-1/3" />
              <SkeletonBlock className="h-4 w-3/4" />
              <SkeletonBlock className="h-3 w-40" />
            </div>
          </div>
        ))}
      </div>
    </section>
  )
}

export default function EmailList({
  items,
  offset,
  total,
  selectedId,
  disabled,
  refreshing,
  filtersActive,
  onSelect,
  onPrevious,
  onNext,
  onClearFilters,
}: EmailListProps) {
  const showPager = total > 0

  function renderEmpty() {
    if (filtersActive) {
      return (
        <EmptyState
          title="No emails match these filters."
          hint="Try different filters or clear them."
          action={
            <button type="button" onClick={onClearFilters} className={pagerButton}>
              Clear filters
            </button>
          }
        />
      )
    }
    return (
      <EmptyState
        title="No emails yet."
        hint="Run Sync Gmail to import emails from your allowed senders."
      />
    )
  }

  return (
    <section className="overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <div className="flex items-center justify-between gap-4 border-b border-line px-5 py-4">
        <p className="text-sm font-semibold text-ink">
          {total} {total === 1 ? 'email' : 'emails'}
        </p>
        <p className="text-xs text-ink-subtle">Newest first</p>
      </div>

      {items.length === 0 ? (
        renderEmpty()
      ) : (
        <ul
          aria-label="Emails"
          aria-busy={refreshing}
          className={`divide-y divide-line transition-opacity duration-150 ${refreshing ? 'opacity-60' : ''}`}
        >
          {items.map((item) => {
            const selected = item.id === selectedId
            const sender = parseSender(item.sender)
            const classText = emailClassText(item)
            const StatusIcon = statusIcons[item.status] ?? Clock
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  disabled={disabled}
                  aria-current={selected ? 'true' : undefined}
                  className={`flex w-full items-start gap-3 border-l-2 px-5 py-4 text-left transition-colors duration-150 disabled:cursor-not-allowed ${
                    selected ? 'border-accent-600 bg-sunken' : 'border-transparent hover:bg-sunken'
                  }`}
                >
                  <span
                    aria-hidden="true"
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${chipClasses[emailStatusTone(item.status)]}`}
                  >
                    <StatusIcon size={18} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-start justify-between gap-3">
                      <span className="min-w-0 truncate text-sm font-semibold text-ink">{sender.name}</span>
                      <span className="shrink-0 text-xs text-ink-muted">{formatDateTime(item.received_at)}</span>
                    </span>
                    <span className="mt-0.5 block truncate text-sm text-ink">{item.subject ?? 'No subject'}</span>
                    <span className="mt-1.5 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-xs text-ink-muted">
                      <span>{emailKindLabel(item.kind)}</span>
                      <span aria-hidden="true">·</span>
                      <span className={statusTextClasses[item.status] ?? 'text-ink-muted'}>
                        {emailStatusText(item.status)}
                      </span>
                      {classText !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span
                            className={`rounded-md px-1.5 py-0.5 font-medium ${chipClasses[emailClassTone(item.class)]}`}
                          >
                            {classText}
                          </span>
                        </>
                      )}
                      {item.application !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1">
                            <Link2 size={12} aria-hidden="true" />
                            Linked
                          </span>
                        </>
                      )}
                      {item.match_reason !== null && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span>{matchReasonLabel(item.match_reason)}</span>
                        </>
                      )}
                    </span>
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {showPager && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
          <p className="text-xs text-ink-muted">{rangeText(offset, items.length, total)}</p>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onPrevious}
              disabled={offset === 0 || disabled}
              className={pagerButton}
            >
              <ChevronLeft size={14} aria-hidden="true" />
              Previous
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={offset + items.length >= total || disabled}
              className={pagerButton}
            >
              Next
              <ChevronRight size={14} aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </section>
  )
}
