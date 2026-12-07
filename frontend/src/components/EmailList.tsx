import { ChevronLeft, ChevronRight, Link2 } from 'lucide-react'
import type { EmailOut } from '../lib/emails'
import {
  emailClassText,
  emailClassTone,
  emailKindLabel,
  emailStatusText,
  emailStatusTone,
  parseSender,
} from '../lib/emails'
import { shortDateTime } from '../lib/emailDate'
import type { Tone } from '../lib/hunt'
import { rangeText } from '../lib/jobs'
import EmptyState from './EmptyState'
import SkeletonBlock from './SkeletonBlock'
import StatusBadge from './StatusBadge'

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
  'inline-flex h-10 items-center gap-1 rounded-lg border border-control bg-surface px-3 text-sm font-medium text-ink enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const chipClasses: Record<Tone, string> = {
  ok: 'bg-ok-soft text-ok-ink',
  warn: 'bg-warn-soft text-warn-ink',
  err: 'bg-err-soft text-err-ink',
  info: 'bg-info-soft text-info-ink',
  idle: 'bg-idle-soft text-idle-ink',
}

const chipBase = 'inline-flex items-center rounded-md px-2 py-0.5 text-[13px] font-medium'

const skeletonRows = [0, 1, 2, 3, 4]

export function EmailListSkeleton() {
  return (
    <section aria-hidden="true">
      <div className="flex items-center justify-between gap-4 px-5 py-4">
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="h-3 w-20" />
      </div>
      <div className="divide-y divide-line border-t border-line">
        {skeletonRows.map((row) => (
          <div key={row} className="space-y-2 border-l-2 border-transparent px-5 py-4">
            <div className="flex items-start justify-between gap-4">
              <SkeletonBlock className="h-4 w-3/4" />
              <SkeletonBlock className="h-3 w-16" />
            </div>
            <SkeletonBlock className="h-3 w-1/3" />
            <SkeletonBlock className="h-5 w-24" />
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
    <section>
      <div className="flex items-center justify-between gap-4 px-5 py-3">
        <p className="text-sm font-medium text-ink">
          {total} {total === 1 ? 'email' : 'emails'}
        </p>
        <p className="text-[13px] text-ink-subtle">Newest first</p>
      </div>

      {items.length === 0 ? (
        renderEmpty()
      ) : (
        <ul
          aria-label="Emails"
          aria-busy={refreshing}
          className={`divide-y divide-line border-t border-line transition-opacity duration-150 ${refreshing ? 'opacity-60' : ''}`}
        >
          {items.map((item) => {
            const selected = item.id === selectedId
            const sender = parseSender(item.sender)
            const classText = emailClassText(item)
            const needsAttention = item.status !== 'processed'
            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => onSelect(item.id)}
                  disabled={disabled}
                  aria-current={selected ? 'true' : undefined}
                  className={`block w-full border-l-2 px-5 py-4 text-left transition-colors duration-150 disabled:cursor-not-allowed ${
                    selected ? 'border-accent-600 bg-sunken' : 'border-transparent hover:bg-sunken'
                  }`}
                >
                  <span className="flex items-start justify-between gap-4">
                    <span
                      className={`line-clamp-2 min-w-0 text-[15px] leading-snug text-ink wrap-break-word ${
                        needsAttention ? 'font-semibold' : 'font-medium'
                      }`}
                    >
                      {item.subject ?? 'No subject'}
                    </span>
                    <span className="shrink-0 pt-0.5 text-[13px] tabular-nums text-ink-subtle">
                      {shortDateTime(item.received_at)}
                    </span>
                  </span>
                  <span className="mt-1 block truncate text-[13px] text-ink-muted">{sender.name}</span>
                  <span className="mt-2.5 flex flex-wrap items-center gap-1.5">
                    <span className={`${chipBase} ${chipClasses.idle}`}>{emailKindLabel(item.kind)}</span>
                    {needsAttention && (
                      <StatusBadge tone={emailStatusTone(item.status)}>{emailStatusText(item.status)}</StatusBadge>
                    )}
                    {classText !== null && (
                      <span className={`${chipBase} ${chipClasses[emailClassTone(item.class)]}`}>{classText}</span>
                    )}
                    {item.application !== null && (
                      <span className="inline-flex items-center gap-1 text-[13px] text-ink-muted">
                        <Link2 size={13} aria-hidden="true" />
                        Linked
                      </span>
                    )}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {showPager && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line px-5 py-3">
          <p className="text-[13px] text-ink-muted">{rangeText(offset, items.length, total)}</p>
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
