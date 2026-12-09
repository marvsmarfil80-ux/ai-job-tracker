import { useRef, useState } from 'react'
import { FileText, Plus, ShieldCheck, Upload } from 'lucide-react'
import type { ChangeEvent } from 'react'
import type { ResumeDraftOut } from '../types'
import StatusBadge from './StatusBadge'
import SettingsBlock from './SettingsBlock'

type ResumeDraftCardProps = {
  draft: ResumeDraftOut | null
  busy: boolean
  error: { status: number; detail: string } | null
  onCreate: (file: File) => void
  onClearError: () => void
  onAddDraft: () => void
  addMessage: string | null
}

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1048576) return `${Math.round(bytes / 1024)} KiB`
  return `${(bytes / 1048576).toFixed(1)} MiB`
}

export default function ResumeDraftCard({
  draft,
  busy,
  error,
  onCreate,
  onClearError,
  onAddDraft,
  addMessage,
}: ResumeDraftCardProps) {
  const [selectedFile, setSelectedFile] = useState<File | null>(null)
  const [fileError, setFileError] = useState('')
  const inputRef = useRef<HTMLInputElement>(null)

  function handleFileChange(event: ChangeEvent<HTMLInputElement>) {
    onClearError()
    const file = event.target.files?.[0]

    if (!file) {
      setSelectedFile(null)
      setFileError('')
      return
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setFileError('Only PDF files are supported.')
      setSelectedFile(null)
      event.target.value = ''
      return
    }

    if (file.size > 2097152) {
      setFileError('The PDF is too large. Maximum size is 2 MiB.')
      setSelectedFile(null)
      event.target.value = ''
      return
    }

    setFileError('')
    setSelectedFile(file)
  }

  const droppedSkills =
    draft === null
      ? ''
      : Array.isArray(draft.dropped_skills)
        ? draft.dropped_skills.join(', ')
        : String(draft.dropped_skills)

  const chipClass = 'rounded-lg bg-sunken px-3 py-1.5 text-[13px] text-ink-muted'

  const draftBadge =
    draft !== null ? (
      <div className="mt-3">
        <StatusBadge tone="ok">Draft ready</StatusBadge>
      </div>
    ) : null

  return (
    <SettingsBlock
      id="resume-draft"
      title="Resume PDF draft"
      description="Suggestion only. Upload a resume PDF to get a draft, then add it to the profile text and press Save."
      aside={draftBadge}
    >
      <div className="space-y-4 p-5">
        <div className="rounded-lg border border-dashed border-control bg-sunken px-4 py-6 text-center">
          <div className="flex flex-col items-center gap-1">
            <Upload size={20} className="text-accent-ink" aria-hidden="true" />
            <p className="text-sm font-medium text-accent-ink">Upload a resume PDF</p>
            <p className="text-[13px] text-ink-muted">Up to 2 MiB · 5 drafts per day</p>
          </div>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <input
              ref={inputRef}
              aria-label="Resume PDF"
              type="file"
              accept="application/pdf,.pdf"
              onChange={handleFileChange}
              disabled={busy}
              tabIndex={-1}
              className="sr-only"
            />
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              disabled={busy}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-control bg-surface px-4 text-sm font-medium text-ink transition-colors duration-150 enabled:hover:bg-line disabled:cursor-not-allowed disabled:text-ink-subtle"
            >
              <Upload size={16} aria-hidden="true" />
              Choose PDF
            </button>
            <button
              type="button"
              onClick={() => {
                if (selectedFile) onCreate(selectedFile)
              }}
              disabled={!selectedFile || busy}
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg bg-accent-600 px-4 text-sm font-medium text-white transition-colors duration-150 enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-subtle"
            >
              <FileText size={16} aria-hidden="true" />
              Create draft
            </button>
          </div>
        </div>

        {busy && (
          <p className="text-sm text-ink-muted">Reading your PDF and asking Groq. This can take a while.</p>
        )}
        {error && (
          <div className="space-y-1">
            <p className="text-sm text-err-ink">{error.detail}</p>
            {error.status === 429 && error.detail === 'Daily resume draft limit reached.' && (
              <p className="text-sm text-ink-muted">
                Resume drafts are limited to 5 per day (UTC), shared with job scoring.
              </p>
            )}
          </div>
        )}
        {fileError && <p className="text-sm text-err-ink">{fileError}</p>}
        {selectedFile && (
          <p className="break-all text-sm text-ink-muted">
            {selectedFile.name} ({formatFileSize(selectedFile.size)})
          </p>
        )}

        <div className="flex items-start gap-2.5 rounded-lg bg-sunken p-3">
          <ShieldCheck size={16} className="mt-0.5 shrink-0 text-accent-ink" aria-hidden="true" />
          <p className="text-[13px] leading-relaxed text-ink-muted">
            Your PDF text is sent to Groq, a third party, after emails, phone numbers and contact
            lines are removed. Names, employers, schools and job titles are not removed.
          </p>
        </div>

        {draft !== null && (
          <div className="space-y-5 border-t border-line pt-5">
            <div>
              <p className="text-sm font-medium text-ink">Skills found</p>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {draft.skills.map((skill, index) => (
                  <span
                    key={`${skill}-${index}`}
                    className="rounded-lg bg-accent-soft px-2.5 py-1 text-sm font-medium text-accent-soft-ink"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <div className="min-w-0 rounded-lg bg-sunken p-3">
                <dt className="text-[13px] text-ink-muted">Pages</dt>
                <dd className="mt-1 text-sm font-medium text-ink">{draft.pages}</dd>
              </div>
              <div className="min-w-0 rounded-lg bg-sunken p-3">
                <dt className="text-[13px] text-ink-muted">Extracted chars</dt>
                <dd className="mt-1 text-sm font-medium text-ink">{draft.extracted_chars}</dd>
              </div>
              <div className="min-w-0 rounded-lg bg-sunken p-3">
                <dt className="text-[13px] text-ink-muted">Truncated</dt>
                <dd className="mt-1 text-sm font-medium text-ink">{draft.truncated ? 'Yes' : 'No'}</dd>
              </div>
              <div className="min-w-0 rounded-lg bg-sunken p-3">
                <dt className="text-[13px] text-ink-muted">Dropped skills</dt>
                <dd className="mt-1 wrap-break-word text-sm font-medium text-ink">{droppedSkills}</dd>
              </div>
            </dl>

            <ul className="flex flex-wrap gap-2">
              <li className={chipClass}>
                Emails removed: <span className="font-medium text-ink">{draft.redactions.emails}</span>
              </li>
              <li className={chipClass}>
                Phones removed: <span className="font-medium text-ink">{draft.redactions.phones}</span>
              </li>
              <li className={chipClass}>
                Lines removed: <span className="font-medium text-ink">{draft.redactions.lines}</span>
              </li>
              <li className={chipClass}>
                URLs removed: <span className="font-medium text-ink">{draft.redactions.urls}</span>
              </li>
              <li className={chipClass}>
                Address lines removed:{' '}
                <span className="font-medium text-ink">{draft.redactions.address_lines}</span>
              </li>
            </ul>

            {draft.warnings.length > 0 && (
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-muted">
                {draft.warnings.map((warning, index) => (
                  <li key={index}>{warning}</li>
                ))}
              </ul>
            )}

            <div className="max-h-64 overflow-auto whitespace-pre-wrap rounded-lg bg-sunken p-3 text-sm leading-relaxed text-ink">
              {draft.draft_content}
            </div>

            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-end">
              <button
                type="button"
                onClick={onAddDraft}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-accent-ink px-4 text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-soft"
              >
                <Plus size={16} aria-hidden="true" />
                Add draft to profile text
              </button>
            </div>
            {addMessage && <p className="text-sm text-err-ink">{addMessage}</p>}
          </div>
        )}
      </div>
    </SettingsBlock>
  )
}
