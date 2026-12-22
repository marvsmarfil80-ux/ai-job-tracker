import { useRef, useState } from 'react'
import { ChevronLeft, ChevronRight, Link2, RotateCcw, Trash2 } from 'lucide-react'
import type { EmailFilters, EmailOut } from '../lib/emails'
import {
  emailClassText,
  emailClassTone,
  emailKindLabel,
  emailStatusText,
  emailStatusTone,
  parseSender,
  senderInitial,
} from '../lib/emails'
import { shortDateTime } from '../lib/emailDate'
import type { Tone } from '../lib/hunt'
import { rangeText } from '../lib/jobs'
import EmailRowMenu from './EmailRowMenu'
import EmailsFilterBar from './EmailsFilterBar'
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
  filters: EmailFilters
  trash: boolean
  narrow: boolean
  selectionMode: boolean
  checkedIds: number[]
  onToggleChecked: (id: number) => void
  onToggleAll: () => void
  onStartSelection: () => void
  onCancelSelection: () => void
  onBulkAction: () => void
  onSelectRow: (id: number) => void
  onArchiveOne: (id: number) => void
  onViewChange: (trash: boolean) => void
  onFiltersChange: (next: EmailFilters) => void
  onPrevious: () => void
  onNext: () => void
  onClearFilters: () => void
}

const pagerButton =
  'btn-secondary inline-flex items-center gap-1 disabled:cursor-not-allowed'

const idleButton =
  'btn-secondary inline-flex items-center gap-1 whitespace-nowrap disabled:cursor-not-allowed'

const deleteButton =
  'btn-danger inline-flex items-center gap-1 whitespace-nowrap disabled:cursor-not-allowed'

const segmentButton =
  'inline-flex h-9 items-center rounded-full px-4 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'

const segmentOn = 'bg-active text-active-ink'

const segmentOff = 'text-ink-muted enabled:hover:bg-btn-fill enabled:hover:text-ink'

const chipClasses: Record<Tone, string> = {
  ok: 'bg-ok-soft text-ok-ink',
  warn: 'bg-warn-soft text-warn-ink',
  err: 'bg-err-soft text-err-ink',
  info: 'bg-info-soft text-info-ink',
  idle: 'bg-idle-soft text-idle-ink',
}

const chipDots: Record<Tone, string> = {
  ok: 'bg-ok-ink',
  warn: 'bg-warn-ink',
  err: 'bg-err-ink',
  info: 'bg-info-ink',
  idle: 'bg-idle-ink',
}

const pillBase = 'inline-flex max-w-full items-center gap-1.5 rounded-full px-2 py-0.5 text-xs font-medium'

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
  filters,
  trash,
  narrow,
  selectionMode,
  checkedIds,
  onToggleChecked,
  onToggleAll,
  onStartSelection,
  onCancelSelection,
  onBulkAction,
  onSelectRow,
  onArchiveOne,
  onViewChange,
  onFiltersChange,
  onPrevious,
  onNext,
  onClearFilters,
}: EmailListProps) {
  const [openMenu, setOpenMenu] = useState<{ id: number; rect: DOMRect; el: HTMLElement } | null>(null)
  const rowRefs = useRef<Record<number, HTMLButtonElement | null>>({})
  const showPager = total > 0
  const allChecked = items.length > 0 && items.every((item) => checkedIds.includes(item.id))
  const someChecked = checkedIds.length > 0

  function closeMenu(refocus: boolean) {
    if (refocus && openMenu !== null) {
      rowRefs.current[openMenu.id]?.focus()
    }
    setOpenMenu(null)
  }

  function toggleMenu(id: number) {
    const node = rowRefs.current[id]
    setOpenMenu((current) =>
      current?.id === id
        ? null
        : node
          ? { id, rect: node.getBoundingClientRect(), el: node }
          : current,
    )
  }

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
    if (trash) {
      return (
        <EmptyState
          title="Trash is empty."
          hint="Deleted emails appear here and can be restored."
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

  function renderControls() {
    if (selectionMode) {
      return (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-3">
            <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-sm font-medium text-ink">
              <input
                type="checkbox"
                checked={allChecked}
                ref={(el) => {
                  if (el) el.indeterminate = someChecked && !allChecked
                }}
                onChange={onToggleAll}
                disabled={disabled}
                className="h-4 w-4 accent-control-green"
              />
              Select all on this page
            </label>
            <p className="text-sm font-medium text-ink">{checkedIds.length} selected</p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onBulkAction}
              disabled={disabled || checkedIds.length === 0}
              className={trash ? idleButton : deleteButton}
            >
              {trash ? <RotateCcw size={14} aria-hidden="true" /> : <Trash2 size={14} aria-hidden="true" />}
              {trash ? 'Restore' : 'Delete'}
            </button>
            <button type="button" onClick={onCancelSelection} disabled={disabled} className={idleButton}>
              Cancel
            </button>
          </div>
        </div>
      )
    }
    return (
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="group" aria-label="Mailbox" className="inline-flex gap-1 rounded-full bg-sunken p-1">
          <button
            type="button"
            aria-pressed={!trash}
            onClick={() => onViewChange(false)}
            className={`${segmentButton} ${!trash ? segmentOn : segmentOff}`}
          >
            Inbox
          </button>
          <button
            type="button"
            aria-pressed={trash}
            onClick={() => onViewChange(true)}
            className={`${segmentButton} ${trash ? segmentOn : segmentOff}`}
          >
            Trash
          </button>
        </div>
        <div className="flex items-center gap-2">
          <EmailsFilterBar
            filters={filters}
            disabled={disabled}
            onChange={onFiltersChange}
            onClear={onClearFilters}
          />
          <button
            type="button"
            onClick={onStartSelection}
            disabled={disabled || items.length === 0}
            className={idleButton}
          >
            Select
          </button>
        </div>
      </div>
    )
  }

  return (
    <section>
      <div className="px-4 py-3 sm:px-5">
        {renderControls()}
        <div className="mt-2 flex items-center gap-3">
          <p className="text-sm font-medium text-ink">
            {total} {total === 1 ? 'email' : 'emails'}
          </p>
          <p className="text-[13px] text-ink-subtle">Newest first</p>
        </div>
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
            const checked = checkedIds.includes(item.id)
            const sender = parseSender(item.sender)
            const classText = item.class === null ? null : emailClassText(item)
            const pills: { label: string; tone: Tone }[] = []
            if (classText !== null) {
              pills.push({ label: classText, tone: emailClassTone(item.class) })
            }
            if (item.status === 'unprocessed' || item.status === 'error') {
              pills.push({ label: emailStatusText(item.status), tone: emailStatusTone(item.status) })
            }
            if (item.kind === 'job_alert') {
              pills.push({ label: emailKindLabel(item.kind), tone: 'idle' })
            }
            const hasMeta = pills.length > 0 || item.application !== null
            const menuOpen = !selectionMode && !narrow && openMenu?.id === item.id
            return (
              <li
                key={item.id}
                className={`flex items-start border-l-2 transition-colors duration-150 ${
                  selected ? 'border-accent-600 bg-sunken' : 'border-transparent'
                }`}
              >
                {selectionMode && (
                  <label
                    aria-label={`Select email: ${item.subject ?? 'No subject'}`}
                    className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => onToggleChecked(item.id)}
                      disabled={disabled}
                      className="h-4 w-4 accent-accent-600 disabled:cursor-not-allowed"
                    />
                  </label>
                )}
                <button
                  ref={(node) => {
                    rowRefs.current[item.id] = node
                  }}
                  type="button"
                  data-email-row-id={item.id}
                  onClick={() => {
                    if (selectionMode) {
                      onToggleChecked(item.id)
                    } else {
                      onSelectRow(item.id)
                      if (!narrow) toggleMenu(item.id)
                    }
                  }}
                  disabled={disabled}
                  aria-current={selected ? 'true' : undefined}
                  aria-haspopup={selectionMode || narrow ? undefined : 'menu'}
                  aria-expanded={selectionMode || narrow ? undefined : menuOpen}
                  className="min-w-0 flex-1 px-5 py-4 text-left transition-colors duration-150 hover:bg-sunken disabled:cursor-not-allowed"
                >
                  <span className="flex items-start gap-3">
                    <span
                      aria-hidden="true"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-sunken text-sm font-semibold text-ink-muted"
                    >
                      {senderInitial(sender.name)}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-4">
                        <span className="min-w-0 truncate text-[15px] font-semibold text-ink">
                          {sender.name}
                        </span>
                        <span className="shrink-0 pt-0.5 text-[13px] tabular-nums text-ink-subtle">
                          {shortDateTime(item.received_at)}
                        </span>
                      </span>
                      <span className="mt-0.5 block truncate text-[15px] font-medium text-ink">
                        {item.subject ?? 'No subject'}
                      </span>
                      {item.snippet !== null && item.snippet !== '' && (
                        <span className="mt-0.5 block truncate text-[13px] text-ink-muted">
                          {item.snippet}
                        </span>
                      )}
                      {hasMeta && (
                        <span className="mt-2 flex flex-wrap items-center gap-1.5">
                          {pills.map((pill) => (
                            <span
                              key={`${pill.label}-${pill.tone}`}
                              className={`${pillBase} ${chipClasses[pill.tone]}`}
                            >
                              <span
                                aria-hidden="true"
                                className={`h-1.5 w-1.5 shrink-0 rounded-full ${chipDots[pill.tone]}`}
                              />
                              <span className="truncate">{pill.label}</span>
                            </span>
                          ))}
                          {item.application !== null && (
                            <span className="inline-flex items-center gap-1 text-[13px] text-ink-muted">
                              <Link2 size={14} aria-hidden="true" />
                              Linked
                            </span>
                          )}
                        </span>
                      )}
                    </span>
                  </span>
                </button>
                {menuOpen && openMenu !== null && (
                  <EmailRowMenu
                    email={item}
                    trash={trash}
                    anchor={openMenu.rect}
                    anchorEl={openMenu.el}
                    onArchive={() => onArchiveOne(item.id)}
                    onClose={closeMenu}
                  />
                )}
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
