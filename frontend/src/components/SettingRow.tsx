import { ChevronDown } from 'lucide-react'
import { optionLabel, optionsFor } from '../lib/settings'
import type { SettingField, SettingKey } from '../lib/settings'
import ChoiceMenu from './ChoiceMenu'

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
    const options = optionsFor(field.key, textValue).map((option) => ({
      value: String(option),
      label: optionLabel(field, option),
    }))
    const selected = options.find((option) => option.value === textValue)
    const shownLabel = selected ? selected.label : textValue
    const hoverClass = error ? '' : 'enabled:hover:border-ink-muted'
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
        <div className="w-full shrink-0 sm:w-44">
          <ChoiceMenu
            options={options}
            value={textValue}
            disabled={disabled}
            menuLabel={field.label}
            triggerLabel={`${field.label}: ${shownLabel}`}
            triggerId={id}
            describedBy={describedBy}
            align="right"
            menuClassName="max-h-64 w-full overflow-y-auto"
            triggerClassName={`flex h-10 w-full cursor-pointer items-center justify-between gap-2 rounded-lg border bg-sunken px-3 text-left text-sm text-ink transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50 ${borderClass} ${hoverClass}`}
            triggerContent={(open) => (
              <>
                <span className="truncate">{shownLabel}</span>
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`shrink-0 text-ink-muted transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
                />
              </>
            )}
            onSelect={(next) => onChange(field.key, next)}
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
