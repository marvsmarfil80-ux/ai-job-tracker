import { useState } from 'react'
import { CircleAlert, X } from 'lucide-react'
import type { EmailProcessResult } from '../lib/emails'
import {
  PROCESS_LIMIT_DEFAULT,
  PROCESS_LIMIT_MAX,
  PROCESS_LIMIT_MIN,
  stoppedReasonText,
} from '../lib/emails'

type EmailActionConfirmProps = {
  mode: 'process' | 'sync'
  busy: boolean
  onConfirm: (limit: number) => void
  onCancel: () => void
}

const outlineButton =
  'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-control bg-surface px-3 text-sm font-medium text-ink enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const primaryButton =
  'inline-flex h-9 items-center whitespace-nowrap rounded-lg bg-accent-600 px-3 text-sm font-medium text-white enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50'

export function EmailActionConfirm({ mode, busy, onConfirm, onCancel }: EmailActionConfirmProps) {
  const [limitText, setLimitText] = useState(String(PROCESS_LIMIT_DEFAULT))
  const limit = Number(limitText)
  const limitValid = Number.isInteger(limit) && limit >= PROCESS_LIMIT_MIN && limit <= PROCESS_LIMIT_MAX
  const isProcess = mode === 'process'

  return (
    <section
      aria-label={isProcess ? 'Confirm processing' : 'Confirm sync'}
      className="rounded-card bg-warn-soft p-5 text-warn-ink"
    >
      <h2 className="text-base font-semibold">{isProcess ? 'Process emails with the AI?' : 'Sync Gmail now?'}</h2>
      <p className="mt-1 text-sm">
        {isProcess
          ? 'Processes the oldest unprocessed emails. Application emails are sent to Groq (sender, subject and snippet only) and use the shared daily AI quota.'
          : 'Imports new emails from your enabled allowed senders (read-only), then processes them with Groq. This uses the shared daily AI quota.'}
      </p>
      {isProcess && (
        <div className="mt-3">
          <label htmlFor="process-limit" className="text-sm font-medium">
            Emails to process ({PROCESS_LIMIT_MIN}-{PROCESS_LIMIT_MAX})
          </label>
          <input
            id="process-limit"
            type="number"
            inputMode="numeric"
            min={PROCESS_LIMIT_MIN}
            max={PROCESS_LIMIT_MAX}
            step={1}
            value={limitText}
            onChange={(event) => setLimitText(event.target.value)}
            disabled={busy}
            className="mt-1.5 block h-10 w-28 rounded-lg border border-control bg-surface px-3 text-sm text-ink focus:border-focus disabled:opacity-50"
          />
          {!limitValid && (
            <p className="mt-1.5 text-sm">
              Enter a whole number from {PROCESS_LIMIT_MIN} to {PROCESS_LIMIT_MAX}.
            </p>
          )}
        </div>
      )}
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onConfirm(limit)}
          disabled={busy || (isProcess && !limitValid)}
          className={primaryButton}
        >
          {isProcess ? (busy ? 'Processing...' : 'Process emails') : busy ? 'Starting...' : 'Start sync'}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className={outlineButton}>
          Cancel
        </button>
      </div>
    </section>
  )
}

export function ProcessResultCard({
  result,
  onDismiss,
}: {
  result: EmailProcessResult
  onDismiss: () => void
}) {
  const stats: [string, number][] = [
    ['Requested', result.requested],
    ['Processed', result.processed],
    ['Classified', result.classified],
    ['Status changes', result.auto_status_changed],
    ['Needs review', result.needs_review],
    ['Errors', result.errored],
    ['Jobs created', result.jobs_created],
    ['Duplicate jobs', result.jobs_duplicate],
    ['Skipped by daily limit', result.skipped_by_cap],
  ]

  return (
    <section aria-label="Process result" className="rounded-card border border-line bg-surface p-5 shadow-card">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-base font-semibold text-ink">Last processing run</h2>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss result"
          className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-muted transition-colors duration-150 hover:bg-sunken hover:text-ink"
        >
          <X size={16} aria-hidden="true" />
        </button>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 min-[1050px]:grid-cols-5">
        {stats.map(([label, value]) => (
          <div key={label} className="rounded-lg bg-sunken p-3">
            <dt className="text-xs text-ink-muted">{label}</dt>
            <dd className="mt-1 text-lg font-semibold text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-ink-muted">
        Daily AI limit for emails: {result.cap.used_before} used before this run, {result.cap.remaining_after} of{' '}
        {result.cap.limit} left.
      </p>
      {result.stopped_reason !== null && (
        <p className="mt-3 flex items-start gap-2 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          {stoppedReasonText(result.stopped_reason)}
        </p>
      )}
    </section>
  )
}
