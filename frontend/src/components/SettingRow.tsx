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

const labelClass = 'text-sm font-medium text-ink'

const hintClass = 'mt-0.5 text-[13px] leading-snug text-ink-subtle'

const textControl =
  'mt-2 w-full rounded-lg border bg-sunken px-3 text-sm text-ink placeholder:text-ink-subtle transition-colors duration-150 focus:border-focus disabled:cursor-not-allowed disabled:opacity-50'

export default function SettingRow({ field, value, error, disabled, onChange }: SettingRowProps) {
  const id = `setting-${field.key}`
  const helpId = `${id}-help`
  const errorId = `${id}-error`
  const describedBy = error ? `${helpId} ${errorId}` : helpId
  const textValue = typeof value === 'string' ? value : ''
  const borderClass = error ? 'border-err-ink' : 'border-control'
  const errorText = error ? (
    <p id={errorId} className="mt-1.5 text-[13px] text-err-ink">
      {error}
    </p>
  ) : null

  if (field.kind === 'number') {
    const options = optionsFor(field.key, textValue)
    return (
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
        <div className="min-w-0">
          <label htmlFor={id} className={labelClass}>
            {field.label}
          </label>
          <p id={helpId} className={hintClass}>
            {field.help}
          </p>
          {errorText}
        </div>
        <div className="relative w-full shrink-0 sm:w-44">
          <select
            id={id}
            value={textValue}
            onChange={(event) => onChange(field.key, event.target.value)}
            disabled={disabled}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={`h-10 w-full cursor-pointer appearance-none rounded-lg border bg-sunken pl-3 pr-9 text-sm text-ink transition-colors duration-150 focus:border-focus disabled:cursor-not-allowed disabled:opacity-50 ${borderClass}`}
          >
            {options.map((option) => (
              <option key={option} value={String(option)} className="bg-surface text-ink">
                {optionLabel(field, option)}
              </option>
            ))}
          </select>
          <ChevronDown
            size={14}
            aria-hidden="true"
            className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-ink-muted"
          />
        </div>
      </div>
    )
  }

  if (field.kind === 'toggle') {
    const checked = value === true
    return (
      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <label htmlFor={id} className={labelClass}>
            {field.label}
          </label>
          <p id={helpId} className={hintClass}>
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
          className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors duration-150 before:absolute before:-inset-2.5 before:content-[''] disabled:cursor-not-allowed disabled:opacity-50 ${
            checked ? 'bg-accent-600' : 'bg-control'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-5 w-5 rounded-full bg-white shadow-card transition-transform duration-150 ${
              checked ? 'translate-x-5' : 'translate-x-0.5'
            }`}
          />
        </button>
      </div>
    )
  }

  return (
    <div>
      <label htmlFor={id} className={labelClass}>
        {field.label}
      </label>
      <p id={helpId} className={hintClass}>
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
          className={`${textControl} ${borderClass} h-10 font-mono`}
        />
      ) : (
        <textarea
          id={id}
          rows={3}
          spellCheck={false}
          placeholder={field.placeholder}
          value={textValue}
          onChange={(event) => onChange(field.key, event.target.value)}
          disabled={disabled}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={`${textControl} ${borderClass} min-h-20 resize-y py-2`}
        />
      )}
      {errorText}
    </div>
  )
}
