import type { Ref } from 'react'
import { ChevronDown, ExternalLink, Link2 } from 'lucide-react'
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
  panelRef?: Ref<HTMLElement>
}

const outlineButton =
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-surface-solid px-3 text-sm font-medium text-ink shadow-control enabled:hover:bg-sunken enabled:motion-safe:hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-50'

const menuTrigger =
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg bg-sunken px-3 text-sm font-medium text-ink enabled:hover:bg-line disabled:cursor-not-allowed disabled:opacity-50'

const sectionHeading = 'text-sm font-medium text-ink'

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

const labelClass = 'text-[13px] text-ink-muted'

const valueClass = 'mt-0.5 text-sm font-medium text-ink'

export function EmailDetailSkeleton() {
  return (
    <section aria-hidden="true" className="rounded-card border border-line bg-surface p-6 shadow-card">
      <SkeletonBlock className="h-6 w-3/4" />
      <SkeletonBlock className="mt-3 h-4 w-1/2" />
      <SkeletonBlock className="mt-2 h-3 w-40" />
      <SkeletonBlock className="mt-6 h-16 w-full" />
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
  panelRef,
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
    <section
      ref={panelRef}
      tabIndex={-1}
      aria-label="Email detail"
      className="rounded-card border border-line bg-surface p-6 shadow-card"
    >
      <h2 className="text-lg leading-snug text-ink wrap-break-word">{email.subject ?? 'No subject'}</h2>
      <p className="mt-2 text-sm font-medium text-ink wrap-break-word">{sender.name}</p>
      {sender.address !== sender.name && (
        <p className="text-[13px] text-ink-muted break-all">{sender.address}</p>
      )}
      <p className="mt-1 text-[13px] text-ink-subtle">Received {formatDateTime(email.received_at)}</p>

      <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 rounded-lg bg-sunken px-4 py-4">
        <div className="min-w-0">
          <dt className={labelClass}>Kind</dt>
          <dd className={valueClass}>{emailKindLabel(email.kind)}</dd>
        </div>
        <div className="min-w-0">
          <dt className={labelClass}>Status</dt>
          <dd className={`${valueClass} ${statusTextClasses[email.status] ?? 'text-ink'}`}>
            {emailStatusText(email.status)}
          </dd>
        </div>
        {classText !== null && (
          <div className="min-w-0">
            <dt className={labelClass}>Class</dt>
            <dd className="mt-1">
              <span
                className={`inline-flex items-center rounded-md px-2 py-0.5 text-[13px] font-medium ${chipClasses[emailClassTone(email.class)]}`}
              >
                {classText}
              </span>
            </dd>
          </div>
        )}
        {email.match_reason !== null && (
          <div className="min-w-0">
            <dt className={labelClass}>Matched by</dt>
            <dd className={valueClass}>{matchReasonLabel(email.match_reason)}</dd>
          </div>
        )}
      </dl>

      {errorInfo !== null && (
        <div className="mt-5 border-l-[3px] border-err-ink py-1 pl-3">
          <p className="text-sm font-medium text-err-ink">{errorInfo.title}</p>
          <p className="mt-0.5 text-sm leading-relaxed text-ink-muted">{errorInfo.detail}</p>
        </div>
      )}

      {email.snippet && (
        <div className="mt-6">
          <h3 className={sectionHeading}>Snippet</h3>
          <p className="mt-2 whitespace-pre-line wrap-break-word rounded-lg bg-sunken px-4 py-3 text-sm leading-relaxed text-ink">
            {email.snippet}
          </p>
        </div>
      )}

      <div className="mt-6 border-t border-line pt-6">
        {email.kind !== 'application' ? (
          <div id={`email-jobs-${email.id}`} tabIndex={-1}>
            <h3 className={sectionHeading}>Jobs from this alert</h3>
            {email.jobs.length === 0 ? (
              <p className="mt-2 text-sm leading-relaxed text-ink-muted">
                {email.status === 'unprocessed'
                  ? 'This alert has not been processed yet.'
                  : 'No jobs were created from this alert.'}
              </p>
            ) : (
              <ul className="mt-2 divide-y divide-line">
                {email.jobs.map((job) => (
                  <li key={job.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3">
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-ink wrap-break-word">{job.title}</p>
                      <p className="mt-0.5 text-[13px] text-ink-muted wrap-break-word">
                        {job.company ?? 'Company not listed'}
                      </p>
                    </div>
                    {isWebUrl(job.url) && (
                      <a
                        href={job.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center gap-1.5 text-sm font-medium text-accent-ink hover:underline"
                      >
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
              className="mt-2 inline-flex h-10 items-center text-sm font-medium text-accent-ink hover:underline"
            >
              View in Jobs to Apply
            </Link>
            <p className="mt-1 text-[13px] leading-relaxed text-ink-muted">
              Job alerts create jobs and are not linked to applications. Opening a listing does not mark it as
              applied.
            </p>
          </div>
        ) : (
          <>
            <h3 className={sectionHeading}>Linked application</h3>
            {linked !== null ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-4 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 text-sm font-medium text-ink wrap-break-word">
                    <Link2 size={14} aria-hidden="true" className="shrink-0 text-accent-ink" />
                    {linked.job_title}
                  </p>
                  <p className="mt-0.5 text-[13px] text-ink-muted wrap-break-word">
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
                    triggerClassName={menuTrigger}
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
                      Unlink
                    </button>
                  )}
                </div>
                {applicationOptions.length === 0 && (
                  <p className="mt-2 text-[13px] text-ink-muted">There are no applications to link yet.</p>
                )}
              </>
            )}
            <p className="mt-2 text-[13px] text-ink-muted">Linking never changes the application status.</p>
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
