import { ChevronDown, CircleAlert, Link2, Unlink } from 'lucide-react'
import ChoiceMenu from './ChoiceMenu'
import type { ChoiceOption } from './ChoiceMenu'
import EmptyState from './EmptyState'
import SkeletonBlock from './SkeletonBlock'
import StatusBadge from './StatusBadge'
import { applicationStatusLabel, applicationStatusTone } from '../lib/applications'
import type { EmailOut } from '../lib/emails'
import {
  emailClassText,
  emailClassTone,
  emailKindLabel,
  emailKindTone,
  emailStatusLabel,
  emailStatusTone,
} from '../lib/emails'
import { formatDateTime } from '../lib/time'

type EmailDetailPanelProps = {
  email: EmailOut | null
  applicationOptions: ChoiceOption[]
  busy: boolean
  disabled: boolean
  error: string | null
  onLink: (applicationId: number | null) => void
}

const outlineButton =
  'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-lg border border-control bg-surface px-3 text-sm font-medium text-ink enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50'

const sectionLabel = 'text-xs font-semibold uppercase tracking-widest text-ink-muted'

export function EmailDetailSkeleton() {
  return (
    <section aria-hidden="true" className="rounded-card border border-line bg-surface p-6 shadow-card">
      <SkeletonBlock className="h-3 w-24" />
      <SkeletonBlock className="mt-3 h-6 w-3/4" />
      <SkeletonBlock className="mt-2 h-4 w-1/2" />
      <SkeletonBlock className="mt-4 h-5 w-40" />
      <SkeletonBlock className="mt-5 h-16 w-full" />
      <SkeletonBlock className="mt-5 h-12 w-full" />
    </section>
  )
}

export default function EmailDetailPanel({
  email,
  applicationOptions,
  busy,
  disabled,
  error,
  onLink,
}: EmailDetailPanelProps) {
  if (email === null) {
    return (
      <section className="rounded-card border border-line bg-surface shadow-card">
        <EmptyState title="No email selected." hint="Select an email to see its details." />
      </section>
    )
  }

  const classText = emailClassText(email)
  const linked = email.application
  const menuDisabled = disabled || applicationOptions.length === 0

  return (
    <section aria-label="Email detail" className="rounded-card border border-line bg-surface p-6 shadow-card">
      <p className={sectionLabel}>Email detail</p>
      <h2 className="mt-1.5 break-words text-lg font-bold tracking-tight text-ink">
        {email.subject ?? 'No subject'}
      </h2>
      <p className="mt-1 break-all text-sm text-ink-muted">{email.sender}</p>
      <p className="mt-0.5 text-xs text-ink-subtle">Received {formatDateTime(email.received_at)}</p>

      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <StatusBadge tone={emailKindTone(email.kind)}>{emailKindLabel(email.kind)}</StatusBadge>
        {classText !== null && <StatusBadge tone={emailClassTone(email.class)}>{classText}</StatusBadge>}
        <StatusBadge tone={emailStatusTone(email.status)}>{emailStatusLabel(email.status)}</StatusBadge>
      </div>

      {email.status === 'error' && (
        <p className="mt-4 flex items-start gap-2 rounded-lg bg-err-soft px-4 py-3 text-sm text-err-ink">
          <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          This email could not be processed.
        </p>
      )}

      <div className="mt-5">
        <h3 className={sectionLabel}>Snippet</h3>
        <p className="mt-2 whitespace-pre-line break-words rounded-lg bg-sunken px-4 py-3 text-sm text-ink">
          {email.snippet ?? 'No snippet.'}
        </p>
      </div>

      <div className="mt-5 border-t border-line pt-5">
        <h3 className={sectionLabel}>Linked application</h3>
        {email.kind !== 'application' ? (
          <p className="mt-2 text-sm text-ink-muted">Job alerts create jobs and are not linked to applications.</p>
        ) : (
          <>
            {linked !== null ? (
              <div className="mt-2 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-line px-4 py-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-1.5 break-words text-sm font-semibold text-ink">
                    <Link2 size={14} aria-hidden="true" className="shrink-0 text-accent-ink" />
                    {linked.job_title}
                  </p>
                  <p className="mt-0.5 break-words text-xs text-ink-muted">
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
