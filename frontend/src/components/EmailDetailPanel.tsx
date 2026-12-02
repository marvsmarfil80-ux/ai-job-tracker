import { ChevronDown, ExternalLink, Link2, Unlink } from 'lucide-react'
import { Link } from 'react-router-dom'
import ChoiceMenu from './ChoiceMenu'
import type { ChoiceOption } from './ChoiceMenu'
import EmptyState from './EmptyState'
import SkeletonBlock from './SkeletonBlock'
import StatusBadge from './StatusBadge'
import { applicationStatusLabel, applicationStatusTone } from '../lib/applications'
import type { EmailOut, EmailStatus } from '../lib/emails'
import {
  emailClassText,
  emailClassTone,
  emailErrorText,
  emailKindLabel,
  emailStatusText,
  isWebUrl,
  matchReasonLabel,
  parseSender,
} from '../lib/emails'
import type { Tone } from '../lib/hunt'
import { formatDateTime } from '../lib/time'

type EmailDetailPanelProps = {
  email: EmailOut | null
  applicationOptions: ChoiceOption[]
  applicationsError: boolean
  busy: boolean
  disabled: boolean
  error: string | null
  onLink: (applicationId: number | null) => void
  onRetryApplications: () => void
}

const outlineButton =
  'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-control bg-surface px-3 text-sm font-medium text-ink enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const sectionLabel = 'text-xs font-semibold uppercase tracking-widest text-ink-muted'

const chipClasses: Record<Tone, string> = {
  ok: 'bg-ok-soft text-ok-ink',
  warn: 'bg-warn-soft text-warn-ink',
  err: 'bg-err-soft text-err-ink',
  info: 'bg-info-soft text-info-ink',
  idle: 'bg-idle-soft text-idle-ink',
}

const statusTextClasses: Record<EmailStatus, string> = {
  processed: 'text-ok-ink',
  unprocessed: 'text-warn-ink',
  error: 'text-err-ink',
}

export function EmailDetailSkeleton() {
  return (
    <section aria-hidden="true" className="rounded-card border border-line bg-surface p-6 shadow-card">
      <SkeletonBlock className="h-3 w-24" />
      <SkeletonBlock className="mt-3 h-6 w-3/4" />
      <SkeletonBlock className="mt-2 h-4 w-1/2" />
      <SkeletonBlock className="mt-4 h-4 w-40" />
      <SkeletonBlock className="mt-5 h-16 w-full" />
      <SkeletonBlock className="mt-5 h-12 w-full" />
    </section>
  )
}

export default function EmailDetailPanel({
  email,
  applicationOptions,
  applicationsError,
  busy,
  disabled,
  error,
  onLink,
  onRetryApplications,
}: EmailDetailPanelProps) {
  if (email === null) {
    return (
      <section className="rounded-card border border-line bg-surface shadow-card">
        <EmptyState title="No email selected." hint="Select an email to see its details." />
      </section>
    )
  }

  const sender = parseSender(email.sender)
  const classText = emailClassText(email)
  const linked = email.application
  const errorInfo = email.status === 'error' ? emailErrorText(email) : null
  const menuDisabled = disabled || applicationOptions.length === 0

  return (
    <section aria-label="Email detail" className="rounded-card border border-line bg-surface p-6 shadow-card">
      <p className={sectionLabel}>Email detail</p>
      <h2 className="mt-1.5 wrap-break-word text-lg font-bold tracking-tight text-ink">
        {email.subject ?? 'No subject'}
      </h2>
      <p className="mt-1 wrap-break-word text-sm font-medium text-ink">{sender.name}</p>
      {sender.address !== sender.name && (
        <p className="break-all text-xs text-ink-muted">{sender.address}</p>
      )}
      <p className="mt-1 text-xs text-ink-subtle">Received {formatDateTime(email.received_at)}</p>

      <p className="mt-4 flex flex-wrap items-center gap-x-1.5 gap-y-1 text-sm text-ink-muted">
        <span>{emailKindLabel(email.kind)}</span>
        <span aria-hidden="true">·</span>
        <span className={statusTextClasses[email.status] ?? 'text-ink-muted'}>{emailStatusText(email.status)}</span>
        {classText !== null && (
          <>
            <span aria-hidden="true">·</span>
            <span className={`rounded-md px-1.5 py-0.5 text-xs font-medium ${chipClasses[emailClassTone(email.class)]}`}>
              {classText}
            </span>
          </>
        )}
        {email.match_reason !== null && (
          <>
            <span aria-hidden="true">·</span>
            <span>Matched by {matchReasonLabel(email.match_reason).toLowerCase()}</span>
          </>
        )}
      </p>

      {errorInfo !== null && (
        <div className="mt-4 border-l-[3px] border-err-ink py-1 pl-3">
          <p className="text-sm font-semibold text-err-ink">{errorInfo.title}</p>
          <p className="mt-0.5 text-sm text-ink-muted">{errorInfo.detail}</p>
        </div>
      )}

      {email.snippet && (
        <div className="mt-5">
          <h3 className={sectionLabel}>Snippet</h3>
          <p className="mt-2 whitespace-pre-line wrap-break-word rounded-lg bg-sunken px-4 py-3 text-sm text-ink">
            {email.snippet}
          </p>
        </div>
      )}

      <div className="mt-5 border-t border-line pt-5">
        {email.kind !== 'application' ? (
          <>
            <h3 className={sectionLabel}>Jobs from this alert</h3>
            {email.jobs.length === 0 ? (
              <p className="mt-2 text-sm text-ink-muted">
                {email.status === 'unprocessed'
                  ? 'This alert has not been processed yet.'
                  : 'No jobs were created from this alert.'}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line rounded-lg border border-line">
                {email.jobs.map((job) => (
                  <li key={job.id} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3">
                    <div className="min-w-0">
                      <p className="wrap-break-word text-sm font-semibold text-ink">{job.title}</p>
                      <p className="mt-0.5 wrap-break-word text-xs text-ink-muted">
                        {job.company ?? 'Company not listed'}
                      </p>
                    </div>
                    {isWebUrl(job.url) && (
                      <a href={job.url} target="_blank" rel="noopener noreferrer" className={outlineButton}>
                        Open listing
                        <ExternalLink size={14} aria-hidden="true" />
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/jobs"
              className="mt-3 inline-flex h-9 items-center text-sm font-medium text-accent-ink hover:underline"
            >
              View in Jobs to Apply
            </Link>
            <p className="mt-1 text-xs text-ink-muted">
              Job alerts create jobs and are not linked to applications. Opening a listing does not mark it as
              applied.
            </p>
          </>
        ) : (
          <>
            <h3 className={sectionLabel}>Linked application</h3>
            {linked !== null ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-4 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 wrap-break-word text-sm font-semibold text-ink">
                    <Link2 size={14} aria-hidden="true" className="shrink-0 text-accent-ink" />
                    {linked.job_title}
                  </p>
                  <p className="mt-0.5 wrap-break-word text-xs text-ink-muted">
                    {linked.company ?? 'Company not listed'}
                  </p>
                </div>
                <StatusBadge tone={applicationStatusTone(linked.status)}>
                  {applicationStatusLabel(linked.status)}
                </StatusBadge>
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink-muted">Not linked to an application.</p>
            )}
            {applicationsError ? (
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <p className="text-sm text-err-ink">Could not load your applications.</p>
                <button type="button" onClick={onRetryApplications} className={outlineButton}>
                  Retry
                </button>
              </div>
            ) : (
              <>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <ChoiceMenu
                    options={applicationOptions}
                    value={linked !== null ? String(linked.id) : ''}
                    disabled={menuDisabled}
                    menuLabel="Applications"
                    triggerClassName={outlineButton}
                    triggerContent={() => (
                      <>
                        {busy ? 'Saving...' : linked !== null ? 'Change application' : 'Link to application'}
                        <ChevronDown size={14} aria-hidden="true" />
                      </>
                    )}
                    onSelect={(value) => onLink(Number(value))}
                  />
                  {linked !== null && (
                    <button type="button" onClick={() => onLink(null)} disabled={disabled} className={outlineButton}>
                      <Unlink size={14} aria-hidden="true" />
                      Unlink
                    </button>
                  )}
                </div>
                {applicationOptions.length === 0 && (
                  <p className="mt-2 text-xs text-ink-muted">There are no applications to link yet.</p>
                )}
              </>
            )}
            <p className="mt-2 text-xs text-ink-muted">Linking never changes the application status.</p>
          </>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-err-ink">
          {error}
        </p>
      )}
    </section>
  )
}