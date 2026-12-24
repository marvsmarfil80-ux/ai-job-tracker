import { useState } from 'react'
import {
  Archive,
  ArchiveRestore,
  Check,
  CircleAlert,
  ClipboardList,
  ExternalLink,
  History,
  NotebookPen,
  Pencil,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import type { ApplicationChanges, ApplicationDetail, ApplicationStatus } from '../lib/applications'
import {
  HISTORY_TEXT,
  NOTES_MAX,
  applicationStatusLabel,
  applicationStatusTone,
  canDelete,
  isArchived,
  undoableEventId,
} from '../lib/applications'
import { useSourceLabel } from '../lib/sources'
import { formatDateTime } from '../lib/time'
import StatusBadge from './StatusBadge'
import EmptyState from './EmptyState'
import StatusMenu from './StatusMenu'
import SkeletonBlock from './SkeletonBlock'

export type DetailBusy = 'status' | 'notes' | 'delete' | 'undo' | 'archive' | 'restore'

type ApplicationDetailPanelProps = {
  detail: ApplicationDetail | null
  busy: DetailBusy | null
  disabled: boolean
  error: string | null
  onSave: (changes: ApplicationChanges) => Promise<boolean>
  onDelete: () => Promise<boolean>
  onUndo: (eventId: number) => Promise<boolean>
  onArchive: () => Promise<boolean>
  onRestore: () => Promise<boolean>
}

type DetailBodyProps = Omit<ApplicationDetailPanelProps, 'detail'> & {
  detail: ApplicationDetail
}

const outlineButton =
  'btn-secondary inline-flex items-center gap-1.5 whitespace-nowrap disabled:cursor-not-allowed'

const primaryButton =
  'btn-primary inline-flex items-center gap-1.5 whitespace-nowrap disabled:cursor-not-allowed'

const greenButton =
  'btn-primary inline-flex items-center gap-1.5 whitespace-nowrap disabled:cursor-not-allowed'

const dangerButton =
  'btn-danger inline-flex items-center gap-1.5 whitespace-nowrap disabled:cursor-not-allowed'

const confirmButton =
  'btn-danger inline-flex items-center gap-1.5 whitespace-nowrap disabled:cursor-not-allowed'

const sectionLabel = 'text-sm font-medium text-ink'

function DetailBody({ detail, busy, disabled, error, onSave, onDelete, onUndo, onArchive, onRestore }: DetailBodyProps) {
  const sourceLabel = useSourceLabel()
  const [draftStatus, setDraftStatus] = useState<ApplicationStatus>(detail.status)
  const [editingNotes, setEditingNotes] = useState(false)
  const [draftNotes, setDraftNotes] = useState(detail.notes ?? '')
  const [confirming, setConfirming] = useState(false)
  const [confirmingUndo, setConfirmingUndo] = useState(false)

  const archived = isArchived(detail)
  const statusChanged = draftStatus !== detail.status
  const trimmedNotes = draftNotes.trim()
  const notesChanged = trimmedNotes !== (detail.notes ?? '')
  const deletable = canDelete(detail)
  const undoEventId = undoableEventId(detail)
  const history = [...detail.events].reverse()
  const notesId = `application-notes-${detail.id}`
  const notesHeadingId = `application-notes-heading-${detail.id}`

  function handleSaveStatus() {
    if (!statusChanged) return
    void onSave({ status: draftStatus })
  }

  function handleSaveNotes() {
    if (!notesChanged) return
    void onSave({ notes: trimmedNotes === '' ? null : trimmedNotes })
  }

  function handleCancelNotes() {
    setDraftNotes(detail.notes ?? '')
    setEditingNotes(false)
  }

  async function handleDelete() {
    const ok = await onDelete()
    if (!ok) setConfirming(false)
  }

  async function handleUndo() {
    if (undoEventId === null) return
    const ok = await onUndo(undoEventId)
    if (!ok) setConfirmingUndo(false)
  }

  return (
    <section className="rounded-card bg-surface p-6 shadow-card">
      {archived && (
        <div className="mb-5 flex items-start gap-2 rounded-lg bg-info-soft px-4 py-3 text-sm text-info-ink">
          <Archive size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
          Archived. Restore it to make changes.
        </div>
      )}
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className={`${sectionLabel} flex items-center gap-2`}>
            <ClipboardList size={16} aria-hidden="true" className="shrink-0 text-ink-muted" />
            Application detail
          </p>
          <h2 className="mt-1.5 text-xl text-ink">{detail.job.title}</h2>
          <p className="mt-1 text-sm text-ink-muted">
            {detail.job.company ?? 'Company not listed'} · via {sourceLabel(detail.job.source)}
          </p>
          <p className="mt-0.5 text-[13px] tabular-nums text-ink-subtle">Applied {formatDateTime(detail.applied_at)}</p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href={detail.job.url}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Open listing for ${detail.job.title} in a new tab`}
            className={outlineButton}
          >
            Open listing
            <ExternalLink size={14} aria-hidden="true" />
          </a>
          {!editingNotes && !archived && (
            <button
              type="button"
              onClick={() => setEditingNotes(true)}
              disabled={disabled || statusChanged}
              className={greenButton}
            >
              <Pencil size={14} aria-hidden="true" />
              Edit notes
            </button>
          )}
        </div>
      </div>

      <div className="mt-5 border-y border-line py-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm text-ink-muted">Current status</p>
          <div className="flex items-center gap-2">
            <StatusBadge tone={applicationStatusTone(detail.status)}>
              {applicationStatusLabel(detail.status)}
            </StatusBadge>
            {!archived && (
              <StatusMenu value={draftStatus} disabled={disabled || editingNotes} onSelect={setDraftStatus} />
            )}
          </div>
        </div>

        {!archived && statusChanged && (
          <div className="mt-3 rounded-lg bg-sunken px-4 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-sm text-ink">
                Change status to <span className="font-semibold">{applicationStatusLabel(draftStatus)}</span>?
              </p>
              <div className="ml-auto flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleSaveStatus}
                  disabled={disabled}
                  className={primaryButton}
                >
                  <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                  {busy === 'status' ? 'Saving...' : 'Save status'}
                </button>
                <button
                  type="button"
                  onClick={() => setDraftStatus(detail.status)}
                  disabled={disabled}
                  className={outlineButton}
                >
                  Cancel
                </button>
              </div>
            </div>
            {deletable && (
              <p className="mt-2 text-[13px] text-ink-muted">
                This adds a history entry, so this application can no longer be deleted. You can still archive it.
              </p>
            )}
          </div>
        )}
        {!archived && undoEventId !== null && !statusChanged && (
          <div className="mt-3 rounded-lg bg-info-soft px-4 py-3">
            {confirmingUndo ? (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-info-ink">Undo this status change from email?</p>
                <div className="ml-auto flex items-center gap-2">
                  <button type="button" onClick={handleUndo} disabled={disabled} className={primaryButton}>
                    <RotateCcw size={16} strokeWidth={1.75} aria-hidden="true" />
                    {busy === 'undo' ? 'Undoing...' : 'Undo'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmingUndo(false)}
                    disabled={disabled}
                    className={outlineButton}
                  >
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-3">
                <p className="text-sm text-info-ink">The latest status change came from an email.</p>
                <button
                  type="button"
                  onClick={() => setConfirmingUndo(true)}
                  disabled={disabled || editingNotes}
                  className={`ml-auto ${outlineButton}`}
                >
                  <RotateCcw size={14} aria-hidden="true" />
                  Undo
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <div className="mt-6">
        <h3 className={`${sectionLabel} flex items-center gap-2`}>
          <History size={16} aria-hidden="true" className="shrink-0 text-ink-muted" />
          Status history
        </h3>
        <ol className="mt-3 space-y-4">
          {history.map((event) => (
            <li key={event.id} className="flex items-start gap-3">
              <span
                aria-hidden="true"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-soft-ink"
              >
                <Check size={14} />
              </span>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="text-sm font-semibold text-ink">{applicationStatusLabel(event.to_status)}</p>
                  {event.source !== 'manual' && (
                    <StatusBadge tone={event.source === 'email' ? 'info' : 'idle'}>
                      {event.source === 'email' ? 'By email' : 'Undo'}
                    </StatusBadge>
                  )}
                </div>
                <p className="text-[13px] tabular-nums text-ink-subtle">
                  {event.from_status === null
                    ? 'Created'
                    : `From ${applicationStatusLabel(event.from_status)}`}{' '}
                  · {formatDateTime(event.changed_at)}
                </p>
              </div>
            </li>
          ))}
        </ol>
      </div>

      <div className="mt-6">
        <div className="flex items-center justify-between gap-4">
          <h3 id={notesHeadingId} className={`${sectionLabel} flex items-center gap-2`}>
            <NotebookPen size={16} aria-hidden="true" className="shrink-0 text-ink-muted" />
            Notes
          </h3>
          {editingNotes && (
            <span className="text-[13px] tabular-nums text-ink-subtle">
              {draftNotes.length.toLocaleString('en-US')} / {NOTES_MAX.toLocaleString('en-US')}
            </span>
          )}
        </div>
        {editingNotes ? (
          <div>
            <textarea
              id={notesId}
              aria-labelledby={notesHeadingId}
              rows={5}
              maxLength={NOTES_MAX}
              value={draftNotes}
              onChange={(event) => setDraftNotes(event.target.value)}
              disabled={disabled}
              placeholder="Add notes about this application"
              className="mt-2 w-full resize-y rounded-xl border border-control bg-surface px-3 py-2 text-sm text-ink placeholder:text-ink-subtle disabled:cursor-not-allowed disabled:opacity-50"
            />
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleSaveNotes}
                disabled={!notesChanged || disabled}
                className={primaryButton}
              >
                <Check size={16} strokeWidth={1.75} aria-hidden="true" />
                {busy === 'notes' ? 'Saving...' : 'Save notes'}
              </button>
              <button
                type="button"
                onClick={handleCancelNotes}
                disabled={disabled}
                className={outlineButton}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <p
            className={`mt-2 whitespace-pre-line rounded-lg border border-line bg-surface px-4 py-3 text-sm ${
              detail.notes ? 'text-ink-muted' : 'text-ink-subtle'
            }`}
          >
            {detail.notes ?? 'No notes yet.'}
          </p>
        )}
      </div>

      {error && (
        <p role="alert" className="mt-4 text-sm text-err-ink">
          {error}
        </p>
      )}

      <div className="mt-6 border-t border-line pt-5">
        {archived ? (
          confirming ? (
            <div className="rounded-lg bg-sunken p-4">
              <p className="text-sm text-ink">
                Delete permanently? Its status history and follow-ups are deleted too. Emails stay but are unlinked. This cannot be undone.
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleDelete}
                  disabled={disabled}
                  className={confirmButton}
                >
                  <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                  {busy === 'delete' ? 'Deleting...' : 'Delete permanently'}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirming(false)}
                  disabled={disabled}
                  className={outlineButton}
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void onRestore()}
                disabled={disabled}
                className={primaryButton}
              >
                <ArchiveRestore size={16} strokeWidth={1.75} aria-hidden="true" />
                {busy === 'restore' ? 'Restoring...' : 'Restore'}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(true)}
                disabled={disabled}
                className={dangerButton}
              >
                <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                Delete permanently
              </button>
            </div>
          )
        ) : !deletable ? (
          <div className="space-y-3">
            <p className="flex items-start gap-2 rounded-lg bg-warn-soft px-4 py-3 text-sm text-warn-ink">
              <CircleAlert size={16} className="mt-0.5 shrink-0" aria-hidden="true" />
              {HISTORY_TEXT}
            </p>
            <button
              type="button"
              onClick={() => void onArchive()}
              disabled={disabled || statusChanged || editingNotes}
              className={outlineButton}
            >
              <Archive size={16} strokeWidth={1.75} aria-hidden="true" />
              Archive
            </button>
          </div>
        ) : confirming ? (
          <div className="rounded-lg bg-sunken p-4">
            <p className="text-sm text-ink">
              Delete this application? Its follow-ups are deleted too. This cannot be undone.
            </p>
            <div className="mt-3 flex items-center gap-2">
              <button
                type="button"
                onClick={handleDelete}
                disabled={disabled}
                className={confirmButton}
              >
                <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
                {busy === 'delete' ? 'Deleting...' : 'Delete'}
              </button>
              <button
                type="button"
                onClick={() => setConfirming(false)}
                disabled={disabled}
                className={outlineButton}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onArchive()}
              disabled={disabled || statusChanged || editingNotes}
              className={outlineButton}
            >
              <Archive size={16} strokeWidth={1.75} aria-hidden="true" />
              Archive
            </button>
            <button
              type="button"
              onClick={() => setConfirming(true)}
              disabled={disabled || statusChanged || editingNotes}
              className={dangerButton}
            >
              <Trash2 size={16} strokeWidth={1.75} aria-hidden="true" />
              Delete application
            </button>
          </div>
        )}
      </div>
    </section>
  )
}

export default function ApplicationDetailPanel(props: ApplicationDetailPanelProps) {
  if (props.detail === null) {
    return (
      <section className="rounded-card bg-surface shadow-card">
        <EmptyState
          title="No application selected."
          hint="Select an application to see its details."
        />
      </section>
    )
  }
  return <DetailBody {...props} detail={props.detail} />
}

export function ApplicationDetailSkeleton() {
  return (
    <section aria-hidden="true" className="rounded-card bg-surface p-6 shadow-card">
      <SkeletonBlock className="h-3 w-32" />
      <SkeletonBlock className="mt-3 h-6 w-2/3" />
      <SkeletonBlock className="mt-2 h-4 w-1/2" />
      <div className="mt-5 flex items-center justify-between gap-4 border-y border-line py-4">
        <SkeletonBlock className="h-4 w-24" />
        <SkeletonBlock className="h-6 w-40" />
      </div>
      <SkeletonBlock className="mt-6 h-3 w-28" />
      <div className="mt-3 space-y-3">
        <SkeletonBlock className="h-10 w-full" />
        <SkeletonBlock className="h-10 w-full" />
      </div>
      <SkeletonBlock className="mt-6 h-3 w-16" />
      <SkeletonBlock className="mt-2 h-16 w-full" />
    </section>
  )
}
