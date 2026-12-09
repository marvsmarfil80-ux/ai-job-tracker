import { useState } from 'react'
import { Check, ExternalLink, MoreHorizontal, RotateCcw, X } from 'lucide-react'
import { Link } from 'react-router-dom'
import type { JobOut } from '../types'
import type { Tone } from '../lib/hunt'
import { statusText } from '../lib/hunt'
import { sourceLabel } from '../lib/sources'
import { jobGridColumns, pipelineLabel, verdictTone, workModeLabel } from '../lib/jobs'
import { formatDate, formatDateTime } from '../lib/time'
import StatusBadge from './StatusBadge'
import MarkAppliedForm from './MarkAppliedForm'

export type BusyAction = 'dismiss' | 'restore' | 'apply'

export type BusyState = {
  id: number
  action: BusyAction
}

type JobRowProps = {
  job: JobOut
  expanded: boolean
  card: boolean
  busyAction: BusyAction | null
  disabled: boolean
  error: string | null
  onToggle: () => void
  onOpen: () => void
  onDismiss: () => void
  onRestore: () => void
  onApply: (notes: string) => Promise<boolean>
}

const outlineButton =
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-surface-solid px-3 text-sm font-medium text-ink shadow-control enabled:hover:bg-sunken enabled:motion-safe:hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-50'

const primaryButton =
  'inline-flex h-10 items-center gap-1.5 rounded-lg bg-accent-600 px-3 text-sm font-medium text-white enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50'

const detailsButton =
  'inline-flex h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg bg-surface-solid px-3 text-sm font-medium text-ink shadow-control hover:bg-sunken'

export default function JobRow({
  job,
  expanded,
  card,
  busyAction,
  disabled,
  error,
  onToggle,
  onOpen,
  onDismiss,
  onRestore,
  onApply,
}: JobRowProps) {
  const [showForm, setShowForm] = useState(false)
  const detailsId = `job-details-${job.id}`

  const pipelineTone: Tone =
    job.pipeline_status === 'error'
      ? 'err'
      : job.pipeline_status === 'scored'
        ? 'ok'
        : job.pipeline_status === 'new'
          ? 'info'
          : 'idle'

  const dismissed = job.dismissed_at !== null
  const hasApplication = job.application_id !== null

  function handleToggle() {
    setShowForm(false)
    onToggle()
  }

  async function handleConfirm(notes: string) {
    const ok = await onApply(notes)
    if (ok) setShowForm(false)
  }

  const details = expanded ? (
    <div id={detailsId} className="mb-4 rounded-lg bg-sunken p-4">
      <div className="space-y-2.5 text-sm text-ink-muted">
        {job.description && (
          <p className="whitespace-pre-line text-ink-muted">{job.description}</p>
        )}
        <p className="tabular-nums">{job.opened_at ? `Opened ${formatDateTime(job.opened_at)}` : 'Not opened yet'}</p>
        {job.filter_reason && <p>Filter reason: {job.filter_reason}</p>}
        {job.red_flags && job.red_flags.length > 0 && (
          <div>
            <p className="text-sm font-medium text-ink">
              Red flags
            </p>
            <ul className="mt-1 list-disc space-y-1 pl-5">
              {job.red_flags.map((flag, index) => (
                <li key={`${job.id}-flag-${index}`}>{flag}</li>
              ))}
            </ul>
          </div>
        )}
        <p className="break-all text-ink-subtle">{job.url}</p>
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2">
        <a
          href={job.url}
          target="_blank"
          rel="noopener noreferrer"
          onClick={onOpen}
          aria-label={`Open listing for ${job.title} in a new tab`}
          className={outlineButton}
        >
          Open listing
          <ExternalLink size={14} aria-hidden="true" />
        </a>

        {dismissed ? (
          <button
            type="button"
            onClick={onRestore}
            disabled={disabled}
            aria-label={busyAction === 'restore' ? `Restoring ${job.title}` : `Restore ${job.title}`}
            className={outlineButton}
          >
            <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
            {busyAction === 'restore' ? 'Restoring...' : 'Restore'}
          </button>
        ) : (
          !hasApplication && (
            <button
              type="button"
              onClick={onDismiss}
              disabled={disabled}
              aria-label={busyAction === 'dismiss' ? `Dismissing ${job.title}` : `Dismiss ${job.title}`}
              className={outlineButton}
            >
              <X size={16} strokeWidth={1.75} aria-hidden="true" />
              {busyAction === 'dismiss' ? 'Dismissing...' : 'Dismiss'}
            </button>
          )
        )}

        {hasApplication ? (
          <Link
            to="/applications"
            aria-label={`View applications for ${job.title}`}
            className="text-sm font-medium text-accent-ink underline-offset-4 hover:underline"
          >
            View applications
          </Link>
        ) : dismissed ? (
          <p className="text-sm text-ink-muted">This job is dismissed. Restore it first.</p>
        ) : (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            disabled={disabled}
            aria-label={`Mark as applied: ${job.title}`}
            className={primaryButton}
          >
            <Check size={16} aria-hidden="true" />
            Mark as applied
          </button>
        )}
      </div>

      {showForm && !hasApplication && !dismissed && (
        <MarkAppliedForm
          jobTitle={job.title}
          disabled={disabled}
          saving={busyAction === 'apply'}
          onConfirm={handleConfirm}
          onCancel={() => setShowForm(false)}
        />
      )}

      {error && (
        <p role="alert" className="mt-3 text-sm text-err-ink">
          {error}
        </p>
      )}
    </div>
  ) : null

  if (card) {
    return (
      <div>
        <div className="flex items-start justify-between gap-3 px-4 py-4">
          <div className="min-w-0 flex-1">
            <p className="text-[15px] font-medium text-ink wrap-break-word">{job.title}</p>
            <p className="mt-1 flex flex-wrap items-center gap-1.5 text-[13px] text-ink-muted">
              <span className="min-w-0 wrap-break-word">{job.company ?? 'Company not listed'}</span>
              <span className="shrink-0 text-ink-subtle" aria-hidden="true">
                ·
              </span>
              <a
                href={job.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={onOpen}
                aria-label={`Open listing for ${job.title} in a new tab`}
                className="inline-flex min-h-10 shrink-0 items-center gap-1 whitespace-nowrap font-medium text-accent-ink hover:underline"
              >
                via {sourceLabel(job.source)}
              </a>
              {job.location && (
                <>
                  <span className="shrink-0 text-ink-subtle" aria-hidden="true">
                    ·
                  </span>
                  <span className="min-w-0 wrap-break-word">{job.location}</span>
                </>
              )}
            </p>

            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {job.pipeline_status === 'new' ? (
                <p className="text-sm text-ink-subtle">Not scored yet</p>
              ) : job.pipeline_status === 'filtered_out' || job.pipeline_status === 'error' ? (
                <p className="text-[13px] text-ink-muted">{job.filter_reason ?? '—'}</p>
              ) : (
                <>
                  {job.score !== null && (
                    <p className="font-display text-xl leading-none tabular-nums text-accent-ink">
                      {job.score}
                    </p>
                  )}
                  {job.verdict && (
                    <StatusBadge tone={verdictTone(job.verdict)}>{statusText(job.verdict)}</StatusBadge>
                  )}
                </>
              )}
              <span className="text-sm text-ink-muted">
                {job.work_mode ? workModeLabel(job.work_mode) : '—'}
              </span>
              <StatusBadge tone={pipelineTone}>{pipelineLabel(job.pipeline_status)}</StatusBadge>
              {hasApplication ? (
                <StatusBadge tone="ok">Applied</StatusBadge>
              ) : job.opened_at ? (
                <p className="text-[13px] tabular-nums text-ink-muted">
                  Opened {formatDate(job.opened_at)}
                </p>
              ) : null}
            </div>

            {job.reason &&
              job.pipeline_status !== 'new' &&
              job.pipeline_status !== 'filtered_out' &&
              job.pipeline_status !== 'error' && (
                <p className="mt-2 text-[13px] text-ink-muted wrap-break-word">{job.reason}</p>
              )}
          </div>

          <button
            type="button"
            onClick={handleToggle}
            aria-label={`More actions for ${job.title}`}
            aria-expanded={expanded}
            aria-controls={detailsId}
            className={detailsButton}
          >
            <MoreHorizontal size={18} aria-hidden="true" />
            Details
          </button>
        </div>
        {details}
      </div>
    )
  }

  return (
    <div>
      <div className={`${jobGridColumns} min-h-[88px] items-start px-4 py-5 transition-colors duration-150 hover:bg-sunken`}>
        <div className="flex min-w-0 items-start gap-3">
          <div className="min-w-0">
            <p className="truncate text-[15px] font-medium text-ink">{job.title}</p>
            <p className="mt-1 flex min-w-0 items-center gap-1.5 overflow-hidden text-[13px] text-ink-muted">
              <span className="truncate">{job.company ?? 'Company not listed'}</span>
              <span className="shrink-0 text-ink-subtle" aria-hidden="true">
                ·
              </span>
              <span className="shrink-0 whitespace-nowrap">via {sourceLabel(job.source)}</span>
              {job.location && (
                <>
                  <span className="shrink-0 text-ink-subtle" aria-hidden="true">
                    ·
                  </span>
                  <span className="truncate">{job.location}</span>
                </>
              )}
            </p>
          </div>
        </div>

        <div className="min-w-0">
          {job.pipeline_status === 'new' ? (
            <p className="text-sm text-ink-subtle">Not scored yet</p>
          ) : job.pipeline_status === 'filtered_out' || job.pipeline_status === 'error' ? (
            <p className="w-full truncate text-[13px] text-ink-muted">{job.filter_reason ?? '—'}</p>
          ) : (
            <div className="flex min-w-0 flex-col items-start gap-1">
              {job.score !== null && (
                <p className="font-display text-xl leading-none tabular-nums text-accent-ink">
                  {job.score}
                </p>
              )}
              {job.verdict && (
                <StatusBadge tone={verdictTone(job.verdict)}>{statusText(job.verdict)}</StatusBadge>
              )}
              {job.reason && <p className="w-full truncate text-[13px] text-ink-muted">{job.reason}</p>}
            </div>
          )}
        </div>

        <div>
          {job.work_mode ? (
            <span className="text-sm text-ink-muted">{workModeLabel(job.work_mode)}</span>
          ) : (
            <span className="text-sm text-ink-subtle">—</span>
          )}
        </div>

        <div className="flex min-w-0 flex-col items-start gap-1">
          <StatusBadge tone={pipelineTone}>{pipelineLabel(job.pipeline_status)}</StatusBadge>
          {hasApplication ? (
            <StatusBadge tone="ok">Applied</StatusBadge>
          ) : job.opened_at ? (
            <p className="w-full truncate text-[13px] tabular-nums text-ink-muted">
              Opened {formatDate(job.opened_at)}
            </p>
          ) : null}
        </div>

        <div className="flex justify-start">
          <button
            type="button"
            onClick={handleToggle}
            aria-label={`More actions for ${job.title}`}
            aria-expanded={expanded}
            aria-controls={detailsId}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-muted hover:bg-sunken hover:text-ink"
          >
            <MoreHorizontal size={18} aria-hidden="true" />
          </button>
        </div>
      </div>

      {details}
    </div>
  )
}
