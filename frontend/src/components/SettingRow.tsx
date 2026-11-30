import { ChevronDown } from 'lucide-react'
import { optionLabel, optionsFor } from '../lib/settings'
import type { SettingField, SettingKey } from '../lib/settings'

type SettingRowProps = {
  field: SettingField
  value: string | boolean
  error?: string
  disabled: boolean
  onChange: (key: SettingKey, value: string | boolean) => void
}

const textControl =
  'mt-2 w-full rounded-lg border bg-sunken px-3 text-[13px] text-ink placeholder:text-ink-subtle transition-colors duration-150 focus:border-focus disabled:cursor-not-allowed disabled:opacity-50'

export default function SettingRow({ field, value, error, disabled, onChange }: SettingRowProps) {
  const id = `setting-${field.key}`
  const helpId = `${id}-help`
  const errorId = `${id}-error`
  const describedBy = error ? `${helpId} ${errorId}` : helpId
  const textValue = typeof value === 'string' ? value : ''
  const errorText = error ? (
    <p id={errorId} className="mt-1 text-xs text-err-ink">
      {error}
    </p>
  ) : null

  if (field.kind === 'number') {
    const options = optionsFor(field.key, textValue)
    return (
      <div className="flex min-h-9 items-center justify-between gap-4">
        <div className="min-w-0">
          <label htmlFor={id} className="text-[13px] text-ink-muted">
            {field.label}
          </label>
          <p id={helpId} className="sr-only">
            {field.help}
          </p>
          {errorText}
        </div>
        <div className="relative shrink-0">
          <select
            id={id}
            value={textValue}
            onChange={(event) => onChange(field.key, event.target.value)}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`h-7 cursor-pointer appearance-none rounded-lg border bg-sunken pl-2.5 pr-7 text-xs font-semibold text-ink transition-colors duration-150 hover:border-line focus:border-focus disabled:cursor-not-allowed disabled:opacity-50 ${
              error ? 'border-err-ink' : 'border-transparent'
            }`}
          >
            {options.map((option) => (
              <option key={option} value={String(option)} className="bg-surface text-ink">
                {optionLabel(field, option)}
              </option>
            ))}
          </select>
          <ChevronDown
            size={13}
            aria-hidden="true"
            className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-ink-muted"
          />
        </div>
      </div>
    )
  }

  if (field.kind === 'toggle') {
    const checked = value === true
    return (
      <div className="flex min-h-9 items-center justify-between gap-4">
        <div className="min-w-0">
          <label htmlFor={id} className="text-[13px] font-semibold text-ink">
            {field.label}
          </label>
          <p id={helpId} className="mt-0.5 text-xs text-ink-subtle">
            {field.help}
          </p>
        </div>
        <button
          id={id}
          type="button"
          role="switch"
          aria-checked={checked}
          aria-describedby={helpId}
          onClick={() => onChange(field.key, !checked)}
          disabled={disabled}
          className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${
            checked ? 'bg-accent-600' : 'bg-control'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-4 w-4 rounded-full bg-white shadow-card transition-transform duration-150 ${
              checked ? 'translate-x-4.5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
    )
  }

  const borderClass = error ? 'border-err-ink' : 'border-line'

  return (
    <div className="py-0.5">
      <label htmlFor={id} className="text-[13px] text-ink-muted">
        {field.label}
      </label>
      <p id={helpId} className="mt-0.5 text-xs text-ink-subtle">
        {field.help}
      </p>
      {field.kind === 'text' ? (
        <input
          id={id}
          type="text"
          autoComplete="off"
          spellCheck={false}
          maxLength={field.maxLength}
          value={textValue}
          onChange={(event) => onChange(field.key, event.target.value)}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${textControl} ${borderClass} h-8`}
        />
      ) : (
        <textarea
          id={id}
          rows={2}
          spellCheck={false}
          placeholder="python, react, automation"
          value={textValue}
          onChange={(event) => onChange(field.key, event.target.value)}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${textControl} ${borderClass} min-h-14 resize-y py-1.5`}
        />
      )}
      {errorText}
    </div>
  )
}
