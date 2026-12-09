import { Save } from 'lucide-react'
import { formatDateTime } from '../lib/time'
import SettingsBlock from './SettingsBlock'
import StatusBadge from './StatusBadge'

type ProfileEditorProps = {
  value: string
  onChange: (value: string) => void
  updatedAt: string
  message: string | null
  dirty: boolean
  showSaved: boolean
  showEmptyNotice: boolean
  onSave: () => void
  saving: boolean
  saveDisabled: boolean
}

export default function ProfileEditor({
  value,
  onChange,
  updatedAt,
  message,
  dirty,
  showSaved,
  showEmptyNotice,
  onSave,
  saving,
  saveDisabled,
}: ProfileEditorProps) {
  const isOverLimit = value.length > 2000
  const lastUpdated =
    updatedAt !== '' ? <p className="mt-3 text-[13px] text-ink-subtle">Last updated {formatDateTime(updatedAt)}</p> : null

  return (
    <SettingsBlock
      id="profile-text"
      title="Profile text"
      description="Write your background in plain text. The whole text is replaced when you save."
      aside={lastUpdated}
    >
      <div className="p-5">
        {showEmptyNotice && (
          <p className="mb-3 text-sm text-ink-muted">
            Your profile is empty. Write it here and press Save. Scoring does not run until a
            profile is saved.
          </p>
        )}
        <textarea
          aria-label="Profile text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          className="min-h-60 w-full resize-y rounded-lg border border-control bg-sunken px-3 py-2.5 text-sm leading-relaxed text-ink focus:border-focus"
        />
        {message && <p className="mt-2 text-sm text-err-ink">{message}</p>}
      </div>
      <div className="flex flex-col gap-3 border-t border-line px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          <span className={`text-sm ${isOverLimit ? 'font-medium text-err-ink' : 'text-ink-muted'}`}>
            {value.length.toLocaleString('en-US')} / 2,000 characters
          </span>
          {dirty && <StatusBadge tone="warn">Unsaved changes</StatusBadge>}
          {showSaved && updatedAt !== '' && <StatusBadge tone="ok">Saved</StatusBadge>}
        </div>
        <button
          type="button"
          onClick={onSave}
          disabled={saveDisabled}
          className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-accent-600 px-5 text-sm font-medium text-white transition-colors duration-150 enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:bg-line disabled:text-ink-subtle sm:w-auto"
        >
          <Save size={16} aria-hidden="true" />
          {saving ? 'Saving...' : 'Save'}
        </button>
      </div>
    </SettingsBlock>
  )
}
