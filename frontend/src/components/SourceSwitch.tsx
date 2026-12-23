type SourceSwitchProps = {
  name: string
  checked: boolean
  saving: boolean
  onToggle: (next: boolean) => void
}

export default function SourceSwitch({ name, checked, saving, onToggle }: SourceSwitchProps) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={`${name}: ${checked ? 'On' : 'Off'}`}
      disabled={saving}
      onClick={() => onToggle(!checked)}
      className="inline-flex h-10 shrink-0 items-center gap-2 rounded-full disabled:cursor-not-allowed disabled:opacity-60"
    >
      <span className={`text-xs font-medium ${checked ? 'text-ink' : 'text-ink-muted'}`}>
        {checked ? 'On' : 'Off'}
      </span>
      <span
        aria-hidden="true"
        className={`relative inline-flex h-6 w-11 items-center rounded-full motion-safe:transition-colors motion-safe:duration-150 ${
          checked ? 'bg-control-green' : 'bg-control'
        }`}
      >
        <span
          className={`inline-block h-5 w-5 rounded-full bg-white shadow-card motion-safe:transition-transform motion-safe:duration-150 ${
            checked ? 'translate-x-5' : 'translate-x-0.5'
          }`}
        />
      </span>
    </button>
  )
}
