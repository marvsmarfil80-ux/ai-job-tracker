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
    <div className="sticky bottom-4 z-10 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-surface px-4 py-3 shadow-[0_1px_3px_rgb(15_23_42/0.08),0_1px_2px_rgb(15_23_42/0.04)]">
      <p role="status" className="flex items-center gap-2 text-[13px] text-ink-muted">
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
          className="inline-flex h-9 flex-1 items-center justify-center rounded-lg border border-control bg-surface px-4 text-sm font-medium text-ink transition-colors duration-150 enabled:hover:bg-sunken disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
        >
          Discard
        </button>
        <button
          type="button"
          onClick={onSave}
          disabled={blocked}
          className="inline-flex h-9 flex-1 items-center justify-center rounded-lg bg-accent-600 px-4 text-sm font-medium text-white transition-colors duration-150 enabled:hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-50 sm:flex-none"
        >
          {saving ? 'Saving...' : 'Save changes'}
        </button>
      </div>
    </div>
  )
}
