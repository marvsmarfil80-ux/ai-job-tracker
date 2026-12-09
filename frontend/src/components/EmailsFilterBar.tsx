import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'
import { ChevronDown, SlidersHorizontal } from 'lucide-react'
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

const triggerClass =
  'inline-flex h-10 items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'

const triggerIdle = 'border border-line bg-control-bg text-ink enabled:hover:bg-control-green-hover'

const triggerActive = 'bg-control-green text-white'

const filterTriggerClass =
  'inline-flex h-10 w-full items-center gap-1.5 whitespace-nowrap rounded-lg px-3 text-sm font-medium transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-50'

const filterIdle = 'border border-line bg-control-bg text-ink enabled:hover:bg-control-green-hover'

const filterActive = 'bg-control-green text-white'

function FilterMenu({ name, allLabel, value, options, disabled, onSelect }: FilterMenuProps) {
  const current = options.find((option) => option.value === value)?.label ?? allLabel
  return (
    <ChoiceMenu
      options={[{ value: '', label: allLabel }, ...options]}
      value={value}
      disabled={disabled}
      menuLabel={`${name} filter`}
      triggerLabel={`${name}: ${current}`}
      triggerClassName={`${filterTriggerClass} ${value !== '' ? filterActive : filterIdle}`}
      triggerContent={() => (
        <>
          <span className="opacity-75">{name}:</span>
          {current}
          <ChevronDown size={14} aria-hidden="true" className="ml-auto" />
        </>
      )}
      onSelect={onSelect}
    />
  )
}

export default function EmailsFilterBar({ filters, disabled, onChange, onClear }: EmailsFilterBarProps) {
  const [open, setOpen] = useState(false)
  const rootRef = useRef<HTMLDivElement>(null)
  const buttonRef = useRef<HTMLButtonElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)
  const activeCount = [filters.kind, filters.status, filters.emailClass, filters.linked].filter(
    (value) => value !== '',
  ).length
  const active = activeCount > 0

  useEffect(() => {
    if (!open) return
    function handlePointer(event: PointerEvent) {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', handlePointer)
    return () => document.removeEventListener('pointerdown', handlePointer)
  }, [open])

  function close() {
    setOpen(false)
    buttonRef.current?.focus()
  }

  function handleKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Escape') return
    if (panelRef.current?.querySelector('[role="menu"]')) return
    event.preventDefault()
    close()
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        type="button"
        onClick={() => setOpen((current) => !current)}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
        className={`${triggerClass} ${active ? triggerActive : triggerIdle}`}
      >
        <SlidersHorizontal size={14} aria-hidden="true" />
        Filters{active ? ` (${activeCount})` : ''}
      </button>

      {open && (
        <div
          ref={panelRef}
          role="dialog"
          aria-label="Email filters"
          onKeyDown={handleKeyDown}
          className="absolute right-0 top-full z-30 mt-1.5 w-72 max-w-[calc(100vw-2rem)] rounded-card border border-line bg-surface-solid p-3 shadow-card"
        >
          <div className="space-y-2">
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
          </div>
          {active && (
            <button
              type="button"
              onClick={onClear}
              disabled={disabled}
              className="mt-2 inline-flex h-10 w-full items-center justify-center rounded-lg text-sm font-medium text-accent-ink transition-colors duration-150 hover:bg-accent-soft disabled:cursor-not-allowed disabled:opacity-50"
            >
              Clear filters
            </button>
          )}
        </div>
      )}
    </div>
  )
}
