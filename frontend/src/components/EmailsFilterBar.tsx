import { ChevronDown } from 'lucide-react'
import ChoiceMenu from './ChoiceMenu'
import type { EmailFilters } from '../lib/emails'
import { classOptions, emailStatusOptions, kindOptions, linkedOptions } from '../lib/emails'

type EmailsFilterBarProps = {
  filters: EmailFilters
  disabled: boolean
  onChange: (next: EmailFilters) => void
  onClear: () => void
}

type FilterMenuProps = {
  name: string
  allLabel: string
  value: string
  options: { value: string; label: string }[]
  disabled: boolean
  onSelect: (value: string) => void
}

const chipBase =
  'inline-flex h-9 items-center gap-1.5 whitespace-nowrap rounded-full border px-3.5 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'

const chipIdle = 'border-control bg-surface text-ink hover:bg-sunken'

const chipActive = 'border-accent-600 bg-accent-soft text-accent-soft-ink'

function FilterMenu({ name, allLabel, value, options, disabled, onSelect }: FilterMenuProps) {
  const current = options.find((option) => option.value === value)?.label ?? allLabel
  return (
    <ChoiceMenu
      options={[{ value: '', label: allLabel }, ...options]}
      value={value}
      disabled={disabled}
      menuLabel={`${name} filter`}
      triggerLabel={`${name}: ${current}`}
      triggerClassName={`${chipBase} ${value !== '' ? chipActive : chipIdle}`}
      triggerContent={() => (
        <>
          <span className="opacity-75">{name}:</span>
          {current}
          <ChevronDown size={14} aria-hidden="true" />
        </>
      )}
      onSelect={onSelect}
    />
  )
}

export default function EmailsFilterBar({ filters, disabled, onChange, onClear }: EmailsFilterBarProps) {
  const active =
    filters.kind !== '' || filters.status !== '' || filters.emailClass !== '' || filters.linked !== ''

  return (
    <div className="flex flex-wrap items-center gap-2 rounded-card border border-line bg-surface p-4 shadow-card">
      <FilterMenu
        name="Kind"
        allLabel="All"
        value={filters.kind}
        options={kindOptions}
        disabled={disabled}
        onSelect={(value) => onChange({ ...filters, kind: value as EmailFilters['kind'] })}
      />
      <FilterMenu
        name="Status"
        allLabel="All"
        value={filters.status}
        options={emailStatusOptions}
        disabled={disabled}
        onSelect={(value) => onChange({ ...filters, status: value as EmailFilters['status'] })}
      />
      <FilterMenu
        name="Class"
        allLabel="All"
        value={filters.emailClass}
        options={classOptions}
        disabled={disabled}
        onSelect={(value) => onChange({ ...filters, emailClass: value as EmailFilters['emailClass'] })}
      />
      <FilterMenu
        name="Linked"
        allLabel="Any"
        value={filters.linked}
        options={linkedOptions}
        disabled={disabled}
        onSelect={(value) => onChange({ ...filters, linked: value as EmailFilters['linked'] })}
      />
      {active && (
        <button
          type="button"
          onClick={onClear}
          disabled={disabled}
          className="ml-auto h-9 rounded-lg px-3 text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
        >
          Clear filters
        </button>
      )}
    </div>
  )
}
