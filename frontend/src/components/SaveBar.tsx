import { Save, Undo2 } from 'lucide-react'

type SaveBarProps = {
  dirty: boolean
  saving: boolean
  disabled: boolean
  onSave: () => void
  onDiscard: () => void
}

export default function SaveBar({ dirty, saving, disabled, onSave, onDiscard }: SaveBarProps) {
  const blocked = !dirty || saving || disabled
  return (
    <div className="sticky bottom-[max(1rem,env(safe-area-inset-bottom))] z-10 mt-6 flex flex-col gap-3 rounded-card border border-line bg-surface-solid px-4 py-3 shadow-card sm:flex-row sm:items-center sm:justify-between">
      <p role="status" className="flex items-center gap-2 text-sm text-ink-muted">
        <span
          aria-hidden="true"
          className={`h-1.5 w-1.5 rounded-full ${dirty ? 'bg-warn-ink' : 'bg-control'}`}
        />
        {dirty ? 'Unsaved changes' : 'No unsaved changes'}
      </p>
      <div className="flex w-full gap-2 sm:w-auto">
        <button
          type="button"
          onClick={onDiscard}
          disabled={blocked}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-surface-solid px-4 text-sm font-medium text-ink shadow-control transition-colors duration-150 enabled:hover:bg-sunken enabled:motion-safe:hover:-translate-y-px disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
        >
          <Undo2 size={16} aria-hidden="true" />
          Discard
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={blocked}
          className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-accent-600 px-4 text-sm font-medium text-white transition-colors duration-150 enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
        >
          <Save size={16} aria-hidden="true" />
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </div>
  )
}
